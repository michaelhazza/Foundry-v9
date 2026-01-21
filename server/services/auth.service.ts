// server/services/auth.service.ts
// Authentication service - handles user registration, login, password reset

import { eq, and } from 'drizzle-orm';
import { db } from '../db';
import {
  users,
  organizations,
  invitations,
  passwordResetTokens,
  User,
} from '../db/schema';
import { hashPassword, verifyPassword } from '../lib/password';
import {
  generateAuthToken,
  generateSecureToken,
  getExpirationDate,
  TokenPayload,
} from '../lib/tokens';
import {
  InvalidCredentialsError,
  DuplicateEmailError,
  NotFoundError,
  InvitationExpiredError,
  InvitationUsedError,
  ResetTokenExpiredError,
  BadRequestError,
} from '../errors';
import { sendPasswordResetEmail, sendInvitationEmail } from '../lib/email';

export interface AuthResult {
  token: string;
  user: {
    id: number;
    email: string;
    name: string | null;
    role: string;
    organization: {
      id: number;
      name: string;
    };
  };
}

/**
 * Register a new user.
 * Two paths:
 * 1. WITH inviteToken: Join existing organization
 * 2. WITHOUT inviteToken: Create new organization
 */
export async function registerUser(
  email: string,
  password: string,
  name: string,
  inviteToken?: string
): Promise<AuthResult> {
  // Check if email already exists
  const existingUser = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });

  if (existingUser) {
    throw new DuplicateEmailError();
  }

  const passwordHash = await hashPassword(password);

  if (inviteToken) {
    // Path 1: Join existing organization via invitation
    const invitation = await db.query.invitations.findFirst({
      where: eq(invitations.token, inviteToken),
      with: {
        organization: true,
      },
    });

    if (!invitation) {
      throw new NotFoundError('Invitation');
    }

    if (invitation.usedAt) {
      throw new InvitationUsedError();
    }

    if (new Date() > invitation.expiresAt) {
      throw new InvitationExpiredError();
    }

    // Verify email matches invitation
    if (invitation.email.toLowerCase() !== email.toLowerCase()) {
      throw new BadRequestError('Email does not match invitation');
    }

    // Create user in the invitation's organization
    const [newUser] = await db
      .insert(users)
      .values({
        organizationId: invitation.organizationId,
        email: email.toLowerCase(),
        passwordHash,
        name,
        role: invitation.role || 'member',
      })
      .returning();

    // Mark invitation as used
    await db
      .update(invitations)
      .set({ usedAt: new Date() })
      .where(eq(invitations.id, invitation.id));

    const token = generateAuthToken({
      userId: newUser.id,
      email: newUser.email,
      organizationId: newUser.organizationId,
      role: newUser.role,
    });

    return {
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        organization: {
          id: invitation.organization.id,
          name: invitation.organization.name,
        },
      },
    };
  } else {
    // Path 2: Create new organization
    const [newOrg] = await db
      .insert(organizations)
      .values({ name: `${name}'s Organization` })
      .returning();

    const [newUser] = await db
      .insert(users)
      .values({
        organizationId: newOrg.id,
        email: email.toLowerCase(),
        passwordHash,
        name,
        role: 'admin', // First user is always admin
      })
      .returning();

    const token = generateAuthToken({
      userId: newUser.id,
      email: newUser.email,
      organizationId: newOrg.id,
      role: newUser.role,
    });

    return {
      token,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        role: newUser.role,
        organization: {
          id: newOrg.id,
          name: newOrg.name,
        },
      },
    };
  }
}

/**
 * Login with email and password.
 */
export async function loginUser(email: string, password: string): Promise<AuthResult> {
  const user = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
    with: {
      organization: true,
    },
  });

  if (!user) {
    throw new InvalidCredentialsError();
  }

  const isValid = await verifyPassword(password, user.passwordHash);
  if (!isValid) {
    throw new InvalidCredentialsError();
  }

  const token = generateAuthToken({
    userId: user.id,
    email: user.email,
    organizationId: user.organizationId,
    role: user.role,
  });

  return {
    token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organization: {
        id: user.organization.id,
        name: user.organization.name,
      },
    },
  };
}

/**
 * Get current user profile.
 */
export async function getCurrentUser(userId: number): Promise<AuthResult['user']> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: {
      organization: true,
    },
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  return {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    organization: {
      id: user.organization.id,
      name: user.organization.name,
    },
  };
}

/**
 * Update user profile.
 */
export async function updateProfile(
  userId: number,
  data: {
    name?: string;
    currentPassword?: string;
    newPassword?: string;
  }
): Promise<AuthResult['user']> {
  const user = await db.query.users.findFirst({
    where: eq(users.id, userId),
    with: {
      organization: true,
    },
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  const updates: Partial<{ name: string; passwordHash: string; updatedAt: Date }> = {
    updatedAt: new Date(),
  };

  if (data.name !== undefined) {
    updates.name = data.name;
  }

  if (data.newPassword) {
    if (!data.currentPassword) {
      throw new BadRequestError('Current password is required to change password');
    }

    const isValid = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!isValid) {
      throw new BadRequestError('Current password is incorrect');
    }

    updates.passwordHash = await hashPassword(data.newPassword);
  }

  await db.update(users).set(updates).where(eq(users.id, userId));

  return {
    id: user.id,
    email: user.email,
    name: data.name !== undefined ? data.name : user.name,
    role: user.role,
    organization: {
      id: user.organization.id,
      name: user.organization.name,
    },
  };
}

/**
 * Request password reset.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await db.query.users.findFirst({
    where: eq(users.email, email.toLowerCase()),
  });

  // Always return success to prevent email enumeration
  if (!user) {
    return;
  }

  // Delete any existing reset tokens for this user
  await db
    .delete(passwordResetTokens)
    .where(eq(passwordResetTokens.userId, user.id));

  // Create new reset token (1 hour expiry)
  const token = generateSecureToken();
  await db.insert(passwordResetTokens).values({
    userId: user.id,
    token,
    expiresAt: getExpirationDate(1), // 1 hour
  });

  // Send email
  await sendPasswordResetEmail(user.email, token);
}

/**
 * Validate password reset token.
 */
export async function validateResetToken(
  token: string
): Promise<{ valid: boolean; email?: string }> {
  const resetToken = await db.query.passwordResetTokens.findFirst({
    where: eq(passwordResetTokens.token, token),
    with: {
      user: true,
    },
  });

  if (!resetToken) {
    return { valid: false };
  }

  if (resetToken.usedAt) {
    return { valid: false };
  }

  if (new Date() > resetToken.expiresAt) {
    return { valid: false };
  }

  return {
    valid: true,
    email: resetToken.user.email,
  };
}

/**
 * Reset password with token.
 */
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const resetToken = await db.query.passwordResetTokens.findFirst({
    where: and(
      eq(passwordResetTokens.token, token),
      eq(passwordResetTokens.usedAt, null as any)
    ),
    with: {
      user: true,
    },
  });

  if (!resetToken) {
    throw new ResetTokenExpiredError();
  }

  if (new Date() > resetToken.expiresAt) {
    throw new ResetTokenExpiredError();
  }

  const passwordHash = await hashPassword(newPassword);

  // Update password
  await db
    .update(users)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(users.id, resetToken.userId));

  // Mark token as used
  await db
    .update(passwordResetTokens)
    .set({ usedAt: new Date() })
    .where(eq(passwordResetTokens.id, resetToken.id));
}
