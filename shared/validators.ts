// shared/validators.ts
// Zod schemas for validation (shared between client and server)

import { z } from 'zod';

// Password validation: min 8 chars, 1 uppercase, 1 digit
export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one digit');

// Email validation
export const emailSchema = z.string().email('Invalid email address').toLowerCase();

// Auth schemas
export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const registerSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long'),
  inviteToken: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token is required'),
  newPassword: passwordSchema,
});

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  currentPassword: z.string().optional(),
  newPassword: passwordSchema.optional(),
}).refine(
  (data) => {
    // If newPassword is provided, currentPassword must also be provided
    if (data.newPassword && !data.currentPassword) {
      return false;
    }
    return true;
  },
  { message: 'Current password is required to change password', path: ['currentPassword'] }
);

// Organisation schemas
export const inviteUserSchema = z.object({
  email: emailSchema,
  role: z.enum(['admin', 'member']).default('member'),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(['admin', 'member']),
});

// Project schemas
export const createProjectSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100, 'Name is too long'),
  description: z.string().max(500).optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
});

// Integration schemas
export const createIntegrationSchema = z.object({
  provider: z.literal('teamwork_desk'),
  apiKey: z.string().min(1, 'API key is required'),
  baseUrl: z.string().url('Invalid base URL'),
  importConfig: z.object({
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    inboxes: z.array(z.string()).optional(),
  }).optional(),
});

export const updateIntegrationSchema = z.object({
  apiKey: z.string().min(1).optional(),
  baseUrl: z.string().url().optional(),
  importConfig: z.object({
    dateFrom: z.string().datetime().optional(),
    dateTo: z.string().datetime().optional(),
    inboxes: z.array(z.string()).optional(),
  }).optional(),
});

// Schema mapping schemas
export const canonicalSchemaEnum = z.enum(['conversation', 'knowledge_document']);

export const fieldMappingSchema = z.object({
  sourceField: z.string(),
  targetField: z.string(),
  transform: z.enum(['none', 'trim', 'lowercase', 'uppercase', 'date']).optional(),
});

export const updateSchemaMappingSchema = z.object({
  canonicalSchema: canonicalSchemaEnum,
  fieldMappings: z.array(fieldMappingSchema).min(1, 'At least one field mapping is required'),
});

// Processing configuration schemas
export const deidentificationRuleSchema = z.object({
  fieldPath: z.string(),
  method: z.enum(['redact', 'hash', 'mask', 'generalize']),
  options: z.record(z.unknown()).optional(),
});

export const qualityFilterSchema = z.object({
  field: z.string(),
  operator: z.enum(['equals', 'notEquals', 'contains', 'notContains', 'greaterThan', 'lessThan']),
  value: z.union([z.string(), z.number(), z.boolean()]),
});

export const roleIdentificationSchema = z.object({
  agentField: z.string().optional(),
  agentPatterns: z.array(z.string()).optional(),
  customerField: z.string().optional(),
  customerPatterns: z.array(z.string()).optional(),
});

export const updateProcessingConfigSchema = z.object({
  deidentificationRules: z.array(deidentificationRuleSchema).optional(),
  qualityFilters: z.array(qualityFilterSchema).optional(),
  roleIdentification: roleIdentificationSchema.optional(),
});

// Type exports
export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type InviteUserInput = z.infer<typeof inviteUserSchema>;
export type UpdateMemberRoleInput = z.infer<typeof updateMemberRoleSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type CreateIntegrationInput = z.infer<typeof createIntegrationSchema>;
export type UpdateIntegrationInput = z.infer<typeof updateIntegrationSchema>;
export type UpdateSchemaMappingInput = z.infer<typeof updateSchemaMappingSchema>;
export type UpdateProcessingConfigInput = z.infer<typeof updateProcessingConfigSchema>;
