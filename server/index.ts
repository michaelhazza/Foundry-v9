// server/index.ts
// Express server entry point

import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';

import { config, validateEnv } from './config';
import { checkDatabaseConnection, closeDatabaseConnection } from './db';
import { errorHandler } from './middleware/error-handler';
import { requestId } from './middleware/request-id';
import { globalRateLimit } from './middleware/rate-limit';

// Route imports
import authRoutes from './routes/auth.routes';
import organisationRoutes from './routes/organisation.routes';
import projectRoutes from './routes/project.routes';
import sourceRoutes from './routes/source.routes';
import integrationRoutes from './routes/integration.routes';
import schemaMappingRoutes from './routes/schema-mapping.routes';
import processingRoutes from './routes/processing.routes';
import runRoutes from './routes/run.routes';
import outputRoutes from './routes/output.routes';

// Validate environment variables
validateEnv();

const app = express();

// Trust proxy for Replit
app.set('trust proxy', 1);

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Middleware chain (order matters per Architecture 8.1)
app.use(requestId);
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "blob:"],
    },
  },
}));
app.use(cors({
  origin: config.isDevelopment
    ? ['http://localhost:5000', 'http://localhost:3000']
    : [config.appUrl],
  credentials: true,
}));
app.use(morgan(config.isDevelopment ? 'dev' : 'combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(globalRateLimit);

// Health check endpoint
app.get('/api/health', async (_req, res) => {
  const dbHealthy = await checkDatabaseConnection();
  res.json({
    status: dbHealthy ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    database: dbHealthy ? 'connected' : 'disconnected',
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/organisations', organisationRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/projects/:projectId/sources', sourceRoutes);
app.use('/api/projects/:projectId/integrations', integrationRoutes);
app.use('/api/sources/:sourceId/schema-mapping', schemaMappingRoutes);
app.use('/api/projects/:projectId', processingRoutes);
app.use('/api/projects/:projectId/runs', runRoutes);
app.use('/api/runs/:runId/output', outputRoutes);

// Serve static files in production
if (config.isProduction) {
  const staticPath = path.join(__dirname, '../dist/public');
  app.use(express.static(staticPath));

  // SPA fallback - serve index.html for all non-API routes
  app.get('*', (_req, res) => {
    res.sendFile(path.join(staticPath, 'index.html'));
  });
}

// Global error handler (must be last)
app.use(errorHandler);

// Start server
const server = app.listen(config.port, '0.0.0.0', () => {
  console.log(`🚀 Server running on port ${config.port}`);
  console.log(`📦 Environment: ${config.nodeEnv}`);
});

// Graceful shutdown
const shutdown = async () => {
  console.log('\n🛑 Shutting down gracefully...');

  server.close(async () => {
    await closeDatabaseConnection();
    console.log('👋 Server closed');
    process.exit(0);
  });

  // Force close after 10 seconds
  setTimeout(() => {
    console.error('⚠️ Forced shutdown');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

export default app;
