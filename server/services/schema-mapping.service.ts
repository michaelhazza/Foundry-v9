// server/services/schema-mapping.service.ts
// Schema mapping service - handles field mapping configuration

import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import { schemaMappings, sources, projects, SchemaMapping } from '../db/schema';
import { NotFoundError, BadRequestError } from '../errors';

export interface SchemaMappingResponse {
  id: number;
  sourceId: number;
  canonicalSchema: string;
  fieldMappings: FieldMapping[];
  isValid: boolean;
  validationErrors: ValidationError[] | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FieldMapping {
  sourceField: string;
  targetField: string;
  transform?: string;
}

export interface ValidationError {
  field: string;
  error: string;
}

// Canonical schema definitions
const CANONICAL_SCHEMAS = {
  conversation: {
    required: ['conversation_id', 'messages'],
    optional: ['created_at', 'customer_id', 'agent_id', 'metadata'],
  },
  knowledge_document: {
    required: ['document_id', 'content'],
    optional: ['title', 'category', 'created_at', 'metadata'],
  },
};

/**
 * Get schema mapping for a source.
 */
export async function getSchemaMapping(
  sourceId: number,
  organizationId: number
): Promise<{ schemaMapping: SchemaMappingResponse | null; canonicalSchemas: typeof CANONICAL_SCHEMAS }> {
  // Verify source belongs to organization
  const source = await db.query.sources.findFirst({
    where: eq(sources.id, sourceId),
    with: {
      project: true,
    },
  });

  if (!source || source.project.organizationId !== organizationId) {
    throw new NotFoundError('Source');
  }

  const mapping = await db.query.schemaMappings.findFirst({
    where: eq(schemaMappings.sourceId, sourceId),
  });

  if (!mapping) {
    return {
      schemaMapping: null,
      canonicalSchemas: CANONICAL_SCHEMAS,
    };
  }

  return {
    schemaMapping: {
      id: mapping.id,
      sourceId: mapping.sourceId,
      canonicalSchema: mapping.canonicalSchema,
      fieldMappings: mapping.fieldMappings as FieldMapping[],
      isValid: mapping.isValid,
      validationErrors: mapping.validationErrors as ValidationError[] | null,
      createdAt: mapping.createdAt,
      updatedAt: mapping.updatedAt,
    },
    canonicalSchemas: CANONICAL_SCHEMAS,
  };
}

/**
 * Update schema mapping (PUT - replaces entire mapping).
 */
export async function updateSchemaMapping(
  sourceId: number,
  organizationId: number,
  data: {
    canonicalSchema: 'conversation' | 'knowledge_document';
    fieldMappings: FieldMapping[];
  }
): Promise<SchemaMappingResponse> {
  // Verify source belongs to organization
  const source = await db.query.sources.findFirst({
    where: eq(sources.id, sourceId),
    with: {
      project: true,
    },
  });

  if (!source || source.project.organizationId !== organizationId) {
    throw new NotFoundError('Source');
  }

  // Validate field mappings against canonical schema
  const schema = CANONICAL_SCHEMAS[data.canonicalSchema];
  const validationErrors: ValidationError[] = [];

  const mappedTargets = data.fieldMappings.map((m) => m.targetField);

  // Check required fields are mapped
  for (const required of schema.required) {
    if (!mappedTargets.includes(required)) {
      validationErrors.push({
        field: required,
        error: `Required field '${required}' is not mapped`,
      });
    }
  }

  const isValid = validationErrors.length === 0;

  // Check if mapping already exists
  const existingMapping = await db.query.schemaMappings.findFirst({
    where: eq(schemaMappings.sourceId, sourceId),
  });

  let mapping: SchemaMapping;

  if (existingMapping) {
    // Update existing
    const [updated] = await db
      .update(schemaMappings)
      .set({
        canonicalSchema: data.canonicalSchema,
        fieldMappings: data.fieldMappings,
        isValid,
        validationErrors: validationErrors.length > 0 ? validationErrors : null,
        updatedAt: new Date(),
      })
      .where(eq(schemaMappings.id, existingMapping.id))
      .returning();
    mapping = updated;
  } else {
    // Create new
    const [created] = await db
      .insert(schemaMappings)
      .values({
        sourceId,
        canonicalSchema: data.canonicalSchema,
        fieldMappings: data.fieldMappings,
        isValid,
        validationErrors: validationErrors.length > 0 ? validationErrors : null,
      })
      .returning();
    mapping = created;
  }

  return {
    id: mapping.id,
    sourceId: mapping.sourceId,
    canonicalSchema: mapping.canonicalSchema,
    fieldMappings: mapping.fieldMappings as FieldMapping[],
    isValid: mapping.isValid,
    validationErrors: mapping.validationErrors as ValidationError[] | null,
    createdAt: mapping.createdAt,
    updatedAt: mapping.updatedAt,
  };
}

/**
 * Preview mapped data.
 */
export async function previewMappedData(
  sourceId: number,
  organizationId: number
): Promise<{ records: Record<string, unknown>[]; mappingValid: boolean }> {
  // Verify source belongs to organization
  const source = await db.query.sources.findFirst({
    where: eq(sources.id, sourceId),
    with: {
      project: true,
    },
  });

  if (!source || source.project.organizationId !== organizationId) {
    throw new NotFoundError('Source');
  }

  const mapping = await db.query.schemaMappings.findFirst({
    where: eq(schemaMappings.sourceId, sourceId),
  });

  if (!mapping) {
    throw new BadRequestError('No schema mapping configured for this source');
  }

  const fieldMappings = mapping.fieldMappings as FieldMapping[];
  const cachedData = (source.cachedData || []) as Record<string, unknown>[];
  const sampleRecords = cachedData.slice(0, 10);

  // Apply mapping to sample records
  const mappedRecords = sampleRecords.map((record) => {
    const mapped: Record<string, unknown> = {};

    for (const fm of fieldMappings) {
      let value = record[fm.sourceField];

      // Apply transform if specified
      if (value !== undefined && fm.transform) {
        switch (fm.transform) {
          case 'trim':
            value = typeof value === 'string' ? value.trim() : value;
            break;
          case 'lowercase':
            value = typeof value === 'string' ? value.toLowerCase() : value;
            break;
          case 'uppercase':
            value = typeof value === 'string' ? value.toUpperCase() : value;
            break;
          case 'date':
            value = typeof value === 'string' ? new Date(value).toISOString() : value;
            break;
        }
      }

      mapped[fm.targetField] = value;
    }

    return mapped;
  });

  return {
    records: mappedRecords,
    mappingValid: mapping.isValid,
  };
}
