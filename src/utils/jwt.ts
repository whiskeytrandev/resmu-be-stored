import jwt, { SignOptions } from 'jsonwebtoken';

import config from '../config';
import { StatusCode } from '../enums/status-code';
import { AppError } from '../middlewares/error-handler';
import { Role } from '../models/user';
import { IdLike } from '../types/like';

export interface TokenPayload {
  userId: IdLike;
  email: string;
  role: Role;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface DecodedToken extends TokenPayload {
  iat: number;
  exp: number;
  type: 'access' | 'refresh';
}

class JWTUtil {
  generateAccessToken(payload: TokenPayload): string {
    return jwt.sign({ ...payload, type: 'access' }, config.jwt.accessSecret, {
      expiresIn: config.jwt.accessExpiresIn,
    } as SignOptions);
  }

  generateRefreshToken(payload: TokenPayload): string {
    return jwt.sign({ ...payload, type: 'refresh' }, config.jwt.refreshSecret, {
      expiresIn: config.jwt.refreshExpiresIn,
    } as SignOptions);
  }

  generateTokenPair(payload: TokenPayload): TokenPair {
    return {
      accessToken: this.generateAccessToken(payload),
      refreshToken: this.generateRefreshToken(payload),
    };
  }

  verifyAccessToken(token: string): DecodedToken {
    try {
      const decoded = jwt.verify(
        token,
        config.jwt.accessSecret
      ) as DecodedToken;

      if (decoded.type !== 'access') {
        throw new AppError('Invalid token type', StatusCode.UNAUTHORIZED);
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Access token expired', StatusCode.SESSION_EXPIRED);
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid access token', StatusCode.UNAUTHORIZED);
      }
      throw error;
    }
  }

  verifyRefreshToken(token: string): DecodedToken {
    try {
      const decoded = jwt.verify(
        token,
        config.jwt.refreshSecret
      ) as DecodedToken;

      if (decoded.type !== 'refresh') {
        throw new AppError('Invalid token type', StatusCode.UNAUTHORIZED);
      }

      return decoded;
    } catch (error) {
      if (error instanceof jwt.TokenExpiredError) {
        throw new AppError('Refresh token expired', StatusCode.SESSION_EXPIRED);
      } else if (error instanceof jwt.JsonWebTokenError) {
        throw new AppError('Invalid refresh token', StatusCode.UNAUTHORIZED);
      }
      throw error;
    }
  }

  extractTokenFromHeader(authHeader: string | undefined): string {
    if (!authHeader) {
      throw new AppError(
        'Authorization header missing',
        StatusCode.UNAUTHORIZED
      );
    }

    const [bearer, token] = authHeader.split(' ');

    if (bearer !== 'Bearer' || !token) {
      throw new AppError(
        'Invalid authorization format',
        StatusCode.UNAUTHORIZED
      );
    }

    return token;
  }

  getTokenExpiration(token: string): Date {
    try {
      const decoded = jwt.decode(token);
      if (
        typeof decoded === 'object' &&
        decoded !== null &&
        'exp' in decoded &&
        typeof decoded.exp === 'number'
      ) {
        return new Date(decoded.exp * 1000);
      }
      throw new AppError('Invalid token format', StatusCode.BAD_REQUEST);
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError('Failed to decode token', StatusCode.BAD_REQUEST);
    }
  }

  isTokenExpired(token: string): boolean {
    try {
      const expiration = this.getTokenExpiration(token);
      return expiration < new Date();
    } catch (error) {
      return true;
    }
  }

  refreshAccessToken(refreshToken: string): string {
    const decoded = this.verifyRefreshToken(refreshToken);

    const payload: TokenPayload = {
      userId: decoded.userId,
      email: decoded.email,
      role: decoded.role,
    };

    return this.generateAccessToken(payload);
  }
}

export const jwtUtil = new JWTUtil();
export default jwtUtil;
