import { z } from 'zod';

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[a-z]/, 'Password must include a lowercase letter')
  .regex(/[A-Z]/, 'Password must include an uppercase letter')
  .regex(/\d/, 'Password must include a number');

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username must be at most 30 characters')
      .regex(
        /^[a-zA-Z0-9._-]+$/,
        'Username may only contain letters, numbers, dots, dashes and underscores',
      ),
    email: z.email('Enter a valid email address').max(254).toLowerCase().trim(),
    password,
  })
  .strict();

export const loginSchema = z
  .object({
    // Deliberately permissive: a wrong value simply fails to match a user.
    usernameOrEmail: z.string().trim().min(1, 'Enter your username or email').max(254),
    password: z.string().min(1, 'Enter your password').max(128),
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(128),
    newPassword: password,
  })
  .strict();

export const updateProfileSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(30)
      .regex(/^[a-zA-Z0-9._-]+$/)
      .optional(),
    email: z.email().max(254).toLowerCase().trim().optional(),
  })
  .strict()
  .refine((value) => value.username !== undefined || value.email !== undefined, {
    message: 'Provide at least one field to update',
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
