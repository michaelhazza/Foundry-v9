// server/services/output.service.ts
// Output service - handles output retrieval and download

import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import { outputs, processingRuns, projects, Output } from '../db/schema';
import { NotFoundError } from '../errors';

export interface OutputMetaResponse {
  id: number;
  processingRunId: number;
  recordCount: number;
  canonicalSchema: string;
  availableFormats: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface OutputStatistics {
  totalRecords: number;
  conversationCount?: number;
  messageCount?: number;
  avgConversationLength?: number;
  piiFieldsRedacted?: number;
  qualityFiltered?: number;
}

/**
 * Get output metadata.
 */
export async function getOutputMeta(
  runId: number,
  organizationId: number
): Promise<OutputMetaResponse> {
  // Find the run and verify organization
  const run = await db.query.processingRuns.findFirst({
    where: eq(processingRuns.id, runId),
    with: {
      project: true,
      output: true,
    },
  });

  if (!run || run.project.organizationId !== organizationId) {
    throw new NotFoundError('Processing run');
  }

  if (!run.output) {
    throw new NotFoundError('Output');
  }

  return {
    id: run.output.id,
    processingRunId: run.output.processingRunId,
    recordCount: run.output.recordCount,
    canonicalSchema: run.output.canonicalSchema,
    availableFormats: (run.output.availableFormats as string[]) || ['json', 'jsonl'],
    createdAt: run.output.createdAt,
    updatedAt: run.output.updatedAt,
  };
}

/**
 * Preview output records.
 */
export async function previewOutput(
  runId: number,
  organizationId: number,
  options: { limit: number; offset: number }
): Promise<{ records: Record<string, unknown>[]; total: number }> {
  // Find the run and verify organization
  const run = await db.query.processingRuns.findFirst({
    where: eq(processingRuns.id, runId),
    with: {
      project: true,
      output: true,
    },
  });

  if (!run || run.project.organizationId !== organizationId) {
    throw new NotFoundError('Processing run');
  }

  if (!run.output) {
    throw new NotFoundError('Output');
  }

  const data = (run.output.data || []) as Record<string, unknown>[];
  const records = data.slice(options.offset, options.offset + options.limit);

  return {
    records,
    total: run.output.recordCount,
  };
}

/**
 * Get output data for download.
 */
export async function getOutputData(
  runId: number,
  organizationId: number,
  format: 'json' | 'jsonl' = 'jsonl'
): Promise<{ data: string; filename: string; contentType: string }> {
  // Find the run and verify organization
  const run = await db.query.processingRuns.findFirst({
    where: eq(processingRuns.id, runId),
    with: {
      project: true,
      output: true,
    },
  });

  if (!run || run.project.organizationId !== organizationId) {
    throw new NotFoundError('Processing run');
  }

  if (!run.output) {
    throw new NotFoundError('Output');
  }

  const records = (run.output.data || []) as Record<string, unknown>[];
  const projectName = run.project.name.replace(/[^a-z0-9]/gi, '_').toLowerCase();
  const timestamp = new Date().toISOString().split('T')[0];

  let data: string;
  let filename: string;
  let contentType: string;

  if (format === 'jsonl') {
    data = records.map((r) => JSON.stringify(r)).join('\n');
    filename = `${projectName}_output_${timestamp}.jsonl`;
    contentType = 'application/jsonl';
  } else {
    data = JSON.stringify(records, null, 2);
    filename = `${projectName}_output_${timestamp}.json`;
    contentType = 'application/json';
  }

  return { data, filename, contentType };
}

/**
 * Get output statistics.
 */
export async function getOutputStatistics(
  runId: number,
  organizationId: number
): Promise<OutputStatistics> {
  // Find the run and verify organization
  const run = await db.query.processingRuns.findFirst({
    where: eq(processingRuns.id, runId),
    with: {
      project: true,
      output: true,
    },
  });

  if (!run || run.project.organizationId !== organizationId) {
    throw new NotFoundError('Processing run');
  }

  if (!run.output) {
    throw new NotFoundError('Output');
  }

  const storedStats = run.output.statistics as OutputStatistics | null;

  // Return stored statistics or compute basic ones
  if (storedStats) {
    return storedStats;
  }

  const records = (run.output.data || []) as Record<string, unknown>[];

  return {
    totalRecords: records.length,
    piiFieldsRedacted: run.piiFieldsProcessed || 0,
    qualityFiltered: run.filteredRecordCount || 0,
  };
}
