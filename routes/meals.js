const express = require('express');
const router = express.Router();
const MealPlan = require('../models/MealPlan');
const Substitution = require('../models/Substitution');
const { getIsConnected } = require('../config/db');
const { substitutions: defaultSubstitutions, recipePool } = require('../config/seeder');
const { generateMealPlanWithGemini } = require('../services/gemini');

// In-memory fallback stores
let inMemoryActivePlan = null;

/**
 * Route: POST /api/meals/generate
 * Generates a meal plan based on diet, schedule, calories, and budget constraints
 */
router.post('/generate', async (req, res) => {
  const { dietType, scheduleType, calorieLimit, budgetLimit, servings, date } = req.body;

  const options = {
    dietType: dietType || 'None',
    scheduleType: scheduleType || 'Normal',
    calorieLimit: parseInt(calorieLimit) || 2000,
    budgetLimit: parseFloat(budgetLimit) || 50,
    servings: parseInt(servings) || 2,
    date: date || new Date().toISOString().split('T')[0]
  };

  console.log(`[GourmetFlow] Request to generate plan:`, options);

  // 1. Try Gemini first
  let plan = await generateMealPlanWithGemini(options);

  // 2. If Gemini fails/is keyless, run local deterministic plan builder
  if (!plan) {
    console.log('[GourmetFlow] Using offline deterministic meal planner engine.');
    plan = buildOfflinePlan(options);
  }


  // Ensure every item in groceryList and todoList has a unique _id string if missing
  if (plan && plan.groceryList) {
    plan.groceryList = plan.groceryList.map((item, idx) => {
      if (!item._id) {
        item._id = 'g_' + idx + '_' + Math.random().toString(36).substr(2, 4);
      }
      return item;
    });
  }
  if (plan && plan.todoList) {
    plan.todoList = plan.todoList.map((task, idx) => {
      if (!task._id) {
        task._id = 't_' + idx + '_' + Math.random().toString(36).substr(2, 4);
      }
      return task;
    });
  }

  // 3. Save plan as active

  try {
    if (getIsConnected()) {
      // Clear old active plans for this date (or overall)
      await MealPlan.deleteMany({});
      const activePlan = new MealPlan(plan);
      await activePlan.save();
      console.log('[GourmetFlow] Plan saved to MongoDB successfully.');
      return res.status(200).json(activePlan);
    }
  } catch (err) {
    console.error('[GourmetFlow] Failed to save plan to MongoDB:', err.message);
  }

  // Backup in-memory save
  inMemoryActivePlan = plan;
  console.log('[GourmetFlow] Plan saved in-memory.');
  return res.status(200).json(plan);
});

/**
 * Route: GET /api/meals/active
 * Retrieves the currently active meal plan
 */
router.get('/active', async (req, res) => {
  try {
    if (getIsConnected()) {
      const activePlan = await MealPlan.findOne().sort({ createdAt: -1 });
      if (activePlan) {
        return res.status(200).json(activePlan);
      }
    }
  } catch (err) {
    console.error('[GourmetFlow] MongoDB fetch error:', err.message);
  }

  if (inMemoryActivePlan) {
    return res.status(200).json(inMemoryActivePlan);
  }

  return res.status(404).json({ message: "No active meal plan found. Generate one to begin!" });
});

/**
 * Route: PUT /api/meals/active/toggle-todo
 * Toggles a to-do item's checked status
 */
router.put('/active/toggle-todo', async (req, res) => {
  const { taskId, isDone } = req.body;

  try {
    if (getIsConnected()) {
      const plan = await MealPlan.findOne().sort({ createdAt: -1 });
      if (plan) {
        const task = plan.todoList.id(taskId);
        if (task) {
          task.done = isDone;
          await plan.save();
          return res.status(200).json(plan);
        }
      }
    }
  } catch (err) {
    console.error('[GourmetFlow] Error toggling DB to-do:', err.message);
  }

  if (inMemoryActivePlan) {
    const task = inMemoryActivePlan.todoList.find(t => t._id === taskId || t.timeStr === taskId);
    if (task) {
      task.done = isDone;
      return res.status(200).json(inMemoryActivePlan);
    }
  }

  return res.status(404).json({ message: "Task not found." });
});

/**
 * Route: PUT /api/meals/active/toggle-grocery
 * Toggles a grocery item's checked status
 */
router.put('/active/toggle-grocery', async (req, res) => {
  const { itemId, isBought } = req.body;

  try {
    if (getIsConnected()) {
      const plan = await MealPlan.findOne().sort({ createdAt: -1 });
      if (plan) {
        const item = plan.groceryList.id(itemId);
        if (item) {
          item.bought = isBought;
          await plan.save();
          return res.status(200).json(plan);
        }
      }
    }
  } catch (err) {
    console.error('[GourmetFlow] Error toggling DB grocery:', err.message);
  }

  if (inMemoryActivePlan) {
    const item = inMemoryActivePlan.groceryList.find(i => i._id === itemId || i.name === itemId);
    if (item) {
      item.bought = isBought;
      return res.status(200).json(inMemoryActivePlan);
    }
  }

  return res.status(404).json({ message: "Grocery item not found." });
});

/**
 * Route: GET /api/meals/substitutions
 * Gets list of substitutions or searches for an ingredient
 */
router.get('/substitutions', async (req, res) => {
  const { query } = req.query;

  try {
    if (getIsConnected()) {
      let results;
      if (query) {
        results = await Substitution.find({ ingredientName: new RegExp(query.toLowerCase(), 'i') });
      } else {
        results = await Substitution.find({});
      }
      return res.status(200).json(results);
    }
  } catch (err) {
    console.error('[GourmetFlow] Error fetching substitutions from DB:', err.message);
  }

  // Fallback to memory
  if (query) {
    const filtered = defaultSubstitutions.filter(s => s.ingredientName.toLowerCase().includes(query.toLowerCase()));
    return res.status(200).json(filtered);
  }
  return res.status(200).json(defaultSubstitutions);
});

/**
 * Route: POST /api/meals/active/substitute
 * Swaps an ingredient in the active plan and adjusts macros and budget feasibility.
 */
router.post('/active/substitute', async (req, res) => {
  const { ingredientToSwap, replaceWith, dietType, mealKey } = req.body;
  // mealKey can be 'breakfast', 'lunch', or 'dinner' or 'grocery'

  console.log(`[GourmetFlow] Swapping '${ingredientToSwap}' with '${replaceWith}' in '${mealKey}'`);

  let currentPlan = null;

  try {
    if (getIsConnected()) {
      currentPlan = await MealPlan.findOne().sort({ createdAt: -1 });
    }
  } catch (err) {
    console.error(err);
  }

  if (!currentPlan) {
    currentPlan = inMemoryActivePlan;
  }

  if (!currentPlan) {
    return res.status(404).json({ message: "No active plan to substitute ingredients on." });
  }

  // Find substitution metrics
  let swapOption = null;
  const matchSub = defaultSubstitutions.find(s => s.ingredientName.toLowerCase() === ingredientToSwap.toLowerCase());
  if (matchSub) {
    swapOption = matchSub.options.find(o => o.replaceWith.toLowerCase() === replaceWith.toLowerCase());
  }

  // 1. Update the grocery list
  let updatedGrocery = false;
  currentPlan.groceryList = currentPlan.groceryList.map(item => {
    // Check if ingredient name matches
    if (item.name.toLowerCase().includes(ingredientToSwap.toLowerCase()) || 
        (item.originalName && item.originalName.toLowerCase().includes(ingredientToSwap.toLowerCase()))) {
      
      const prevName = item.originalName || item.name;
      const prevCost = item.cost;
      
      let newCost = prevCost;
      if (swapOption) {
        newCost = prevCost * swapOption.costMultiplier;
      } else {
        newCost = prevCost * 1.2; // Default 20% premium if not defined
      }

      updatedGrocery = true;
      return {
        ...item,
        name: replaceWith,
        originalName: prevName,
        isSubstituted: true,
        cost: parseFloat(newCost.toFixed(2))
      };
    }
    return item;
  });

  // 2. Update the meal recipes themselves
  const updateRecipeIngredients = (recipe) => {
    if (!recipe || !recipe.ingredients) return;
    recipe.ingredients = recipe.ingredients.map(ing => {
      if (ing.toLowerCase().includes(ingredientToSwap.toLowerCase())) {
        return ing.replace(new RegExp(ingredientToSwap, 'gi'), replaceWith);
      }
      return ing;
    });

    // Apply macro impacts if available
    if (swapOption && recipe.macros) {
      recipe.calories = Math.max(0, recipe.calories + swapOption.macroImpact.calories);
      recipe.macros.protein = Math.max(0, recipe.macros.protein + swapOption.macroImpact.protein);
      recipe.macros.carbs = Math.max(0, recipe.macros.carbs + swapOption.macroImpact.carbs);
      recipe.macros.fat = Math.max(0, recipe.macros.fat + swapOption.macroImpact.fat);
      recipe.cost = parseFloat(Math.max(0.5, recipe.cost * swapOption.costMultiplier).toFixed(2));
    }
  };

  if (mealKey === 'all' || mealKey === 'breakfast') updateRecipeIngredients(currentPlan.meals.breakfast);
  if (mealKey === 'all' || mealKey === 'lunch') updateRecipeIngredients(currentPlan.meals.lunch);
  if (mealKey === 'all' || mealKey === 'dinner') updateRecipeIngredients(currentPlan.meals.dinner);

  // Save the updated plan
  try {
    if (getIsConnected() && typeof currentPlan.save === 'function') {
      await currentPlan.save();
      return res.status(200).json(currentPlan);
    }
  } catch (err) {
    console.error('[GourmetFlow] Failed to save substituted plan to DB:', err.message);
  }

  inMemoryActivePlan = currentPlan;
  return res.status(200).json(currentPlan);
});

// --- OFFLINE PLAN BUILDER ENGINE ---

function buildOfflinePlan(options) {
  const { dietType, scheduleType, calorieLimit, budgetLimit, servings, date } = options;

  // Filter recipes based on dietType
  const selectRecipe = (pool, diet) => {
    let matches = pool.filter(r => {
      if (diet === 'None') return true;
      return r.dietTypes && r.dietTypes.includes(diet);
    });
    
    // Fallback if no specific diet match
    if (matches.length === 0) {
      matches = pool.filter(r => r.dietTypes && r.dietTypes.includes('Vegetarian'));
    }
    if (matches.length === 0) {
      matches = pool;
    }
    
    // Random select
    const idx = Math.floor(Math.random() * matches.length);
    return JSON.parse(JSON.stringify(matches[idx])); // Deep copy
  };

  const breakfast = selectRecipe(recipePool.breakfast, dietType);
  const lunch = selectRecipe(recipePool.lunch, dietType);
  const dinner = selectRecipe(recipePool.dinner, dietType);

  // Nutritional calibration (scale meals to match target calorieLimit)
  const currentTotalCals = breakfast.calories + lunch.calories + dinner.calories;
  const scalingFactor = currentTotalCals > 0 ? (calorieLimit / currentTotalCals) : 1;

  const scaleRecipe = (recipe, factor) => {
    recipe.calories = Math.round(recipe.calories * factor);
    recipe.macros.protein = Math.round(recipe.macros.protein * factor);
    recipe.macros.carbs = Math.round(recipe.macros.carbs * factor);
    recipe.macros.fat = Math.round(recipe.macros.fat * factor);
    recipe.cost = parseFloat((recipe.cost * factor * servings).toFixed(2));
    recipe.ingredients = recipe.ingredients.map(ing => {
      // Try to scale numbers in ingredient strings (simple regex replacement)
      return ing.replace(/^([\d\/\.]+)/g, (match) => {
        const val = eval(match); // Handle fractions like 1/2 or float values
        const scaledVal = val * factor * servings;
        if (scaledVal % 1 === 0) return scaledVal.toString();
        return scaledVal.toFixed(1);
      });
    });
  };

  scaleRecipe(breakfast, scalingFactor);
  scaleRecipe(lunch, scalingFactor);
  scaleRecipe(dinner, scalingFactor);

  // Consolidate grocery items
  const rawIngredients = [
    ...breakfast.ingredients.map(i => ({ name: i, cost: breakfast.cost / breakfast.ingredients.length, meal: 'breakfast' })),
    ...lunch.ingredients.map(i => ({ name: i, cost: lunch.cost / lunch.ingredients.length, meal: 'lunch' })),
    ...dinner.ingredients.map(i => ({ name: i, cost: dinner.cost / dinner.ingredients.length, meal: 'dinner' }))
  ];

  const groceryList = [];
  rawIngredients.forEach((item, index) => {
    // Parse category & name
    let category = 'Pantry';
    const lowerName = item.name.toLowerCase();
    if (lowerName.includes('chicken') || lowerName.includes('steak') || lowerName.includes('shrimp') || lowerName.includes('salmon') || lowerName.includes('bacon') || lowerName.includes('cod')) {
      category = 'Meat/Seafood';
    } else if (lowerName.includes('spinach') || lowerName.includes('cucumber') || lowerName.includes('tomato') || lowerName.includes('avocado') || lowerName.includes('asparagus') || lowerName.includes('broccoli') || lowerName.includes('carrot') || lowerName.includes('onion') || lowerName.includes('garlic') || lowerName.includes('lemon') || lowerName.includes('sweet potato') || lowerName.includes('berry') || lowerName.includes('berries')) {
      category = 'Produce';
    } else if (lowerName.includes('milk') || lowerName.includes('butter') || lowerName.includes('mozzarella') || lowerName.includes('cheese') || lowerName.includes('cream')) {
      category = 'Dairy/Alternatives';
    } else if (lowerName.includes('pasta') || lowerName.includes('rice') || lowerName.includes('oats') || lowerName.includes('chia') || lowerName.includes('bread') || lowerName.includes('tortilla')) {
      category = 'Grains/Bakery';
    }

    // Clean name of quantities for shopping items
    const cleanName = item.name.replace(/^[\d\/\.\s]+(tbsp|tsp|cup|can|bunch|strip|slices|g|cloves|wedge|scoop|can)?/g, '').trim();

    const existing = groceryList.find(g => g.name.toLowerCase() === cleanName.toLowerCase());
    if (existing) {
      existing.cost = parseFloat((existing.cost + item.cost).toFixed(2));
      // Concatenate/merge quantities if needed, or keep it simple
    } else {
      groceryList.push({
        _id: 'g_' + index + '_' + Math.random().toString(36).substr(2, 4),
        name: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
        category,
        quantity: item.name.match(/^[\d\/\.\s\w]+/)?.[0]?.trim() || '1 unit',
        cost: parseFloat(item.cost.toFixed(2)),
        bought: false,
        originalName: cleanName.charAt(0).toUpperCase() + cleanName.slice(1),
        isSubstituted: false
      });
    }
  });

  // Cooking To-Do Timeline generation based on schedule
  const todoList = [];
  const addTodo = (timeStr, task, durationMin, category) => {
    todoList.push({
      _id: 't_' + todoList.length + '_' + Math.random().toString(36).substr(2, 4),
      timeStr,
      task,
      durationMin,
      category,
      done: false
    });
  };

  if (scheduleType === 'Busy') {
    addTodo("07:45 AM", `Quick Prep & Eat Breakfast: Assemble ${breakfast.name}.`, breakfast.prepTime + breakfast.cookTime, "cook");
    addTodo("12:15 PM", `Rapid Lunch Assembly: Cook ${lunch.name}.`, lunch.prepTime + lunch.cookTime, "cook");
    addTodo("06:30 PM", `Dinner Rush: Prepare and cook ${dinner.name}.`, dinner.prepTime + dinner.cookTime, "cook");
    addTodo("07:15 PM", "Post-dinner kitchen clean-down & pack leftovers.", 5, "cleanup");
  } else if (scheduleType === 'WFH') {
    addTodo("08:00 AM", `Morning Kitchen Prep: Chop veggies for lunch/dinner and make coffee.`, 15, "prep");
    addTodo("08:15 AM", `Cook Breakfast: Prepare ${breakfast.name}.`, breakfast.prepTime + breakfast.cookTime, "cook");
    addTodo("11:30 AM", `Midday Marinade: Season meats or prep bases for dinner.`, 10, "prep");
    addTodo("12:30 PM", `Lunch Break Cooking: Prepare ${lunch.name}.`, lunch.prepTime + lunch.cookTime, "cook");
    addTodo("06:00 PM", `Dinner Preparation: Start slow cook/sauté for ${dinner.name}.`, dinner.prepTime + dinner.cookTime, "cook");
    addTodo("07:00 PM", "Plate dinner, dim lights, and do a quick kitchen sweep.", 10, "cleanup");
  } else if (scheduleType === 'Leisurely') {
    addTodo("09:00 AM", `Gourmet Breakfast: Handcraft ${breakfast.name} and serve with fresh beverage.`, breakfast.prepTime + breakfast.cookTime, "cook");
    addTodo("11:00 AM", `Advanced Prep: Marinade and perform intricate chopping blocks.`, 20, "prep");
    addTodo("01:00 PM", `Culinary Lunch: Take your time crafting ${lunch.name}.`, lunch.prepTime + lunch.cookTime, "cook");
    addTodo("05:30 PM", `Chef's Dinner Project: Slow bake/roast and assemble ${dinner.name}.`, dinner.prepTime + dinner.cookTime, "cook");
    addTodo("07:00 PM", "Garnish dishes and plate with pro presentation.", 10, "cook");
    addTodo("08:00 PM", "Deep cleaning and sorting pantry shelves.", 20, "cleanup");
  } else { // Normal
    addTodo("08:00 AM", `Breakfast: Prepare ${breakfast.name}.`, breakfast.prepTime + breakfast.cookTime, "cook");
    addTodo("12:30 PM", `Lunch: Prepare ${lunch.name}.`, lunch.prepTime + lunch.cookTime, "cook");
    addTodo("06:00 PM", `Dinner: Prepare ${dinner.name}.`, dinner.prepTime + dinner.cookTime, "cook");
    addTodo("07:30 PM", "Wipe down counters and load dishwasher.", 10, "cleanup");
  }

  return {
    date,
    dietType,
    scheduleType,
    calorieLimit,
    budgetLimit,
    meals: { breakfast, lunch, dinner },
    groceryList,
    todoList
  };
}

module.exports = router;
