// server/services/project.service.ts
// Project service - handles project CRUD operations

import { eq, and, count, like } from 'drizzle-orm';
import { db } from '../db';
import {
  projects,
  sources,
  processingRuns,
  processingConfigurations,
  Project,
} from '../db/schema';
import {
  NotFoundError,
  DuplicateProjectNameError,
} from '../errors';
import { PaginationMeta, buildPaginationMeta } from '../lib/validation';

export interface ProjectSummary {
  id: number;
  name: string;
  description: string | null;
  sourceCount: number;
  lastRunStatus: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProjectFull extends ProjectSummary {
  sources: Array<{
    id: number;
    name: string;
    type: string;
    status: string;
    rowCount: number | null;
  }>;
  latestRun: {
    id: number;
    status: string;
    progress: number | null;
    completedAt: Date | null;
  } | null;
}

/**
 * List projects in an organisation.
 */
export async function listProjects(
  organizationId: number,
  options: {
    search?: string;
    page: number;
    limit: number;
    offset: number;
  }
): Promise<{ projects: ProjectSummary[]; pagination: PaginationMeta }> {
  const whereConditions = [eq(projects.organizationId, organizationId)];

  if (options.search) {
    whereConditions.push(like(projects.name, `%${options.search}%`));
  }

  const [totalResult] = await db
    .select({ count: count() })
    .from(projects)
    .where(and(...whereConditions));

  const total = totalResult.count;

  const projectList = await db.query.projects.findMany({
    where: and(...whereConditions),
    with: {
      sources: true,
      processingRuns: {
        orderBy: (runs, { desc }) => [desc(runs.createdAt)],
        limit: 1,
      },
    },
    limit: options.limit,
    offset: options.offset,
    orderBy: (projects, { desc }) => [desc(projects.createdAt)],
  });

  const projectSummaries: ProjectSummary[] = projectList.map((p) => ({
    id: p.id,
    name: p.name,
    description: p.description,
    sourceCount: p.sources.length,
    lastRunStatus: p.processingRuns[0]?.status || null,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  }));

  return {
    projects: projectSummaries,
    pagination: buildPaginationMeta(options.page, options.limit, total),
  };
}

/**
 * Create a new project.
 */
export async function createProject(
  organizationId: number,
  data: { name: string; description?: string }
): Promise<ProjectFull> {
  // Check for duplicate name in organization
  const existing = await db.query.projects.findFirst({
    where: and(
      eq(projects.organizationId, organizationId),
      eq(projects.name, data.name)
    ),
  });

  if (existing) {
    throw new DuplicateProjectNameError();
  }

  // Create project
  const [newProject] = await db
    .insert(projects)
    .values({
      organizationId,
      name: data.name,
      description: data.description || null,
    })
    .returning();

  // Auto-create empty processing configuration
  await db.insert(processingConfigurations).values({
    projectId: newProject.id,
    deidentificationRules: [],
    qualityFilters: [],
    roleIdentification: null,
    isComplete: false,
  });

  return {
    id: newProject.id,
    name: newProject.name,
    description: newProject.description,
    sourceCount: 0,
    lastRunStatus: null,
    createdAt: newProject.createdAt,
    updatedAt: newProject.updatedAt,
    sources: [],
    latestRun: null,
  };
}

/**
 * Get project details.
 */
export async function getProject(
  projectId: number,
  organizationId: number
): Promise<ProjectFull> {
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
    with: {
      sources: {
        orderBy: (sources, { desc }) => [desc(sources.createdAt)],
      },
      processingRuns: {
        orderBy: (runs, { desc }) => [desc(runs.createdAt)],
        limit: 1,
      },
    },
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  return {
    id: project.id,
    name: project.name,
    description: project.description,
    sourceCount: project.sources.length,
    lastRunStatus: project.processingRuns[0]?.status || null,
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    sources: project.sources.map((s) => ({
      id: s.id,
      name: s.name,
      type: s.type,
      status: s.status,
      rowCount: s.rowCount,
    })),
    latestRun: project.processingRuns[0]
      ? {
          id: project.processingRuns[0].id,
          status: project.processingRuns[0].status,
          progress: project.processingRuns[0].progress,
          completedAt: project.processingRuns[0].completedAt,
        }
      : null,
  };
}

/**
 * Update a project.
 */
export async function updateProject(
  projectId: number,
  organizationId: number,
  data: { name?: string; description?: string }
): Promise<ProjectFull> {
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  // Check for duplicate name if changing
  if (data.name && data.name !== project.name) {
    const existing = await db.query.projects.findFirst({
      where: and(
        eq(projects.organizationId, organizationId),
        eq(projects.name, data.name)
      ),
    });

    if (existing) {
      throw new DuplicateProjectNameError();
    }
  }

  await db
    .update(projects)
    .set({
      ...(data.name && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      updatedAt: new Date(),
    })
    .where(eq(projects.id, projectId));

  return getProject(projectId, organizationId);
}

/**
 * Delete a project.
 */
export async function deleteProject(
  projectId: number,
  organizationId: number
): Promise<void> {
  const project = await db.query.projects.findFirst({
    where: and(
      eq(projects.id, projectId),
      eq(projects.organizationId, organizationId)
    ),
  });

  if (!project) {
    throw new NotFoundError('Project');
  }

  // Cascade delete will handle related records
  await db.delete(projects).where(eq(projects.id, projectId));
}
