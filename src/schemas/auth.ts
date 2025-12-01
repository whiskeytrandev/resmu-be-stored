import { z } from 'zod';

import { validateDateOfBirth } from '../utils/validator';

export const registerSchema = z.object({
  body: z.object({
    email: z.email('Invalid email format'),
    firstName: z.string().min(1, 'Name is required'),
    lastName: z.string().optional().default(''),
    dateOfBirth: z
      .string()
      .refine(
        validateDateOfBirth,
        'Date of birth must be at least 16 years old'
      ),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    inviteCode: z.string().min(1, 'Invite code is required'),
  }),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  body: z.object({
    email: z.email('Invalid email format'),
    password: z.string().min(1, 'Password is required'),
    fromLocal: z.boolean().optional().default(false),
    rememberMe: z.boolean().optional().default(false),
  }),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const emailSchema = z.object({
  body: z.object({
    email: z.email('Invalid email format'),
  }),
});
export type EmailInput = z.infer<typeof emailSchema>;

export const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Reset token is required'),
    newPassword: z
      .string()
      .min(6, 'New password must be at least 6 characters'),
  }),
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const changePasswordSchema = z.object({
  body: z.object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: z
      .string()
      .min(6, 'New password must be at least 6 characters'),
  }),
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

export const refreshTokenSchema = z.object({
  body: z.object({
    refreshToken: z.string().optional(),
  }),
});
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;

export const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Verification token is required'),
  }),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailSchema>;

export const updateProfileSchema = z.object({
  body: z.object({
    firstName: z.string().min(1, 'First name is required').optional(),
    lastName: z.string().optional(),
    dateOfBirth: z
      .string()
      .refine(
        validateDateOfBirth,
        'Date of birth must be at least 16 years old'
      )
      .optional(),
  }),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
