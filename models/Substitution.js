const mongoose = require('mongoose');

const SubstitutionOptionSchema = new mongoose.Schema({
  dietType: { type: String, required: true }, // Vegan, Keto, Gluten-free, Dairy-free, Nut-free, etc.
  replaceWith: { type: String, required: true },
  notes: { type: String },
  macroImpact: {
    calories: { type: Number, default: 0 },
    protein: { type: Number, default: 0 },
    carbs: { type: Number, default: 0 },
    fat: { type: Number, default: 0 }
  },
  costMultiplier: { type: Number, default: 1.0 } // e.g. 1.2 for 20% more expensive
});

const SubstitutionSchema = new mongoose.Schema({
  ingredientName: { type: String, required: true, unique: true }, // lowercase normalized e.g. "milk"
  category: { type: String }, // dairy, baking, meat, grains
  options: [SubstitutionOptionSchema]
});

module.exports = mongoose.model('Substitution', SubstitutionSchema);
