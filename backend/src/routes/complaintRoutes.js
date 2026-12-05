const express = require('express');
const complaintController = require('../controllers/complaintController');
const { protect, authorize } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { complaintSubmitLimiter } = require('../middleware/rateLimiter');
const {
  createComplaintValidator,
  updateStatusValidator,
  reassignValidator,
} = require('../middleware/validators/complaintValidators');

const router = express.Router();

router.use(protect); // every complaint route requires a logged-in user

router.post(
  '/',
  authorize('citizen'),
  complaintSubmitLimiter,
  upload.single('photo'),
  createComplaintValidator,
  complaintController.createComplaint
);

router.get('/mine', authorize('citizen'), complaintController.getMyComplaints);
router.get('/map', complaintController.getComplaintsForMap);
router.get('/queue', authorize('department_staff'), complaintController.getDepartmentQueue);
router.get('/:id', complaintController.getComplaintById);

router.patch(
  '/:id/status',
  authorize('department_staff', 'admin'),
  updateStatusValidator,
  complaintController.updateStatus
);

router.patch(
  '/:id/reassign',
  authorize('admin'),
  reassignValidator,
  complaintController.reassignComplaint
);

module.exports = router;
