// server/services/integration.service.ts
// Integration service - handles Teamwork Desk API connections

import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import { integrations, projects, sources, Integration } from '../db/schema';
import { NotFoundError, BadRequestError } from '../errors';
import { encrypt, decrypt } from '../lib/encryption';

export interface IntegrationResponse {
  id: number;
  projectId: number;
  provider: string;
  baseUrl: string | null;
  connectionStatus: string;
  lastTestedAt: Date | null;
  importConfig: Record<string, unknown> | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
  // Note: apiKey is NEVER returned
}

/**
 * List integrations in a project.
 */
export async function listIntegrations(
  projectId: number,
  organizationId: number
): Promise<IntegrationResponse[]> {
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

  const integrationList = await db.query.integrations.findMany({
    where: eq(integrations.projectId, projectId),
    orderBy: (integrations, { desc }) => [desc(integrations.createdAt)],
  });

  // Never return apiKey
  return integrationList.map((i) => ({
    id: i.id,
    projectId: i.projectId,
    provider: i.provider,
    baseUrl: i.baseUrl,
    connectionStatus: i.connectionStatus,
    lastTestedAt: i.lastTestedAt,
    importConfig: i.importConfig as Record<string, unknown> | null,
    errorMessage: i.errorMessage,
    createdAt: i.createdAt,
    updatedAt: i.updatedAt,
  }));
}

/**
 * Create a new integration.
 */
export async function createIntegration(
  projectId: number,
  organizationId: number,
  data: {
    provider: string;
    apiKey: string;
    baseUrl: string;
    importConfig?: Record<string, unknown>;
  }
): Promise<IntegrationResponse> {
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

  // CRITICAL: Encrypt API key before storage
  const encryptedApiKey = encrypt(data.apiKey);

  const [newIntegration] = await db
    .insert(integrations)
    .values({
      projectId,
      provider: data.provider,
      apiKey: encryptedApiKey,
      baseUrl: data.baseUrl,
      connectionStatus: 'pending',
      importConfig: data.importConfig || null,
    })
    .returning();

  return {
    id: newIntegration.id,
    projectId: newIntegration.projectId,
    provider: newIntegration.provider,
    baseUrl: newIntegration.baseUrl,
    connectionStatus: newIntegration.connectionStatus,
    lastTestedAt: newIntegration.lastTestedAt,
    importConfig: newIntegration.importConfig as Record<string, unknown> | null,
    errorMessage: newIntegration.errorMessage,
    createdAt: newIntegration.createdAt,
    updatedAt: newIntegration.updatedAt,
  };
}

/**
 * Get integration details.
 */
export async function getIntegration(
  integrationId: number,
  projectId: number,
  organizationId: number
): Promise<IntegrationResponse> {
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

  const integration = await db.query.integrations.findFirst({
    where: and(
      eq(integrations.id, integrationId),
      eq(integrations.projectId, projectId)
    ),
  });

  if (!integration) {
    throw new NotFoundError('Integration');
  }

  // Never return apiKey
  return {
    id: integration.id,
    projectId: integration.projectId,
    provider: integration.provider,
    baseUrl: integration.baseUrl,
    connectionStatus: integration.connectionStatus,
    lastTestedAt: integration.lastTestedAt,
    importConfig: integration.importConfig as Record<string, unknown> | null,
    errorMessage: integration.errorMessage,
    createdAt: integration.createdAt,
    updatedAt: integration.updatedAt,
  };
}

/**
 * Update an integration.
 */
export async function updateIntegration(
  integrationId: number,
  projectId: number,
  organizationId: number,
  data: {
    apiKey?: string;
    baseUrl?: string;
    importConfig?: Record<string, unknown>;
  }
): Promise<IntegrationResponse> {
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

  const integration = await db.query.integrations.findFirst({
    where: and(
      eq(integrations.id, integrationId),
      eq(integrations.projectId, projectId)
    ),
  });

  if (!integration) {
    throw new NotFoundError('Integration');
  }

  const updates: Partial<typeof integrations.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (data.apiKey) {
    // CRITICAL: Encrypt new API key
    updates.apiKey = encrypt(data.apiKey);
    updates.connectionStatus = 'pending'; // Reset status when key changes
  }

  if (data.baseUrl !== undefined) {
    updates.baseUrl = data.baseUrl;
  }

  if (data.importConfig !== undefined) {
    updates.importConfig = data.importConfig;
  }

  await db
    .update(integrations)
    .set(updates)
    .where(eq(integrations.id, integrationId));

  return getIntegration(integrationId, projectId, organizationId);
}

/**
 * Delete an integration.
 */
export async function deleteIntegration(
  integrationId: number,
  projectId: number,
  organizationId: number
): Promise<void> {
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

  const integration = await db.query.integrations.findFirst({
    where: and(
      eq(integrations.id, integrationId),
      eq(integrations.projectId, projectId)
    ),
  });

  if (!integration) {
    throw new NotFoundError('Integration');
  }

  await db.delete(integrations).where(eq(integrations.id, integrationId));
}

/**
 * Test integration connection.
 */
export async function testIntegration(
  integrationId: number,
  projectId: number,
  organizationId: number
): Promise<{ success: boolean; message: string }> {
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

  const integration = await db.query.integrations.findFirst({
    where: and(
      eq(integrations.id, integrationId),
      eq(integrations.projectId, projectId)
    ),
  });

  if (!integration) {
    throw new NotFoundError('Integration');
  }

  try {
    // Decrypt API key for testing
    const apiKey = decrypt(integration.apiKey);

    // Test connection to Teamwork Desk API
    const response = await fetch(`${integration.baseUrl}/desk/v1/me.json`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${apiKey}:x`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
    });

    if (response.ok) {
      await db
        .update(integrations)
        .set({
          connectionStatus: 'connected',
          lastTestedAt: new Date(),
          errorMessage: null,
          updatedAt: new Date(),
        })
        .where(eq(integrations.id, integrationId));

      return { success: true, message: 'Connection successful' };
    } else {
      const errorMsg = `API returned ${response.status}: ${response.statusText}`;
      await db
        .update(integrations)
        .set({
          connectionStatus: 'error',
          lastTestedAt: new Date(),
          errorMessage: errorMsg,
          updatedAt: new Date(),
        })
        .where(eq(integrations.id, integrationId));

      return { success: false, message: errorMsg };
    }
  } catch (error) {
    const errorMsg = error instanceof Error ? error.message : 'Connection failed';
    await db
      .update(integrations)
      .set({
        connectionStatus: 'error',
        lastTestedAt: new Date(),
        errorMessage: errorMsg,
        updatedAt: new Date(),
      })
      .where(eq(integrations.id, integrationId));

    return { success: false, message: errorMsg };
  }
}

/**
 * Trigger data sync from Teamwork Desk.
 */
export async function syncIntegration(
  integrationId: number,
  projectId: number,
  organizationId: number
): Promise<{ syncJobId: string; status: string }> {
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

  const integration = await db.query.integrations.findFirst({
    where: and(
      eq(integrations.id, integrationId),
      eq(integrations.projectId, projectId)
    ),
  });

  if (!integration) {
    throw new NotFoundError('Integration');
  }

  if (integration.connectionStatus !== 'connected') {
    throw new BadRequestError('Integration must be connected before syncing');
  }

  // For now, create a simple sync job
  // In production, this would be a background job
  const syncJobId = `sync_${Date.now()}`;

  // Create a source record for the imported data
  const [newSource] = await db
    .insert(sources)
    .values({
      projectId,
      type: 'api',
      name: `Teamwork Desk Import - ${new Date().toISOString()}`,
      status: 'pending',
    })
    .returning();

  // The actual sync would happen asynchronously
  // For MVP, we'll mark it as pending
  return {
    syncJobId,
    status: 'pending',
  };
}
