const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Category name is required'],
      unique: true,
      trim: true,
      maxlength: [60, 'Category name must be at most 60 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [240, 'Description must be at most 240 characters'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Category', categorySchema);
