const mongoose = require('mongoose');
const Category = require('../models/categoryModel');
const Product = require('../models/productModel');

const MESSAGES = {
  created: 'Category added.',
  updated: 'Category updated.',
  deleted: 'Category deleted.',
};

const ERRORS = {
  in_use: 'This category still has products assigned to it. Move or delete those products first.',
  invalid_edit: 'The category selected for editing is invalid.',
  not_found: 'Category not found.',
};

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function fetchCategoriesWithCounts() {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ name: 1 }),
    Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);

  const countMap = new Map(counts.map((entry) => [entry._id.toString(), entry.count]));
  return categories.map((cat) => ({
    _id: cat._id,
    name: cat.name,
    description: cat.description,
    productCount: countMap.get(cat._id.toString()) || 0,
  }));
}

async function listCategories(req, res, next) {
  try {
    const categories = await fetchCategoriesWithCounts();
    let editingCategory = null;
    let error = ERRORS[req.query.error] || null;
    let formValues = { name: '', description: '' };

    // Allow admin to load an existing category into the inline form via ?edit=ID
    if (req.user.role === 'admin' && req.query.edit) {
      const editId = String(req.query.edit).trim();
      if (!mongoose.Types.ObjectId.isValid(editId)) {
        error = ERRORS.invalid_edit;
      } else {
        editingCategory = categories.find((cat) => cat._id.toString() === editId) || null;
        if (!editingCategory) {
          error = ERRORS.not_found;
        } else {
          formValues = {
            name: editingCategory.name,
            description: editingCategory.description,
          };
        }
      }
    }

    return res.render('categories/categoryList', {
      title: 'Categories',
      categories,
      editingCategory,
      formValues,
      fieldErrors: {},
      message: MESSAGES[req.query.msg] || null,
      error,
    });
  } catch (err) {
    return next(err);
  }
}

async function createCategory(req, res, next) {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

    const fieldErrors = {};
    if (!name) {
      fieldErrors.name = 'Category name is required.';
    } else if (name.length < 2 || name.length > 60) {
      fieldErrors.name = 'Category name must be between 2 and 60 characters.';
    }

    if (description.length > 240) {
      fieldErrors.description = 'Description must be 240 characters or fewer.';
    }

    if (!fieldErrors.name) {
      const duplicate = await Category.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
      });
      if (duplicate) {
        fieldErrors.name = 'A category with this name already exists.';
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      const categories = await fetchCategoriesWithCounts();
      return res.status(400).render('categories/categoryList', {
        title: 'Categories',
        categories,
        editingCategory: null,
        formValues: { name, description },
        fieldErrors,
        message: null,
        error: 'Please fix the highlighted fields.',
      });
    }

    await Category.create({ name, description });
    return res.redirect('/categories?msg=created');
  } catch (err) {
    return next(err);
  }
}

async function updateCategory(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.redirect('/categories?error=invalid_edit');
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.redirect('/categories?error=not_found');
    }

    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const description = typeof req.body.description === 'string' ? req.body.description.trim() : '';

    const fieldErrors = {};
    if (!name) {
      fieldErrors.name = 'Category name is required.';
    } else if (name.length < 2 || name.length > 60) {
      fieldErrors.name = 'Category name must be between 2 and 60 characters.';
    }

    if (description.length > 240) {
      fieldErrors.description = 'Description must be 240 characters or fewer.';
    }

    if (!fieldErrors.name) {
      const duplicate = await Category.findOne({
        _id: { $ne: category._id },
        name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') },
      });
      if (duplicate) {
        fieldErrors.name = 'Another category already uses this name.';
      }
    }

    if (Object.keys(fieldErrors).length > 0) {
      const categories = await fetchCategoriesWithCounts();
      return res.status(400).render('categories/categoryList', {
        title: 'Categories',
        categories,
        editingCategory: category,
        formValues: { name, description },
        fieldErrors,
        message: null,
        error: 'Please fix the highlighted fields.',
      });
    }

    category.name = name;
    category.description = description;
    await category.save();

    return res.redirect('/categories?msg=updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteCategory(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.redirect('/categories?error=not_found');
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.redirect('/categories?error=not_found');
    }

    // Block deletion while any product still references this category
    const productCount = await Product.countDocuments({ category: category._id });
    if (productCount > 0) {
      const categories = await fetchCategoriesWithCounts();
      return res.status(409).render('categories/categoryList', {
        title: 'Categories',
        categories,
        editingCategory: null,
        formValues: { name: '', description: '' },
        fieldErrors: {},
        message: null,
        error: `Cannot delete "${category.name}" because ${productCount} product${
          productCount === 1 ? ' still belongs' : 's still belong'
        } to it.`,
      });
    }

    await Category.findByIdAndDelete(category._id);
    return res.redirect('/categories?msg=deleted');
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
