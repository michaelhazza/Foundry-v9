// server/db/schema.ts
import {
  pgTable,
  serial,
  text,
  timestamp,
  integer,
  boolean,
  jsonb,
  index,
  unique,
} from 'drizzle-orm/pg-core';
import { relations } from 'drizzle-orm';

// =============================================================================
// Audit Columns (shared across all tables)
// =============================================================================

const auditColumns = {
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
};

// =============================================================================
// Organizations
// =============================================================================

export const organizations = pgTable('organizations', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  ...auditColumns,
});

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;

// =============================================================================
// Users
// =============================================================================

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name'),
  role: text('role').notNull().default('member'), // 'admin' | 'member'
  ...auditColumns,
}, (table) => ({
  orgIdIdx: index('users_org_id_idx').on(table.organizationId),
}));

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// =============================================================================
// Invitations
// =============================================================================

export const invitations = pgTable('invitations', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  inviterId: integer('inviter_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  email: text('email').notNull(),
  token: text('token').notNull().unique(),
  role: text('role').notNull().default('member'), // Role to assign on acceptance
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'), // null = unused
  ...auditColumns,
}, (table) => ({
  orgIdIdx: index('invitations_org_id_idx').on(table.organizationId),
  tokenIdx: index('invitations_token_idx').on(table.token),
}));

export type Invitation = typeof invitations.$inferSelect;
export type NewInvitation = typeof invitations.$inferInsert;

// =============================================================================
// Password Reset Tokens
// =============================================================================

export const passwordResetTokens = pgTable('password_reset_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  token: text('token').notNull().unique(),
  expiresAt: timestamp('expires_at').notNull(),
  usedAt: timestamp('used_at'), // null = unused
  ...auditColumns,
}, (table) => ({
  tokenIdx: index('password_reset_tokens_token_idx').on(table.token),
  userIdIdx: index('password_reset_tokens_user_id_idx').on(table.userId),
}));

export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type NewPasswordResetToken = typeof passwordResetTokens.$inferInsert;

// =============================================================================
// Projects
// =============================================================================

export const projects = pgTable('projects', {
  id: serial('id').primaryKey(),
  organizationId: integer('organization_id')
    .notNull()
    .references(() => organizations.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  ...auditColumns,
}, (table) => ({
  orgIdIdx: index('projects_org_id_idx').on(table.organizationId),
  orgNameUnique: unique('projects_org_name_unique').on(table.organizationId, table.name),
}));

export type Project = typeof projects.$inferSelect;
export type NewProject = typeof projects.$inferInsert;

// =============================================================================
// Sources (File Uploads)
// =============================================================================

export const sources = pgTable('sources', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  type: text('type').notNull(), // 'file' | 'api'
  name: text('name').notNull(), // filename or connector name
  status: text('status').notNull().default('pending'), // 'pending' | 'ready' | 'error'

  // File source fields
  fileName: text('file_name'),
  fileSize: integer('file_size'), // bytes
  fileType: text('file_type'), // 'csv' | 'xlsx' | 'json'
  fileData: text('file_data'), // Base64-encoded file content (stored in DB per Architecture)

  // Schema detection results
  detectedSchema: jsonb('detected_schema'), // { columns: [{ name, type, piiLikely }] }
  rowCount: integer('row_count'),

  // Cached data (for preview and processing)
  cachedData: jsonb('cached_data'), // parsed records (up to 100K limit)
  cachedAt: timestamp('cached_at'),

  errorMessage: text('error_message'),
  ...auditColumns,
}, (table) => ({
  projectIdIdx: index('sources_project_id_idx').on(table.projectId),
  statusIdx: index('sources_status_idx').on(table.status),
}));

export type Source = typeof sources.$inferSelect;
export type NewSource = typeof sources.$inferInsert;

// =============================================================================
// Integrations (API Connections - Teamwork Desk)
// =============================================================================

export const integrations = pgTable('integrations', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  provider: text('provider').notNull(), // 'teamwork_desk'

  // CRITICAL: API key stored encrypted (format: iv:encrypted:authTag)
  // Per Architecture Section 7 - AES-256-GCM encryption
  apiKey: text('api_key').notNull(),

  // Connection configuration
  baseUrl: text('base_url'), // Teamwork Desk subdomain URL
  connectionStatus: text('connection_status').notNull().default('pending'), // 'pending' | 'connected' | 'error'
  lastTestedAt: timestamp('last_tested_at'),

  // Import configuration
  importConfig: jsonb('import_config'), // { dateRange, statusFilters, etc. }

  errorMessage: text('error_message'),
  ...auditColumns,
}, (table) => ({
  projectIdIdx: index('integrations_project_id_idx').on(table.projectId),
  providerIdx: index('integrations_provider_idx').on(table.provider),
}));

export type Integration = typeof integrations.$inferSelect;
export type NewIntegration = typeof integrations.$inferInsert;

// =============================================================================
// Schema Mappings
// =============================================================================

export const schemaMappings = pgTable('schema_mappings', {
  id: serial('id').primaryKey(),
  sourceId: integer('source_id')
    .notNull()
    .references(() => sources.id, { onDelete: 'cascade' }),

  // Canonical schema type
  canonicalSchema: text('canonical_schema').notNull(), // 'conversation' | 'knowledge_document'

  // Field mappings: source field -> canonical field
  fieldMappings: jsonb('field_mappings').notNull(), // { sourceField: canonicalField, ... }

  // Validation status
  isValid: boolean('is_valid').notNull().default(false),
  validationErrors: jsonb('validation_errors'), // [{ field, error }]

  ...auditColumns,
}, (table) => ({
  sourceIdIdx: index('schema_mappings_source_id_idx').on(table.sourceId),
}));

export type SchemaMapping = typeof schemaMappings.$inferSelect;
export type NewSchemaMapping = typeof schemaMappings.$inferInsert;

// =============================================================================
// Processing Configurations
// =============================================================================

export const processingConfigurations = pgTable('processing_configurations', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' })
    .unique(), // One-to-one with project

  // De-identification rules (US-PRC-001)
  deidentificationRules: jsonb('deidentification_rules'),

  // Quality filters (US-PRC-002)
  qualityFilters: jsonb('quality_filters'),

  // Role identification config (US-PRC-003)
  roleIdentification: jsonb('role_identification'),

  // Overall config status
  isComplete: boolean('is_complete').notNull().default(false),

  ...auditColumns,
}, (table) => ({
  projectIdIdx: index('processing_configs_project_id_idx').on(table.projectId),
}));

export type ProcessingConfiguration = typeof processingConfigurations.$inferSelect;
export type NewProcessingConfiguration = typeof processingConfigurations.$inferInsert;

// =============================================================================
// Processing Runs
// =============================================================================

export const processingRuns = pgTable('processing_runs', {
  id: serial('id').primaryKey(),
  projectId: integer('project_id')
    .notNull()
    .references(() => projects.id, { onDelete: 'cascade' }),
  triggeredById: integer('triggered_by_id')
    .references(() => users.id, { onDelete: 'set null' }),

  // Run status
  status: text('status').notNull().default('pending'), // 'pending' | 'running' | 'completed' | 'failed'

  // Progress tracking
  currentStage: text('current_stage'), // 'extracting' | 'mapping' | 'deidentifying' | 'filtering' | 'outputting'
  progress: integer('progress').default(0), // 0-100

  // Timing
  startedAt: timestamp('started_at'),
  completedAt: timestamp('completed_at'),

  // Statistics
  inputRecordCount: integer('input_record_count'),
  outputRecordCount: integer('output_record_count'),
  filteredRecordCount: integer('filtered_record_count'),
  piiFieldsProcessed: integer('pii_fields_processed'),

  // Error handling
  errorMessage: text('error_message'),
  errorDetails: jsonb('error_details'),

  ...auditColumns,
}, (table) => ({
  projectIdIdx: index('processing_runs_project_id_idx').on(table.projectId),
  statusIdx: index('processing_runs_status_idx').on(table.status),
  projectStatusIdx: index('processing_runs_project_status_idx').on(table.projectId, table.status),
}));

export type ProcessingRun = typeof processingRuns.$inferSelect;
export type NewProcessingRun = typeof processingRuns.$inferInsert;

// =============================================================================
// Outputs
// =============================================================================

export const outputs = pgTable('outputs', {
  id: serial('id').primaryKey(),
  processingRunId: integer('processing_run_id')
    .notNull()
    .references(() => processingRuns.id, { onDelete: 'cascade' })
    .unique(), // One-to-one with processing run

  // Output data (JSONB for structured storage)
  data: jsonb('data').notNull(),

  // Output metadata
  recordCount: integer('record_count').notNull(),
  canonicalSchema: text('canonical_schema').notNull(), // 'conversation' | 'knowledge_document'

  // Statistics (US-OUT-003)
  statistics: jsonb('statistics'), // { avgConversationLength, messageCount, etc. }

  // Available formats
  availableFormats: jsonb('available_formats').default(['json', 'jsonl']),

  ...auditColumns,
}, (table) => ({
  processingRunIdIdx: index('outputs_processing_run_id_idx').on(table.processingRunId),
}));

export type Output = typeof outputs.$inferSelect;
export type NewOutput = typeof outputs.$inferInsert;

// =============================================================================
// Relations
// =============================================================================

export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  projects: many(projects),
  invitations: many(invitations),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.organizationId],
    references: [organizations.id],
  }),
  invitations: many(invitations),
  passwordResetTokens: many(passwordResetTokens),
  processingRuns: many(processingRuns),
}));

export const invitationsRelations = relations(invitations, ({ one }) => ({
  organization: one(organizations, {
    fields: [invitations.organizationId],
    references: [organizations.id],
  }),
  inviter: one(users, {
    fields: [invitations.inviterId],
    references: [users.id],
  }),
}));

export const passwordResetTokensRelations = relations(passwordResetTokens, ({ one }) => ({
  user: one(users, {
    fields: [passwordResetTokens.userId],
    references: [users.id],
  }),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [projects.organizationId],
    references: [organizations.id],
  }),
  sources: many(sources),
  integrations: many(integrations),
  processingConfiguration: one(processingConfigurations),
  processingRuns: many(processingRuns),
}));

export const sourcesRelations = relations(sources, ({ one, many }) => ({
  project: one(projects, {
    fields: [sources.projectId],
    references: [projects.id],
  }),
  schemaMappings: many(schemaMappings),
}));

export const integrationsRelations = relations(integrations, ({ one }) => ({
  project: one(projects, {
    fields: [integrations.projectId],
    references: [projects.id],
  }),
}));

export const schemaMappingsRelations = relations(schemaMappings, ({ one }) => ({
  source: one(sources, {
    fields: [schemaMappings.sourceId],
    references: [sources.id],
  }),
}));

export const processingConfigurationsRelations = relations(processingConfigurations, ({ one }) => ({
  project: one(projects, {
    fields: [processingConfigurations.projectId],
    references: [projects.id],
  }),
}));

export const processingRunsRelations = relations(processingRuns, ({ one }) => ({
  project: one(projects, {
    fields: [processingRuns.projectId],
    references: [projects.id],
  }),
  triggeredBy: one(users, {
    fields: [processingRuns.triggeredById],
    references: [users.id],
  }),
  output: one(outputs),
}));

export const outputsRelations = relations(outputs, ({ one }) => ({
  processingRun: one(processingRuns, {
    fields: [outputs.processingRunId],
    references: [processingRuns.id],
  }),
}));
