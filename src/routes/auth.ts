import { Router } from 'express';

import { authController } from '../controllers/auth';
import { authMiddleware } from '../middlewares/auth';
import { validateZod } from '../middlewares/validation';
import {
  changePasswordSchema,
  emailSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from '../schemas/auth';
import { avatarUpload } from '../utils/upload';

const router = Router();

router.post('/register', validateZod(registerSchema), authController.register);

router.post('/login', validateZod(loginSchema), authController.login);

router.post(
  '/forgot-password',
  validateZod(emailSchema),
  authController.forgotPassword
);

router.post(
  '/reset-password',
  validateZod(resetPasswordSchema),
  authController.resetPassword
);

router.post(
  '/verify-email',
  validateZod(verifyEmailSchema),
  authController.verifyEmail
);

// Protected routes - require authentication
router.get('/profile', authMiddleware.authenticate, authController.getProfile);

router.post('/logout', authMiddleware.authenticate, authController.logout);

router.put(
  '/profile',
  authMiddleware.authenticate,
  avatarUpload.single('avatar'),
  validateZod(updateProfileSchema),
  authController.updateProfile
);

router.post(
  '/change-password',
  authMiddleware.authenticate,
  validateZod(changePasswordSchema),
  authController.changePassword
);

router.post(
  '/disable-account',
  authMiddleware.authenticate,
  authController.disableAccount
);

export default router;
