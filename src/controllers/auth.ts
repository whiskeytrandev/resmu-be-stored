import { Request, Response } from 'express';

import { StatusCode } from '../enums/status-code';
import { AuthenticatedRequest } from '../middlewares/auth';
import { AppError, asyncHandler } from '../middlewares/error-handler';
import {
  ChangePasswordInput,
  EmailInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
  VerifyEmailInput,
} from '../schemas/auth';
import authService from '../services/auth';
import { ApiResponse } from '../types';
import { DeviceUtil } from '../utils/device';
import { transformUser } from '../utils/user-transform';

class AuthController {
  register = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const body = req.body as RegisterInput['body'];

      await authService.register({
        email: body.email,
        firstName: body.firstName,
        lastName: body.lastName,
        dateOfBirth: body.dateOfBirth,
        password: body.password,
        inviteCode: body.inviteCode,
      });

      const response: ApiResponse = {
        success: 1,
        message:
          'Registration successful. Please check your email to verify your account.',
      };

      res.status(StatusCode.CREATED).json(response);
    }
  );

  login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const body = req.body as LoginInput['body'];

    // Extract device information from request
    const deviceInfo = DeviceUtil.extractDeviceInfo(req);
    const location = await DeviceUtil.getLocationFromIP(deviceInfo.ipAddress);

    const result = await authService.login({
      email: body.email,
      password: body.password,
      fromLocal: body.fromLocal,
      rememberMe: body.rememberMe,
      deviceInfo,
      location,
    });

    // Set refresh token in cookie
    const fromLocal = body.fromLocal ?? false;
    const rememberMe = body.rememberMe ?? false;

    // If rememberMe is true, set cookie to 30 days, otherwise 7 days
    const maxAge = rememberMe
      ? 30 * 24 * 60 * 60 * 1000 // 30 days
      : 7 * 24 * 60 * 60 * 1000; // 7 days

    const cookieOptions = {
      httpOnly: true,
      secure: !fromLocal, // Secure when not from local (production/remote)
      sameSite: (fromLocal ? 'lax' : 'none') as 'strict' | 'lax' | 'none',
      maxAge,
      path: '/',
    };

    res.cookie('refreshToken', result.tokens.refreshToken, cookieOptions);

    const response: ApiResponse = {
      success: 1,
      data: {
        accessToken: result.tokens.accessToken,
      },
    };

    res.status(StatusCode.OK).json(response);
  });

  forgotPassword = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const body = req.body as EmailInput['body'];

      await authService.forgotPassword({
        email: body.email,
      });

      const response: ApiResponse = {
        success: 1,
        message:
          'If an account with that email exists, a password reset link has been sent.',
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  resetPassword = asyncHandler(
    async (req: Request, res: Response): Promise<void> => {
      const body = req.body as ResetPasswordInput['body'];

      await authService.resetPassword({
        token: body.token,
        newPassword: body.newPassword,
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  changePassword = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as ChangePasswordInput['body'];

      await authService.changePassword({
        userId: req.user._id.toString(),
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  disableAccount = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      await authService.disableAccount({
        userId: req.user._id.toString(),
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  verifyEmail = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      const body = req.body as VerifyEmailInput['body'];

      await authService.verifyEmail({
        token: body.token,
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  getProfile = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const result = await authService.getProfile(req.user._id.toString());

      const response: ApiResponse = {
        success: 1,
        data: {
          user: transformUser(result.user, {
            includeWallet: true,
            includeTimestamps: true,
            tier: result.tier,
            group: result.group,
            ownedGroups: result.ownedGroups,
          }),
        },
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  logout = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      // Get refresh token from cookie
      const refreshToken = req.cookies?.refreshToken as string | undefined;

      // Extract device information to get deviceId
      const deviceInfo = DeviceUtil.extractDeviceInfo(req as Request);

      await authService.logout({
        userId: req.user._id.toString(),
        refreshToken,
        deviceId: deviceInfo.deviceId,
      });

      // Clear refresh token cookie
      // Try both secure options to ensure cookie is cleared
      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: true,
        sameSite: 'none',
        path: '/',
      });
      res.clearCookie('refreshToken', {
        httpOnly: true,
        secure: false,
        sameSite: 'lax',
        path: '/',
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );

  updateProfile = asyncHandler(
    async (req: AuthenticatedRequest, res: Response): Promise<void> => {
      if (!req.user) {
        throw new AppError('User not authenticated', StatusCode.UNAUTHORIZED);
      }

      const body = req.body as UpdateProfileInput['body'];

      // Get avatar file path if uploaded
      let avatarPath: string | undefined;
      if (req.file) {
        // File path relative to project root (e.g., "uploads/avatars/avatar_123.jpg")
        // Convert to URL path (e.g., "/uploads/avatars/avatar_123.jpg")
        avatarPath = `/${req.file.path.replace(/\\/g, '/')}`;
      }

      await authService.updateProfile(req.user._id.toString(), {
        firstName: body.firstName,
        lastName: body.lastName,
        dateOfBirth: body.dateOfBirth,
        avatar: avatarPath,
      });

      const response: ApiResponse = {
        success: 1,
      };

      res.status(StatusCode.OK).json(response);
    }
  );
}

export const authController = new AuthController();
export default authController;
