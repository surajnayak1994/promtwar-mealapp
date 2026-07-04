const mongoose = require('mongoose');

const RecipeSchema = new mongoose.Schema({
  name: { type: String, required: true },
  ingredients: [{ type: String }],
  instructions: [{ type: String }],
  prepTime: { type: Number, default: 10 }, // in minutes
  cookTime: { type: Number, default: 15 }, // in minutes
  calories: { type: Number, default: 0 },
  macros: {
    protein: { type: Number, default: 0 }, // in g
    carbs: { type: Number, default: 0 }, // in g
    fat: { type: Number, default: 0 } // in g
  },
  cost: { type: Number, default: 0 } // estimated cost in USD
});

const GroceryItemSchema = new mongoose.Schema({
  _id: { type: String },
  name: { type: String, required: true },
  category: { type: String, default: 'Other' }, // Produce, Pantry, Dairy, Meat, etc.
  quantity: { type: String, default: '1 unit' },
  cost: { type: Number, default: 0 },
  bought: { type: Boolean, default: false },
  originalName: { type: String }, // if swapped via substitution
  isSubstituted: { type: Boolean, default: false }
});

const TodoTaskSchema = new mongoose.Schema({
  _id: { type: String },
  timeStr: { type: String, required: true }, // e.g. "08:30 AM"
  task: { type: String, required: true },
  durationMin: { type: Number, default: 0 }, // optional active timer
  category: { type: String, default: 'prep' }, // prep, cook, cleanup
  done: { type: Boolean, default: false }
});


const MealPlanSchema = new mongoose.Schema({
  date: { type: String, required: true }, // YYYY-MM-DD
  dietType: { type: String, default: 'None' },
  scheduleType: { type: String, default: 'Normal' },
  calorieLimit: { type: Number, default: 2000 },
  budgetLimit: { type: Number, default: 50 },
  meals: {
    breakfast: RecipeSchema,
    lunch: RecipeSchema,
    dinner: RecipeSchema
  },
  groceryList: [GroceryItemSchema],
  todoList: [TodoTaskSchema],
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('MealPlan', MealPlanSchema);
