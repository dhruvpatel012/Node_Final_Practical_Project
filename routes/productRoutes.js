const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const productController = require('../controllers/productController');

// Every product route requires a valid JWT session
router.use(authMiddleware);

router.get('/', productController.listProducts);
router.get('/my', productController.listMyProducts);
router.get('/new', productController.showCreateForm);
router.post('/', productController.createProduct);
router.get('/:id/edit', productController.showEditForm);
router.post('/:id', productController.updateProduct);
router.post('/:id/delete', productController.deleteProduct);

module.exports = router;
