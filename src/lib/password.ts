import { z } from 'zod'

/** Same rules the backend enforces (auth_service.validate_password_strength). */
export const PASSWORD_SPECIALS = `!@#$%^&*()_+-=[]{}|;':",./<>?`

export const strongPassword = z.string()
  .min(8, 'At least 8 characters')
  .refine((v) => /[A-Z]/.test(v), 'Add at least one uppercase letter')
  .refine((v) => /[a-z]/.test(v), 'Add at least one lowercase letter')
  .refine((v) => /\d/.test(v), 'Add at least one number')
  .refine((v) => [...v].some((c) => PASSWORD_SPECIALS.includes(c)), 'Add at least one special character (e.g. ! @ # $)')

export const PASSWORD_HINT = 'At least 8 characters, with upper and lower case letters, a number and a special character.'
