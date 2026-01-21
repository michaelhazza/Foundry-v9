// server/services/source.service.ts
// Source service - handles file uploads and data source management

import { eq, and, count } from 'drizzle-orm';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { db } from '../db';
import { sources, projects, Source } from '../db/schema';
import { NotFoundError, BadRequestError } from '../errors';
import { PaginationMeta, buildPaginationMeta } from '../lib/validation';

export interface SourceResponse {
  id: number;
  projectId: number;
  type: string;
  name: string;
  status: string;
  fileName: string | null;
  fileSize: number | null;
  fileType: string | null;
  rowCount: number | null;
  detectedSchema: SchemaColumn[] | null;
  errorMessage: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SchemaColumn {
  name: string;
  type: 'string' | 'number' | 'boolean' | 'date' | 'unknown';
  piiLikely: boolean;
  sampleValues?: string[];
}

/**
 * List sources in a project.
 */
export async function listSources(
  projectId: number,
  organizationId: number,
  options: {
    status?: string;
    page: number;
    limit: number;
    offset: number;
  }
): Promise<{ sources: SourceResponse[]; pagination: PaginationMeta }> {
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

  const whereConditions = [eq(sources.projectId, projectId)];
  if (options.status) {
    whereConditions.push(eq(sources.status, options.status));
  }

  const [totalResult] = await db
    .select({ count: count() })
    .from(sources)
    .where(and(...whereConditions));

  const total = totalResult.count;

  const sourceList = await db.query.sources.findMany({
    where: and(...whereConditions),
    limit: options.limit,
    offset: options.offset,
    orderBy: (sources, { desc }) => [desc(sources.createdAt)],
  });

  const sourceResponses: SourceResponse[] = sourceList.map((s) => ({
    id: s.id,
    projectId: s.projectId,
    type: s.type,
    name: s.name,
    status: s.status,
    fileName: s.fileName,
    fileSize: s.fileSize,
    fileType: s.fileType,
    rowCount: s.rowCount,
    detectedSchema: s.detectedSchema as SchemaColumn[] | null,
    errorMessage: s.errorMessage,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  }));

  return {
    sources: sourceResponses,
    pagination: buildPaginationMeta(options.page, options.limit, total),
  };
}

/**
 * Create a source from file upload.
 */
export async function createSourceFromFile(
  projectId: number,
  organizationId: number,
  file: {
    originalname: string;
    buffer: Buffer;
    mimetype: string;
    size: number;
  }
): Promise<SourceResponse> {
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

  // Validate file size (100MB max)
  const maxSize = 100 * 1024 * 1024;
  if (file.size > maxSize) {
    throw new BadRequestError('File size exceeds 100MB limit');
  }

  // Determine file type
  const fileExtension = file.originalname.split('.').pop()?.toLowerCase();
  let fileType: string;

  if (fileExtension === 'csv' || file.mimetype === 'text/csv') {
    fileType = 'csv';
  } else if (
    fileExtension === 'xlsx' ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    fileType = 'xlsx';
  } else if (fileExtension === 'json' || file.mimetype === 'application/json') {
    fileType = 'json';
  } else {
    throw new BadRequestError('Unsupported file type. Supported: CSV, XLSX, JSON');
  }

  // Parse file and detect schema
  let parsedData: Record<string, unknown>[];
  let detectedSchema: SchemaColumn[];

  try {
    const parseResult = await parseFile(file.buffer, fileType);
    parsedData = parseResult.data;
    detectedSchema = parseResult.schema;
  } catch (error) {
    // Create source with error status
    const [newSource] = await db
      .insert(sources)
      .values({
        projectId,
        type: 'file',
        name: file.originalname,
        status: 'error',
        fileName: file.originalname,
        fileSize: file.size,
        fileType,
        errorMessage: error instanceof Error ? error.message : 'Failed to parse file',
      })
      .returning();

    return {
      id: newSource.id,
      projectId: newSource.projectId,
      type: newSource.type,
      name: newSource.name,
      status: newSource.status,
      fileName: newSource.fileName,
      fileSize: newSource.fileSize,
      fileType: newSource.fileType,
      rowCount: null,
      detectedSchema: null,
      errorMessage: newSource.errorMessage,
      createdAt: newSource.createdAt,
      updatedAt: newSource.updatedAt,
    };
  }

  // Validate record count (100K limit)
  if (parsedData.length > 100000) {
    throw new BadRequestError('File exceeds 100,000 record limit');
  }

  // Store file data and parsed records
  const fileDataBase64 = file.buffer.toString('base64');

  const [newSource] = await db
    .insert(sources)
    .values({
      projectId,
      type: 'file',
      name: file.originalname,
      status: 'ready',
      fileName: file.originalname,
      fileSize: file.size,
      fileType,
      fileData: fileDataBase64,
      detectedSchema,
      rowCount: parsedData.length,
      cachedData: parsedData,
      cachedAt: new Date(),
    })
    .returning();

  return {
    id: newSource.id,
    projectId: newSource.projectId,
    type: newSource.type,
    name: newSource.name,
    status: newSource.status,
    fileName: newSource.fileName,
    fileSize: newSource.fileSize,
    fileType: newSource.fileType,
    rowCount: newSource.rowCount,
    detectedSchema: newSource.detectedSchema as SchemaColumn[],
    errorMessage: newSource.errorMessage,
    createdAt: newSource.createdAt,
    updatedAt: newSource.updatedAt,
  };
}

/**
 * Get source details.
 */
export async function getSource(
  sourceId: number,
  projectId: number,
  organizationId: number
): Promise<SourceResponse> {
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

  const source = await db.query.sources.findFirst({
    where: and(eq(sources.id, sourceId), eq(sources.projectId, projectId)),
  });

  if (!source) {
    throw new NotFoundError('Source');
  }

  return {
    id: source.id,
    projectId: source.projectId,
    type: source.type,
    name: source.name,
    status: source.status,
    fileName: source.fileName,
    fileSize: source.fileSize,
    fileType: source.fileType,
    rowCount: source.rowCount,
    detectedSchema: source.detectedSchema as SchemaColumn[] | null,
    errorMessage: source.errorMessage,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}

/**
 * Delete a source.
 */
export async function deleteSource(
  sourceId: number,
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

  const source = await db.query.sources.findFirst({
    where: and(eq(sources.id, sourceId), eq(sources.projectId, projectId)),
  });

  if (!source) {
    throw new NotFoundError('Source');
  }

  await db.delete(sources).where(eq(sources.id, sourceId));
}

/**
 * Preview source data.
 */
export async function previewSource(
  sourceId: number,
  projectId: number,
  organizationId: number,
  limit: number = 10
): Promise<{ records: Record<string, unknown>[]; total: number }> {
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

  const source = await db.query.sources.findFirst({
    where: and(eq(sources.id, sourceId), eq(sources.projectId, projectId)),
  });

  if (!source) {
    throw new NotFoundError('Source');
  }

  const cachedData = (source.cachedData || []) as Record<string, unknown>[];
  const records = cachedData.slice(0, Math.min(limit, 100));

  return {
    records,
    total: source.rowCount || cachedData.length,
  };
}

// Helper functions for file parsing

async function parseFile(
  buffer: Buffer,
  fileType: string
): Promise<{ data: Record<string, unknown>[]; schema: SchemaColumn[] }> {
  let data: Record<string, unknown>[];

  switch (fileType) {
    case 'csv':
      data = await parseCsv(buffer);
      break;
    case 'xlsx':
      data = parseExcel(buffer);
      break;
    case 'json':
      data = parseJson(buffer);
      break;
    default:
      throw new Error(`Unsupported file type: ${fileType}`);
  }

  if (data.length === 0) {
    throw new Error('File contains no data');
  }

  const schema = detectSchema(data);

  return { data, schema };
}

function parseCsv(buffer: Buffer): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    const csvString = buffer.toString('utf-8');
    Papa.parse(csvString, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        resolve(results.data as Record<string, unknown>[]);
      },
      error: (error: Error) => {
        reject(new Error(`CSV parsing error: ${error.message}`));
      },
    });
  });
}

function parseExcel(buffer: Buffer): Record<string, unknown>[] {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  return XLSX.utils.sheet_to_json(sheet);
}

function parseJson(buffer: Buffer): Record<string, unknown>[] {
  const jsonString = buffer.toString('utf-8');
  const parsed = JSON.parse(jsonString);

  if (Array.isArray(parsed)) {
    return parsed;
  }

  // If it's an object with a data array
  if (parsed.data && Array.isArray(parsed.data)) {
    return parsed.data;
  }

  throw new Error('JSON must be an array or contain a "data" array');
}

function detectSchema(data: Record<string, unknown>[]): SchemaColumn[] {
  if (data.length === 0) return [];

  const sampleSize = Math.min(100, data.length);
  const sample = data.slice(0, sampleSize);
  const columns = Object.keys(sample[0]);

  return columns.map((name) => {
    const values = sample.map((row) => row[name]);
    const type = detectColumnType(values);
    const piiLikely = detectPiiLikelihood(name, values);
    const sampleValues = values
      .slice(0, 3)
      .map((v) => String(v))
      .filter((v) => v !== 'null' && v !== 'undefined');

    return { name, type, piiLikely, sampleValues };
  });
}

function detectColumnType(
  values: unknown[]
): 'string' | 'number' | 'boolean' | 'date' | 'unknown' {
  const nonNullValues = values.filter(
    (v) => v !== null && v !== undefined && v !== ''
  );

  if (nonNullValues.length === 0) return 'unknown';

  const types = nonNullValues.map((v) => {
    if (typeof v === 'boolean') return 'boolean';
    if (typeof v === 'number') return 'number';
    if (typeof v === 'string') {
      if (!isNaN(Number(v)) && v.trim() !== '') return 'number';
      if (/^\d{4}-\d{2}-\d{2}/.test(v)) return 'date';
      return 'string';
    }
    return 'unknown';
  });

  // Return most common type
  const typeCounts = types.reduce(
    (acc, t) => {
      acc[t] = (acc[t] || 0) + 1;
      return acc;
    },
    {} as Record<string, number>
  );

  return Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0][0] as
    | 'string'
    | 'number'
    | 'boolean'
    | 'date'
    | 'unknown';
}

function detectPiiLikelihood(name: string, values: unknown[]): boolean {
  const nameLower = name.toLowerCase();

  // Column name patterns that suggest PII
  const piiPatterns = [
    'email',
    'phone',
    'address',
    'name',
    'first_name',
    'last_name',
    'firstname',
    'lastname',
    'ssn',
    'social_security',
    'dob',
    'date_of_birth',
    'birth',
    'credit_card',
    'card_number',
    'ip_address',
    'ip',
    'customer_id',
    'user_id',
    'account',
  ];

  if (piiPatterns.some((pattern) => nameLower.includes(pattern))) {
    return true;
  }

  // Check value patterns
  const stringValues = values
    .filter((v) => typeof v === 'string')
    .slice(0, 10) as string[];

  // Email pattern
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (stringValues.some((v) => emailPattern.test(v))) {
    return true;
  }

  // Phone pattern (simple)
  const phonePattern = /^\+?[\d\s\-()]{10,}$/;
  if (stringValues.some((v) => phonePattern.test(v))) {
    return true;
  }

  return false;
}
