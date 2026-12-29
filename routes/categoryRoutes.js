const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { requireRole } = require('../middleware/roleMiddleware');
const categoryController = require('../controllers/categoryController');

// Logged-in users can view categories; only admins can create, edit, or delete
router.use(authMiddleware);

router.get('/', categoryController.listCategories);
router.post('/', requireRole('admin'), categoryController.createCategory);
router.post('/:id', requireRole('admin'), categoryController.updateCategory);
router.post('/:id/delete', requireRole('admin'), categoryController.deleteCategory);

module.exports = router;
