const mongoose = require('mongoose');
const Product = require('../models/productModel');
const Category = require('../models/categoryModel');
const User = require('../models/userModel');

const MESSAGES = {
  created: 'Product added to the catalog.',
  updated: 'Product details updated.',
  deleted: 'Product deleted.',
};

// Check if the logged-in user owns the product or is an admin
function canModifyProduct(product, user) {
  const ownerId = product.createdBy._id
    ? product.createdBy._id.toString()
    : product.createdBy.toString();
  return user.role === 'admin' || ownerId === user.id;
}

function isValidImageUrl(url) {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch (err) {
    return false;
  }
}

async function validateProductInput(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim() : '';
  const rawPrice = typeof body.price === 'string' ? body.price.trim() : String(body.price ?? '');
  const rawStock = typeof body.stock === 'string' ? body.stock.trim() : String(body.stock ?? '');
  const imageUrl = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';

  const fieldErrors = {};

  if (!name) {
    fieldErrors.name = 'Product name is required.';
  } else if (name.length > 100) {
    fieldErrors.name = 'Product name must be 100 characters or fewer.';
  }

  if (description.length > 600) {
    fieldErrors.description = 'Description must be 600 characters or fewer.';
  }

  const price = Number(rawPrice);
  if (rawPrice === '' || !Number.isFinite(price) || price < 0) {
    fieldErrors.price = 'Enter a valid price of 0 or higher.';
  }

  const stock = Number(rawStock);
  if (rawStock === '' || !Number.isInteger(stock) || stock < 0) {
    fieldErrors.stock = 'Enter a whole number of 0 or higher.';
  }

  if (imageUrl && !isValidImageUrl(imageUrl)) {
    fieldErrors.imageUrl = 'Use a valid http:// or https:// image URL, or leave blank.';
  }

  if (!category || !mongoose.Types.ObjectId.isValid(category)) {
    fieldErrors.category = 'Please select a valid category.';
  } else {
    const categoryExists = await Category.exists({ _id: category });
    if (!categoryExists) {
      fieldErrors.category = 'Selected category does not exist.';
    }
  }

  return {
    values: { name, description, price: rawPrice, stock: rawStock, imageUrl, category },
    parsed: {
      name,
      description,
      price: Number.isFinite(price) ? Math.round(price * 100) / 100 : 0,
      stock: Number.isInteger(stock) ? stock : 0,
      imageUrl,
      category,
    },
    fieldErrors,
  };
}

// Fetch categories together with live product counts directly from MongoDB
async function getCategoriesWithCounts() {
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

async function listProducts(req, res, next) {
  try {
    const categories = await getCategoriesWithCounts();
    const totalCount = await Product.countDocuments();

    const selectedCategoryId =
      typeof req.query.category === 'string' ? req.query.category.trim() : '';

    let filter = {};
    let activeCategory = null;
    let error = null;
    let products = [];

    if (selectedCategoryId) {
      if (!mongoose.Types.ObjectId.isValid(selectedCategoryId)) {
        error = 'Invalid category filter requested. Showing no filtered results.';
      } else {
        activeCategory =
          categories.find((c) => c._id.toString() === selectedCategoryId) || null;
        if (!activeCategory) {
          error = 'The selected category could not be found.';
        } else {
          filter = { category: activeCategory._id };
        }
      }
    }

    if (!error) {
      // Populate referenced category and owner (excluding password hash)
      products = await Product.find(filter)
        .populate('category', 'name description')
        .populate('createdBy', 'username role')
        .sort({ createdAt: -1 });
    }

    return res.render('products/productList', {
      title: activeCategory ? activeCategory.name : 'All Products',
      products,
      categories,
      totalCount,
      activeCategory,
      message: MESSAGES[req.query.msg] || null,
      error,
      returnTo: 'all',
    });
  } catch (err) {
    return next(err);
  }
}

async function listMyProducts(req, res, next) {
  try {
    const products = await Product.find({ createdBy: req.user.id })
      .populate('category', 'name description')
      .populate('createdBy', 'username role')
      .sort({ createdAt: -1 });

    return res.render('products/myProducts', {
      title: 'My Products',
      products,
      message: MESSAGES[req.query.msg] || null,
      returnTo: 'my',
    });
  } catch (err) {
    return next(err);
  }
}

async function showCreateForm(req, res, next) {
  try {
    const categories = await Category.find().sort({ name: 1 });
    return res.render('products/productForm', {
      title: 'Add Product',
      mode: 'create',
      formAction: '/products',
      categories,
      formValues: {
        name: '',
        description: '',
        price: '',
        stock: '1',
        imageUrl: '',
        category: '',
      },
      fieldErrors: {},
      error: null,
    });
  } catch (err) {
    return next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const { values, parsed, fieldErrors } = await validateProductInput(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      const categories = await Category.find().sort({ name: 1 });
      return res.status(400).render('products/productForm', {
        title: 'Add Product',
        mode: 'create',
        formAction: '/products',
        categories,
        formValues: values,
        fieldErrors,
        error: 'Please fix the highlighted fields and try again.',
      });
    }

    const product = await Product.create({
      ...parsed,
      createdBy: req.user.id,
    });

    // Keep the creator's User.products reference list in sync
    await User.findByIdAndUpdate(req.user.id, {
      $addToSet: { products: product._id },
    });

    return res.redirect('/products?msg=created');
  } catch (err) {
    return next(err);
  }
}

async function showEditForm(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).render('error', {
        title: 'Invalid product ID',
        statusCode: 400,
        message: 'The product ID in the link is not valid.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).render('error', {
        title: 'Product not found',
        statusCode: 404,
        message: 'This product does not exist or may have been deleted.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    // Server-side permission check: only owner or admin can edit
    if (!canModifyProduct(product, req.user)) {
      return res.status(403).render('error', {
        title: 'Access denied',
        statusCode: 403,
        message: 'You can only edit products that you created.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    const categories = await Category.find().sort({ name: 1 });
    return res.render('products/productForm', {
      title: 'Edit Product',
      mode: 'edit',
      formAction: `/products/${product._id}`,
      categories,
      formValues: {
        name: product.name,
        description: product.description,
        price: String(product.price),
        stock: String(product.stock),
        imageUrl: product.imageUrl,
        category: product.category.toString(),
      },
      fieldErrors: {},
      error: null,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).render('error', {
        title: 'Invalid product ID',
        statusCode: 400,
        message: 'The product ID in the request is not valid.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).render('error', {
        title: 'Product not found',
        statusCode: 404,
        message: 'This product does not exist or may have been deleted.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    // Server-side permission check: only owner or admin can update
    if (!canModifyProduct(product, req.user)) {
      return res.status(403).render('error', {
        title: 'Access denied',
        statusCode: 403,
        message: 'You can only update products that you created.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    const { values, parsed, fieldErrors } = await validateProductInput(req.body);
    if (Object.keys(fieldErrors).length > 0) {
      const categories = await Category.find().sort({ name: 1 });
      return res.status(400).render('products/productForm', {
        title: 'Edit Product',
        mode: 'edit',
        formAction: `/products/${product._id}`,
        categories,
        formValues: values,
        fieldErrors,
        error: 'Please fix the highlighted fields and try again.',
      });
    }

    product.name = parsed.name;
    product.description = parsed.description;
    product.price = parsed.price;
    product.stock = parsed.stock;
    product.imageUrl = parsed.imageUrl;
    product.category = parsed.category;
    await product.save();

    return res.redirect('/products?msg=updated');
  } catch (err) {
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).render('error', {
        title: 'Invalid product ID',
        statusCode: 400,
        message: 'The product ID in the request is not valid.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).render('error', {
        title: 'Product not found',
        statusCode: 404,
        message: 'This product does not exist or may have already been deleted.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    // Server-side permission check: only owner or admin can delete
    if (!canModifyProduct(product, req.user)) {
      return res.status(403).render('error', {
        title: 'Access denied',
        statusCode: 403,
        message: 'You can only delete products that you created.',
        backUrl: '/products',
        backLabel: 'Back to Products',
      });
    }

    await Product.findByIdAndDelete(product._id);

    // Remove the deleted product's id from its original owner's User.products array
    await User.findByIdAndUpdate(product.createdBy, {
      $pull: { products: product._id },
    });

    const redirectTarget = req.body.returnTo === 'my' ? '/products/my?msg=deleted' : '/products?msg=deleted';
    return res.redirect(redirectTarget);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listProducts,
  listMyProducts,
  showCreateForm,
  createProduct,
  showEditForm,
  updateProduct,
  deleteProduct,
};
