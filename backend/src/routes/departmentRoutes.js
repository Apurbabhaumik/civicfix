const express = require('express');
const departmentController = require('../controllers/departmentController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/', departmentController.listDepartments); // any logged-in user (needed for filing a complaint, reassign UI, etc.)
router.post('/', authorize('admin'), departmentController.createDepartment);
router.patch('/:id', authorize('admin'), departmentController.updateDepartment);

module.exports = router;
