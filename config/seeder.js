const mongoose = require('mongoose');
const Substitution = require('../models/Substitution');

// Predefined Substitutions Database
const substitutions = [
  {
    ingredientName: "milk",
    category: "dairy",
    options: [
      { dietType: "Vegan", replaceWith: "Almond Milk", notes: "Use unsweetened almond milk for a neutral flavor.", macroImpact: { calories: -80, protein: -7, carbs: -10, fat: -2 }, costMultiplier: 1.2 },
      { dietType: "Dairy-free", replaceWith: "Coconut Milk", notes: "Rich and creamy alternative.", macroImpact: { calories: 40, protein: -6, carbs: -8, fat: 5 }, costMultiplier: 1.3 },
      { dietType: "Keto", replaceWith: "Heavy Cream (watered down)", notes: "Adds fat while cutting carbohydrates.", macroImpact: { calories: 150, protein: -6, carbs: -11, fat: 18 }, costMultiplier: 1.1 }
    ]
  },
  {
    ingredientName: "chicken breast",
    category: "meat",
    options: [
      { dietType: "Vegan", replaceWith: "Extra Firm Tofu", notes: "Press tofu to remove excess water before cooking.", macroImpact: { calories: -50, protein: -15, carbs: 2, fat: -1 }, costMultiplier: 0.8 },
      { dietType: "Vegetarian", replaceWith: "Tempeh", notes: "Gives a nutty flavor and dense texture.", macroImpact: { calories: 20, protein: -8, carbs: 8, fat: 4 }, costMultiplier: 1.1 }
    ]
  },
  {
    ingredientName: "ground beef",
    category: "meat",
    options: [
      { dietType: "Vegan", replaceWith: "Brown Lentils", notes: "Great texture for sauces and stews.", macroImpact: { calories: -70, protein: -10, carbs: 25, fat: -12 }, costMultiplier: 0.5 },
      { dietType: "Vegetarian", replaceWith: "Textured Vegetable Protein (TVP)", notes: "Rehydrate in hot veggie broth first.", macroImpact: { calories: -80, protein: -4, carbs: 8, fat: -13 }, costMultiplier: 0.6 }
    ]
  },
  {
    ingredientName: "egg",
    category: "dairy",
    options: [
      { dietType: "Vegan", replaceWith: "Flax Egg (1 tbsp ground flax + 3 tbsp water)", notes: "Let sit for 5 minutes to thicken.", macroImpact: { calories: -20, protein: -4, carbs: 2, fat: -1 }, costMultiplier: 0.9 },
      { dietType: "Egg-free", replaceWith: "Mashed Banana (1/2 cup)", notes: "Good for baking, adds sweetness.", macroImpact: { calories: 50, protein: -5, carbs: 20, fat: -5 }, costMultiplier: 0.7 }
    ]
  },
  {
    ingredientName: "butter",
    category: "dairy",
    options: [
      { dietType: "Vegan", replaceWith: "Coconut Oil", notes: "1:1 swap. Adds a slight coconut aroma.", macroImpact: { calories: 0, protein: 0, carbs: 0, fat: 0 }, costMultiplier: 1.1 },
      { dietType: "Dairy-free", replaceWith: "Extra Virgin Olive Oil", notes: "Best for savory cooking, reduce volume by 25%.", macroImpact: { calories: 5, protein: 0, carbs: 0, fat: 1 }, costMultiplier: 1.2 }
    ]
  },
  {
    ingredientName: "soy sauce",
    category: "pantry",
    options: [
      { dietType: "Gluten-free", replaceWith: "Tamari", notes: "1:1 swap. Richer, slightly darker soy sauce.", macroImpact: { calories: 0, protein: 1, carbs: 0, fat: 0 }, costMultiplier: 1.3 },
      { dietType: "Paleo", replaceWith: "Coconut Aminos", notes: "Slightly sweeter and lower in sodium.", macroImpact: { calories: 15, protein: -1, carbs: 3, fat: 0 }, costMultiplier: 1.5 }
    ]
  },
  {
    ingredientName: "pasta",
    category: "grains",
    options: [
      { dietType: "Keto", replaceWith: "Zucchini Noodles (Zoodles)", notes: "Spiralize fresh zucchini; sauté for 2 mins.", macroImpact: { calories: -180, protein: -5, carbs: -35, fat: 0 }, costMultiplier: 0.9 },
      { dietType: "Gluten-free", replaceWith: "Brown Rice Pasta", notes: "Boil with plenty of water; do not overcook.", macroImpact: { calories: 20, protein: 0, carbs: 5, fat: 1 }, costMultiplier: 1.4 },
      { dietType: "Low-carb", replaceWith: "Spaghetti Squash", notes: "Roast and shred with a fork.", macroImpact: { calories: -150, protein: -4, carbs: -30, fat: 0 }, costMultiplier: 1.1 }
    ]
  },
  {
    ingredientName: "white rice",
    category: "grains",
    options: [
      { dietType: "Keto", replaceWith: "Cauliflower Rice", notes: "Pulse raw cauliflower in food processor; steam or sauté.", macroImpact: { calories: -160, protein: -2, carbs: -32, fat: 0 }, costMultiplier: 1.1 },
      { dietType: "Low-carb", replaceWith: "Broccoli Rice", notes: "Chop broccoli heads finely; cook with butter/oil.", macroImpact: { calories: -150, protein: 0, carbs: -28, fat: 0 }, costMultiplier: 1.2 }
    ]
  }
];

// Predefined Recipe Pool
const recipePool = {
  breakfast: [
    {
      name: "Avocado & Bacon Egg Skillet",
      dietTypes: ["Keto", "Gluten-free", "Low-carb"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Balanced", "Premium"],
      calories: 420,
      macros: { protein: 22, carbs: 5, fat: 36 },
      prepTime: 5,
      cookTime: 10,
      cost: 4.50,
      ingredients: ["2 Eggs", "2 strips Bacon", "1/2 Avocado", "1 tbsp Olive Oil", "Salt & Pepper to taste"],
      instructions: [
        "Cook bacon in a skillet over medium heat until crispy. Remove and crumble.",
        "Drain excess grease, leaving 1 tsp in the pan. Crack eggs into the skillet and fry to preference.",
        "Slice avocado and plate alongside eggs and crumbled bacon. Drizzle with olive oil and season."
      ]
    },
    {
      name: "Chia Berry Protein Bowl",
      dietTypes: ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Balanced", "Low-budget"],
      calories: 280,
      macros: { protein: 8, carbs: 32, fat: 12 },
      prepTime: 5,
      cookTime: 0,
      cost: 2.20,
      ingredients: ["3 tbsp Chia Seeds", "1 cup Milk", "1/2 cup Mixed Berries", "1 tbsp Maple Syrup", "1 tbsp Pumpkin Seeds"],
      instructions: [
        "Whisk chia seeds, milk, and maple syrup in a bowl. Let sit for 5-10 minutes (or prepare overnight).",
        "Once gelled, stir well to break up any clumps.",
        "Top with fresh berries and pumpkin seeds before serving."
      ]
    },
    {
      name: "Almond Flour Waffles",
      dietTypes: ["Gluten-free", "Keto", "Vegetarian", "Low-carb"],
      schedules: ["Leisurely", "WFH"],
      budgets: ["Premium", "Balanced"],
      calories: 380,
      macros: { protein: 12, carbs: 10, fat: 32 },
      prepTime: 10,
      cookTime: 12,
      cost: 5.50,
      ingredients: ["1 cup Almond Flour", "2 Eggs", "1/4 cup Milk", "2 tbsp Butter", "1 tsp Baking Powder", "1 tsp Vanilla Extract"],
      instructions: [
        "Preheat your waffle iron.",
        "Whisk eggs, melted butter, milk, and vanilla extract in a medium bowl.",
        "Stir in almond flour, baking powder, and a pinch of salt until smooth.",
        "Pour batter into waffle iron and cook until golden brown (usually 4-6 minutes)."
      ]
    },
    {
      name: "High-Protein Oatmeal Bowl",
      dietTypes: ["Vegetarian", "Low-budget"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Low-budget", "Balanced"],
      calories: 350,
      macros: { protein: 20, carbs: 48, fat: 6 },
      prepTime: 3,
      cookTime: 5,
      cost: 1.50,
      ingredients: ["1/2 cup Rolled Oats", "1 cup Milk", "1 scoop Whey Protein Powder", "1/2 Banana (sliced)", "1 tsp Honey"],
      instructions: [
        "Combine rolled oats and milk in a microwave-safe bowl and microwave for 2 minutes (or cook on stovetop).",
        "Let cool slightly, then stir in protein powder rapidly to avoid clumping.",
        "Top with sliced banana and honey drizzle."
      ]
    },
    {
      name: "Spinach & Tofu Scramble",
      dietTypes: ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free", "Low-carb", "Low-budget"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Low-budget", "Balanced"],
      calories: 220,
      macros: { protein: 16, carbs: 8, fat: 14 },
      prepTime: 5,
      cookTime: 8,
      cost: 1.80,
      ingredients: ["200g Extra Firm Tofu", "1 cup Spinach", "1/2 Onion", "1 tbsp Olive Oil", "1/2 tsp Turmeric", "Salt & Nutritional Yeast"],
      instructions: [
        "Heat olive oil in a pan and sauté chopped onions until translucent.",
        "Crumble tofu directly into the pan using your hands.",
        "Add turmeric, salt, and nutritional yeast, stirring to coat the tofu.",
        "Fold in spinach leaves and cook until wilted (about 2 minutes)."
      ]
    }
  ],
  lunch: [
    {
      name: "Keto Salmon Salad",
      dietTypes: ["Keto", "Gluten-free", "Low-carb", "Dairy-free"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Premium"],
      calories: 520,
      macros: { protein: 34, carbs: 4, fat: 42 },
      prepTime: 10,
      cookTime: 0,
      cost: 9.50,
      ingredients: ["150g Canned Salmon (or grilled)", "2 cups Salad Greens", "1/2 Cucumber", "1/2 Avocado", "2 tbsp Olive Oil", "1 tbsp Lemon Juice"],
      instructions: [
        "Wash and dry greens, then place in a large serving bowl.",
        "Dice cucumber and avocado. Add to the bowl.",
        "Flake salmon on top of the greens.",
        "Whisk olive oil and lemon juice together, then drizzle over salad. Season with salt and pepper."
      ]
    },
    {
      name: "Mediterranean Lentil Salad",
      dietTypes: ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free", "Low-budget"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Low-budget", "Balanced"],
      calories: 390,
      macros: { protein: 18, carbs: 55, fat: 11 },
      prepTime: 10,
      cookTime: 0,
      cost: 2.10,
      ingredients: ["1 cup Cooked Lentils", "1/2 cup Cherry Tomatoes", "1/2 Cucumber", "1/4 cup Red Onion", "1 tbsp Olive Oil", "1 tbsp Red Wine Vinegar"],
      instructions: [
        "In a medium bowl, combine rinsed/cooked lentils, halved cherry tomatoes, and diced cucumber.",
        "Finely chop red onion and add to mixture.",
        "Toss with olive oil, red wine vinegar, salt, pepper, and dried oregano."
      ]
    },
    {
      name: "Garlic Butter Shrimp Zoodles",
      dietTypes: ["Keto", "Gluten-free", "Low-carb"],
      schedules: ["Normal", "WFH", "Leisurely"],
      budgets: ["Premium", "Balanced"],
      calories: 340,
      macros: { protein: 26, carbs: 6, fat: 24 },
      prepTime: 10,
      cookTime: 8,
      cost: 8.00,
      ingredients: ["150g Shrimp (peeled & deveined)", "2 medium Zucchini (for Pasta)", "2 tbsp Butter", "3 cloves Garlic (minced)", "Lemon wedge"],
      instructions: [
        "Spiralize the zucchini to create pasta-like strands. Set aside on a paper towel to absorb water.",
        "Melt butter in a skillet over medium-high heat. Add minced garlic and cook for 1 minute.",
        "Add shrimp and cook until pink and opaque (about 3-4 minutes).",
        "Add zucchini noodles to the skillet. Toss gently for 2 minutes until heated through. Finish with lemon squeeze."
      ]
    },
    {
      name: "Spicy Chickpea Wrap",
      dietTypes: ["Vegan", "Vegetarian", "Dairy-free", "Low-budget"],
      schedules: ["Busy", "Normal", "WFH"],
      budgets: ["Low-budget", "Balanced"],
      calories: 450,
      macros: { protein: 15, carbs: 62, fat: 14 },
      prepTime: 5,
      cookTime: 5,
      cost: 2.50,
      ingredients: ["1 Flour Tortilla", "1/2 cup Chickpeas (mashed)", "1 tbsp Hummus", "1/2 cup Shredded Carrots", "1 tsp Sriracha", "Handful of Spinach"],
      instructions: [
        "Mash chickpeas in a small bowl with hummus, sriracha, and a pinch of salt.",
        "Warm tortilla in a pan for 30 seconds.",
        "Spread chickpea mixture across tortilla, then top with carrots and spinach.",
        "Roll up tightly, slice in half, and serve."
      ]
    },
    {
      name: "Chicken Pesto Caprese Sandwich",
      dietTypes: ["Normal"],
      schedules: ["Normal", "WFH"],
      budgets: ["Balanced", "Premium"],
      calories: 580,
      macros: { protein: 38, carbs: 42, fat: 28 },
      prepTime: 8,
      cookTime: 6,
      cost: 5.80,
      ingredients: ["1 Chicken Breast", "2 slices Ciabatta Bread", "1 tbsp Basil Pesto", "2 slices Mozzarella Cheese", "1 slice Tomato", "1 tsp Balsamic Glaze"],
      instructions: [
        "Grill or sear chicken breast in a skillet until fully cooked (internal temp 165°F/74°C). Slice thinly.",
        "Toast ciabatta slices.",
        "Spread pesto on one bread slice. Layer cooked chicken, mozzarella, tomato, and drizzle balsamic glaze.",
        "Close sandwich and toast in a press or skillet until cheese melts."
      ]
    }
  ],
  dinner: [
    {
      name: "Garlic Butter Ribeye & Asparagus",
      dietTypes: ["Keto", "Gluten-free", "Low-carb"],
      schedules: ["Leisurely"],
      budgets: ["Premium"],
      calories: 720,
      macros: { protein: 46, carbs: 5, fat: 58 },
      prepTime: 10,
      cookTime: 15,
      cost: 16.00,
      ingredients: ["250g Ribeye Steak", "1 bunch Asparagus", "2 tbsp Butter", "2 cloves Garlic", "1 tbsp Olive Oil", "Fresh Rosemary"],
      instructions: [
        "Pat steak dry and season generously with salt and black pepper. Let rest at room temp.",
        "Snap woody ends off asparagus. Heat olive oil in a pan and sauté asparagus for 6-8 minutes until tender-crisp.",
        "In a hot cast-iron skillet, sear steak for 3-4 minutes on each side.",
        "Reduce heat, add butter, smashed garlic, and rosemary. Spoon melted butter over steak (baste) for 2 minutes. Rest steak before slicing."
      ]
    },
    {
      name: "Tofu Cashew Stir-Fry",
      dietTypes: ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free", "Low-budget"],
      schedules: ["Normal", "WFH", "Busy"],
      budgets: ["Low-budget", "Balanced"],
      calories: 410,
      macros: { protein: 18, carbs: 38, fat: 22 },
      prepTime: 15,
      cookTime: 10,
      cost: 3.20,
      ingredients: ["150g Extra Firm Tofu", "1 cup Broccoli florets", "1/2 Red Bell Pepper", "1/4 cup Cashews", "2 tbsp Soy Sauce", "1 tbsp Sesame Oil", "1 tsp Ginger (grated)"],
      instructions: [
        "Press tofu and cut into cubes. Sauté in sesame oil until golden on all sides. Remove from pan.",
        "Add broccoli and sliced bell pepper to the same pan. Stir-fry for 4-5 minutes with a splash of water.",
        "Return tofu to pan, add grated ginger, soy sauce, and cashews.",
        "Toss together for 2 minutes until hot and sauce coats the ingredients."
      ]
    },
    {
      name: "Mediterranean Baked Cod",
      dietTypes: ["Gluten-free", "Low-carb", "Keto", "Dairy-free"],
      schedules: ["Normal", "WFH"],
      budgets: ["Premium", "Balanced"],
      calories: 360,
      macros: { protein: 32, carbs: 8, fat: 22 },
      prepTime: 10,
      cookTime: 18,
      cost: 8.50,
      ingredients: ["180g Cod Fillet", "1/2 cup Cherry Tomatoes", "6 Kalamata Olives (pitted)", "1 tbsp Capers", "2 tbsp Olive Oil", "1 clove Garlic (sliced)", "Lemon juice"],
      instructions: [
        "Preheat oven to 400°F (200°C).",
        "Place cod fillet in a baking dish. Drizzle with 1 tbsp olive oil and lemon juice.",
        "Scatter tomatoes, olives, capers, and garlic slices around and on top of the cod.",
        "Drizzle remaining olive oil and bake for 15-18 minutes until fish flakes easily with a fork."
      ]
    },
    {
      name: "Creamy Tuscan Chicken Pasta",
      dietTypes: ["Normal"],
      schedules: ["Leisurely", "Normal", "WFH"],
      budgets: ["Balanced"],
      calories: 680,
      macros: { protein: 42, carbs: 60, fat: 28 },
      prepTime: 15,
      cookTime: 20,
      cost: 4.80,
      ingredients: ["1 Chicken Breast", "100g Pasta", "1/2 cup Heavy Cream", "1/4 cup Sun-dried Tomatoes", "1 cup Spinach", "1 tbsp Olive Oil", "2 tbsp Parmesan Cheese"],
      instructions: [
        "Boil water and cook pasta according to package instructions.",
        "Season sliced chicken with salt, pepper, Italian herbs, and sear in olive oil until golden. Set aside.",
        "In the same skillet, add heavy cream and sun-dried tomatoes. Simmer for 3 minutes.",
        "Stir in spinach until wilted, then add cooked pasta, chicken, and parmesan. Toss to combine."
      ]
    },
    {
      name: "Sweet Potato Black Bean Chili",
      dietTypes: ["Vegan", "Vegetarian", "Gluten-free", "Dairy-free", "Low-budget"],
      schedules: ["Leisurely", "WFH"],
      budgets: ["Low-budget", "Balanced"],
      calories: 440,
      macros: { protein: 14, carbs: 75, fat: 8 },
      prepTime: 15,
      cookTime: 30,
      cost: 2.00,
      ingredients: ["1 medium Sweet Potato (cubed)", "1 can Black Beans (drained)", "1 can Crushed Tomatoes", "1/2 Onion", "1 tbsp Chili Powder", "1 tbsp Olive Oil"],
      instructions: [
        "Sauté chopped onion in olive oil inside a heavy pot.",
        "Add cubed sweet potato, chili powder, and cook for 3 minutes.",
        "Pour in crushed tomatoes and 1/2 cup water. Cover and simmer for 15-20 minutes until sweet potato is tender.",
        "Add black beans and simmer uncovered for 10 more minutes until chili thickens."
      ]
    }
  ]
};

// Seed database script
const seedDB = async () => {
  try {
    const isDbConnected = mongoose.connection.readyState === 1;
    if (!isDbConnected) {
      console.log("[GourmetFlow Seed] Skipping DB seeding (running in Memory mode).");
      return;
    }
    
    // Seed substitutions
    await Substitution.deleteMany({});
    await Substitution.insertMany(substitutions);
    console.log(`[GourmetFlow Seed] Seeded ${substitutions.length} substitution records.`);
  } catch (error) {
    console.error(`[GourmetFlow Seed] Seeding Error: ${error.message}`);
  }
};

module.exports = {
  substitutions,
  recipePool,
  seedDB
};
