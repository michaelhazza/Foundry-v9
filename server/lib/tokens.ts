// server/lib/tokens.ts
// JWT token utilities
// NO TODO COMMENTS ALLOWED IN THIS FILE

import jwt, { SignOptions } from 'jsonwebtoken';
import { randomBytes } from 'crypto';
import { config } from '../config';

export interface TokenPayload {
  userId: number;
  email: string;
  organizationId: number;
  role: string;
}

/**
 * Generate a JWT token for authentication.
 * @param payload - The token payload
 * @returns The signed JWT token
 */
export function generateAuthToken(payload: TokenPayload): string {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: '24h',
  });
}

/**
 * Verify and decode a JWT token.
 * @param token - The JWT token to verify
 * @returns The decoded token payload
 * @throws Error if the token is invalid or expired
 */
export function verifyAuthToken(token: string): TokenPayload {
  if (!config.jwtSecret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.verify(token, config.jwtSecret) as TokenPayload;
}

/**
 * Generate a secure random token for invitations or password resets.
 * @param length - The length of the token in bytes (default: 32)
 * @returns A hex-encoded random token
 */
export function generateSecureToken(length: number = 32): string {
  return randomBytes(length).toString('hex');
}

/**
 * Calculate expiration date.
 * @param hours - Number of hours until expiration
 * @returns The expiration Date
 */
export function getExpirationDate(hours: number): Date {
  const date = new Date();
  date.setHours(date.getHours() + hours);
  return date;
}
