// server/config.ts
// Application configuration with environment variable validation

export const config = {
  // Server
  port: parseInt(process.env.PORT || '5000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',
  isProduction: process.env.NODE_ENV === 'production',
  isDevelopment: process.env.NODE_ENV !== 'production',

  // Database
  databaseUrl: process.env.DATABASE_URL,

  // JWT
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: '24h',

  // Encryption
  encryptionKey: process.env.ENCRYPTION_KEY,

  // Email (optional)
  resendApiKey: process.env.RESEND_API_KEY,

  // App URL
  appUrl: process.env.APP_URL || 'http://localhost:5000',

  // Rate limiting
  rateLimit: {
    global: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 100,
    },
    auth: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 5,
    },
    upload: {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 10,
    },
  },
};

// Validate required environment variables at startup
export function validateEnv(): void {
  const required = ['DATABASE_URL', 'JWT_SECRET', 'ENCRYPTION_KEY'];
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  // Validate JWT_SECRET length (should be at least 32 characters)
  if (process.env.JWT_SECRET && process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters');
  }

  // Validate ENCRYPTION_KEY format (should be 64 hex characters)
  if (process.env.ENCRYPTION_KEY && !/^[0-9a-fA-F]{64}$/.test(process.env.ENCRYPTION_KEY)) {
    throw new Error('ENCRYPTION_KEY must be exactly 64 hexadecimal characters (256 bits)');
  }
}
