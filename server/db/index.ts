// server/db/index.ts
// Database connection using postgres-js driver (Constitution Section D mandate)

import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from './schema';

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is required');
}

// Connection pool configuration optimized for Replit
const client = postgres(process.env.DATABASE_URL, {
  max: 10,                    // Maximum pool connections
  idle_timeout: 20,           // Close idle connections after 20s
  connect_timeout: 10,        // Connection timeout 10s
  prepare: false,             // Disable prepared statements for Neon compatibility
});

// Drizzle ORM instance with schema
export const db = drizzle(client, { schema });

// Health check function
export async function checkDatabaseConnection(): Promise<boolean> {
  try {
    await client`SELECT 1`;
    return true;
  } catch (error) {
    console.error('Database connection failed:', error);
    return false;
  }
}

// Graceful shutdown handler
export async function closeDatabaseConnection(): Promise<void> {
  await client.end();
}
