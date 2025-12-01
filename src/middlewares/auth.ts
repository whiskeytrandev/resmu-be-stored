import { NextFunction, Request, Response } from 'express';
import { ParamsDictionary } from 'express-serve-static-core';

import { StatusCode } from '../enums/status-code';
import { Role, User, UserDoc } from '../models/user';
import { jwtUtil } from '../utils/jwt';
import { AppError } from './error-handler';

export interface AuthenticatedRequest<
  P = ParamsDictionary,
  B = unknown,
  Q = Record<string, unknown>,
> extends Request<P, unknown, B, Q> {
  user?: UserDoc;
}

export class AuthMiddleware {
  authenticate = async (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const token = jwtUtil.extractTokenFromHeader(req.headers.authorization);
      const decoded = jwtUtil.verifyAccessToken(token);

      // Find user (only non-deleted users)
      const user = await User.findOne({
        _id: decoded.userId,
        'flags.isDeleted': false,
      }).select('+flags');

      if (!user) {
        throw new AppError('User not found', StatusCode.NOT_FOUND);
      }

      if (user.flags.isDisabled) {
        throw new AppError(
          'Account is disabled. Please contact support to reactivate your account.',
          StatusCode.FORBIDDEN
        );
      }

      req.user = user;

      next();
    } catch (error) {
      next(error);
    }
  };

  authorize = (...roles: Role[]) => {
    return (
      req: AuthenticatedRequest,
      res: Response,
      next: NextFunction
    ): void => {
      if (!req.user) {
        throw new AppError('Authentication required', StatusCode.UNAUTHORIZED);
      }

      if (!roles.includes(req.user.role)) {
        throw new AppError('Insufficient permissions', StatusCode.FORBIDDEN);
      }

      next();
    };
  };
}

// Create and export singleton instance
export const authMiddleware = new AuthMiddleware();

// Export individual middleware functions for easier use
export const authenticate = authMiddleware.authenticate;
export const authorize = authMiddleware.authorize;
