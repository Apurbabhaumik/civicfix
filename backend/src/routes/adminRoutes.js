const express = require('express');
const adminController = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/workload', adminController.getWorkload);
router.get('/resolution-stats', adminController.getResolutionStats);
router.post('/simulate', adminController.runWhatIfSimulation);
router.get('/users', adminController.listUsers);
router.patch('/users/:id', adminController.updateUser);

module.exports = router;
