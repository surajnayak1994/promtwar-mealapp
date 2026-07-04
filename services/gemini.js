const { GoogleGenerativeAI } = require('@google/generative-ai');

/**
 * Generates a meal plan using Gemini API or returns null if key is missing.
 */
const generateMealPlanWithGemini = async (options) => {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey.trim() === '' || apiKey.includes('your_gemini_api_key')) {
    console.log('[GourmetFlow Gemini] No valid GEMINI_API_KEY found. Using offline generator.');
    return null;
  }

  const { dietType, scheduleType, calorieLimit, budgetLimit, servings = 2, date } = options;

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({
      model: 'gemini-2.5-flash',
      generationConfig: { responseMimeType: 'application/json' }
    });


    const systemPrompt = `You are GourmetFlow, an expert AI nutritionist and pro-chef agent.
Generate a structured, professional-grade 1-day meal plan (Breakfast, Lunch, Dinner), a consolidated grocery list, and a personalized cooking to-do timeline based on these constraints:
- Date: ${date}
- Target Diet: ${dietType} (e.g. Keto, Vegan, Vegetarian, Gluten-free, Low-carb, Mediterranean, None)
- Schedule profile for the day: ${scheduleType} (Busy, Normal, WFH, Leisurely)
- Target daily calories: ${calorieLimit} kcal (allow +/- 10% variance)
- Daily grocery budget cap: $${budgetLimit} USD
- Servings (household size): ${servings} people

Return a single JSON object matching this structure EXACTLY:
{
  "date": "${date}",
  "dietType": "${dietType}",
  "scheduleType": "${scheduleType}",
  "calorieLimit": ${calorieLimit},
  "budgetLimit": ${budgetLimit},
  "meals": {
    "breakfast": {
      "name": "Recipe Name",
      "ingredients": ["1 cup ingredient name", "2 units other ingredient"],
      "instructions": ["Step 1 description", "Step 2 description"],
      "prepTime": 5,
      "cookTime": 10,
      "calories": 300,
      "macros": { "protein": 15, "carbs": 25, "fat": 10 },
      "cost": 3.50
    },
    "lunch": {
      "name": "Recipe Name",
      "ingredients": [...],
      "instructions": [...],
      "prepTime": 10,
      "cookTime": 15,
      "calories": 600,
      "macros": { "protein": 30, "carbs": 50, "fat": 20 },
      "cost": 6.50
    },
    "dinner": {
      "name": "Recipe Name",
      "ingredients": [...],
      "instructions": [...],
      "prepTime": 15,
      "cookTime": 25,
      "calories": 700,
      "macros": { "protein": 40, "carbs": 60, "fat": 30 },
      "cost": 10.00
    }
  },
  "groceryList": [
    {
      "name": "Ingredient Name (e.g. Eggs)",
      "category": "Produce" | "Pantry" | "Dairy" | "Meat" | "Other",
      "quantity": "6 units",
      "cost": 2.00,
      "bought": false,
      "originalName": "Ingredient Name",
      "isSubstituted": false
    }
  ],
  "todoList": [
    {
      "timeStr": "08:00 AM",
      "task": "Prep Breakfast: Slice berries and stir chia pudding",
      "durationMin": 5,
      "category": "prep",
      "done": false
    },
    {
      "timeStr": "12:30 PM",
      "task": "Cook Lunch: Sauté salmon and toss salad greens",
      "durationMin": 15,
      "category": "cook",
      "done": false
    }
  ]
}

Guidelines:
1. **Cooking To-Do List based on the day**:
   - If schedule is "Busy", the cooking timeline should contain quick prep tasks, minimal steps, and cooking times.
   - If schedule is "WFH" (Work from Home), include a task to start slow-cooking or marinating in the morning (e.g. "09:00 AM: Start slow cooker/marinate chicken"), and standard lunch/dinner times.
   - If schedule is "Leisurely", add advanced prep steps, baking, resting doughs, and longer cook timers.
   - Map 4-6 specific time slots (e.g. morning prep, breakfast, lunch cook, afternoon prep, dinner cook, cleanup).
2. **Nutrition & Diet**:
   - Keep recipes aligned with the specified diet perspective (e.g., if Vegan, NO meat, dairy, eggs, honey. If Keto, high fat, very low carbs (<20g net carbs for the day), moderate protein. If Gluten-free, no wheat products, soy sauce must be replaced with tamari in ingredients list).
   - Macro sums must match the calorie limit (1g protein = 4 kcal, 1g carb = 4 kcal, 1g fat = 9 kcal).
3. **Grocery & Budget feasibility**:
   - Total of ingredient costs in grocery list must be equal to or less than the daily budget cap. Include prices of goods scaled to the meal size.
   - Group ingredients by Aisle (category).
4. Do not include markdown code block formatting (like \`\`\`json) in your raw response text. Return pure JSON string.`;

    const response = await model.generateContent(systemPrompt);
    const text = response.response.text();
    
    // Clean potential markers just in case
    const cleanText = text.replace(/```json/g, '').replace(/```/g, '').trim();
    const data = JSON.parse(cleanText);
    return data;
  } catch (error) {
    console.error('[GourmetFlow Gemini] Error generating meal plan:', error);
    return null;
  }
};

module.exports = { generateMealPlanWithGemini };
