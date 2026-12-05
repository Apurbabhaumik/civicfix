const express = require('express');
const authController = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authLimiter, otpRequestLimiter } = require('../middleware/rateLimiter');
const {
  registerValidator,
  loginValidator,
  otpVerifyValidator,
  emailOnlyValidator,
  resetPasswordValidator,
} = require('../middleware/validators/authValidators');

const router = express.Router();

router.post('/register', authLimiter, registerValidator, authController.register);
router.post('/verify-otp', authLimiter, otpVerifyValidator, authController.verifySignupOtp);
router.post('/resend-otp', otpRequestLimiter, emailOnlyValidator, authController.resendOtp);

router.post('/login', authLimiter, loginValidator, authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

router.post('/forgot-password', otpRequestLimiter, emailOnlyValidator, authController.forgotPassword);
router.post('/reset-password', authLimiter, resetPasswordValidator, authController.resetPassword);

router.get('/me', protect, authController.getMe);

module.exports = router;
