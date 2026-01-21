// server/services/processing.service.ts
// Processing service - handles processing configuration and runs

import { eq, and, count, desc } from 'drizzle-orm';
import { db } from '../db';
import {
  processingConfigurations,
  processingRuns,
  projects,
  sources,
  outputs,
  ProcessingConfiguration,
  ProcessingRun,
} from '../db/schema';
import { NotFoundError, UnprocessableEntityError } from '../errors';
import { PaginationMeta, buildPaginationMeta } from '../lib/validation';

export interface ProcessingConfigResponse {
  id: number;
  projectId: number;
  deidentificationRules: DeidentificationRule[] | null;
  qualityFilters: QualityFilter[] | null;
  roleIdentification: RoleIdentification | null;
  isComplete: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface DeidentificationRule {
  fieldPath: string;
  method: 'redact' | 'hash' | 'mask' | 'generalize';
  options?: Record<string, unknown>;
}

export interface QualityFilter {
  field: string;
  operator: string;
  value: string | number | boolean;
}

export interface RoleIdentification {
  agentField?: string;
  agentPatterns?: string[];
  customerField?: string;
  customerPatterns?: string[];
}

export interface RunResponse {
  id: number;
  projectId: number;
  triggeredById: number | null;
  status: string;
  currentStage: string | null;
  progress: number | null;
  startedAt: Date | null;
  completedAt: Date | null;
  inputRecordCount: number | null;
  outputRecordCount: number | null;
  filteredRecordCount: number | null;
  piiFieldsProcessed: number | null;
  errorMessage: string | null;
  hasOutput: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Get processing configuration for a project.
 */
export async function getProcessingConfig(
  projectId: number,
  organizationId: number
): Promise<ProcessingConfigResponse> {
  // Verify project belongs to organization
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  let config = await db.query.processingConfigurations.findFirst({
    where: eq(processingConfigurations.projectId, projectId),
  });

  // Auto-create if doesn't exist
  if (!config) {
    const [newConfig] = await db
      .insert(processingConfigurations)
      .values({
        projectId,
        deidentificationRules: [],
        qualityFilters: [],
        roleIdentification: null,
        isComplete: false,
      })
      .returning();
    config = newConfig;
  }

  return {
    id: config.id,
    projectId: config.projectId,
    deidentificationRules: config.deidentificationRules as DeidentificationRule[] | null,
    qualityFilters: config.qualityFilters as QualityFilter[] | null,
    roleIdentification: config.roleIdentification as RoleIdentification | null,
    isComplete: config.isComplete,
    createdAt: config.createdAt,
    updatedAt: config.updatedAt,
  };
}

/**
 * Update processing configuration.
 */
export async function updateProcessingConfig(
  projectId: number,
  organizationId: number,
  data: {
    deidentificationRules?: DeidentificationRule[];
    qualityFilters?: QualityFilter[];
    roleIdentification?: RoleIdentification;
  }
): Promise<ProcessingConfigResponse> {
  // Verify project belongs to organization
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  let config = await db.query.processingConfigurations.findFirst({
    where: eq(processingConfigurations.projectId, projectId),
  });

  const updates: Partial<typeof processingConfigurations.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (data.deidentificationRules !== undefined) {
    updates.deidentificationRules = data.deidentificationRules;
  }

  if (data.qualityFilters !== undefined) {
    updates.qualityFilters = data.qualityFilters;
  }

  if (data.roleIdentification !== undefined) {
    updates.roleIdentification = data.roleIdentification;
  }

  // Check if configuration is complete
  const rules = data.deidentificationRules ?? (config?.deidentificationRules as DeidentificationRule[] | null) ?? [];
  updates.isComplete = rules.length > 0;

  if (config) {
    await db
      .update(processingConfigurations)
      .set(updates)
      .where(eq(processingConfigurations.id, config.id));
  } else {
    const [newConfig] = await db
      .insert(processingConfigurations)
      .values({
        projectId,
        ...updates,
      })
      .returning();
    config = newConfig;
  }

  return getProcessingConfig(projectId, organizationId);
}

/**
 * List processing runs for a project.
 */
export async function listRuns(
  projectId: number,
  organizationId: number,
  options: {
    status?: string;
    page: number;
    limit: number;
    offset: number;
  }
): Promise<{ runs: RunResponse[]; pagination: PaginationMeta }> {
  // Verify project belongs to organization
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  const whereConditions = [eq(processingRuns.projectId, projectId)];
  if (options.status) {
    whereConditions.push(eq(processingRuns.status, options.status));
  }

  const [totalResult] = await db
    .select({ count: count() })
    .from(processingRuns)
    .where(and(...whereConditions));

  const total = totalResult.count;

  const runList = await db.query.processingRuns.findMany({
    where: and(...whereConditions),
    with: {
      output: true,
    },
    limit: options.limit,
    offset: options.offset,
    orderBy: (runs, { desc }) => [desc(runs.createdAt)],
  });

  const runs: RunResponse[] = runList.map((r) => ({
    id: r.id,
    projectId: r.projectId,
    triggeredById: r.triggeredById,
    status: r.status,
    currentStage: r.currentStage,
    progress: r.progress,
    startedAt: r.startedAt,
    completedAt: r.completedAt,
    inputRecordCount: r.inputRecordCount,
    outputRecordCount: r.outputRecordCount,
    filteredRecordCount: r.filteredRecordCount,
    piiFieldsProcessed: r.piiFieldsProcessed,
    errorMessage: r.errorMessage,
    hasOutput: !!r.output,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));

  return {
    runs,
    pagination: buildPaginationMeta(options.page, options.limit, total),
  };
}

/**
 * Trigger a new processing run.
 */
export async function createRun(
  projectId: number,
  organizationId: number,
  userId: number
): Promise<RunResponse> {
  // Verify project belongs to organization
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  // Check configuration is complete
  const config = await db.query.processingConfigurations.findFirst({
    where: eq(processingConfigurations.projectId, projectId),
  });

  if (!config || !config.isComplete) {
    throw new UnprocessableEntityError('Processing configuration is not complete');
  }

  // Check sources exist
  const sourceList = await db.query.sources.findMany({
    where: and(eq(sources.projectId, projectId), eq(sources.status, 'ready')),
  });

  if (sourceList.length === 0) {
    throw new UnprocessableEntityError('No ready sources available for processing');
  }

  // Check no run in progress
  const runningRun = await db.query.processingRuns.findFirst({
    where: and(
      eq(processingRuns.projectId, projectId),
      eq(processingRuns.status, 'running')
    ),
  });

  if (runningRun) {
    throw new UnprocessableEntityError('A processing run is already in progress');
  }

  // Create the run
  const [newRun] = await db
    .insert(processingRuns)
    .values({
      projectId,
      triggeredById: userId,
      status: 'pending',
      progress: 0,
    })
    .returning();

  // In a real implementation, this would trigger a background job
  // For MVP, we'll simulate processing inline

  return {
    id: newRun.id,
    projectId: newRun.projectId,
    triggeredById: newRun.triggeredById,
    status: newRun.status,
    currentStage: newRun.currentStage,
    progress: newRun.progress,
    startedAt: newRun.startedAt,
    completedAt: newRun.completedAt,
    inputRecordCount: newRun.inputRecordCount,
    outputRecordCount: newRun.outputRecordCount,
    filteredRecordCount: newRun.filteredRecordCount,
    piiFieldsProcessed: newRun.piiFieldsProcessed,
    errorMessage: newRun.errorMessage,
    hasOutput: false,
    createdAt: newRun.createdAt,
    updatedAt: newRun.updatedAt,
  };
}

/**
 * Get run details.
 */
export async function getRun(
  runId: number,
  projectId: number,
  organizationId: number
): Promise<RunResponse> {
  // Verify project belongs to organization
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  const run = await db.query.processingRuns.findFirst({
    where: and(
      eq(processingRuns.id, runId),
      eq(processingRuns.projectId, projectId)
    ),
    with: {
      output: true,
    },
  });

  if (!run) {
    throw new NotFoundError('Processing run');
  }

  return {
    id: run.id,
    projectId: run.projectId,
    triggeredById: run.triggeredById,
    status: run.status,
    currentStage: run.currentStage,
    progress: run.progress,
    startedAt: run.startedAt,
    completedAt: run.completedAt,
    inputRecordCount: run.inputRecordCount,
    outputRecordCount: run.outputRecordCount,
    filteredRecordCount: run.filteredRecordCount,
    piiFieldsProcessed: run.piiFieldsProcessed,
    errorMessage: run.errorMessage,
    hasOutput: !!run.output,
    createdAt: run.createdAt,
    updatedAt: run.updatedAt,
  };
}
