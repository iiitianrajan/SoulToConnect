const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const authController = require('../controllers/auth.controller');
const loginLimiter = require('../middleware/rateLimiters');
const adminMiddleware= require('../middleware/roleMiddleware');


router.post('/signup', authController.userSignupController);

router.post('/login',loginLimiter, authController.userLoginController);

router.get('/me', authMiddleware.authMiddleware, authController.userProfileGetController);

router.get('/all',authMiddleware.authMiddleware,adminMiddleware,authController.allUserController );



module.exports = router;
