// server/services/organisation.service.ts
// Organisation service - handles member and invitation management

import { eq, and, count, like, or, isNull } from 'drizzle-orm';
import { db } from '../db';
import { users, invitations, User, Invitation } from '../db/schema';
import {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  UnprocessableEntityError,
} from '../errors';
import { generateSecureToken, getExpirationDate } from '../lib/tokens';
import { sendInvitationEmail } from '../lib/email';
import { PaginationMeta, buildPaginationMeta } from '../lib/validation';

export interface MemberResponse {
  id: number;
  email: string;
  name: string | null;
  role: string;
  createdAt: Date;
}

export interface InvitationResponse {
  id: number;
  email: string;
  role: string;
  status: 'pending' | 'expired' | 'used';
  expiresAt: Date;
  createdAt: Date;
  inviter: {
    id: number;
    name: string | null;
    email: string;
  };
}

/**
 * List members in an organisation.
 */
export async function listMembers(
  organizationId: number,
  options: {
    search?: string;
    page: number;
    limit: number;
    offset: number;
  }
): Promise<{ members: MemberResponse[]; pagination: PaginationMeta }> {
  const whereConditions = [eq(users.organizationId, organizationId)];

  if (options.search) {
    whereConditions.push(
      or(
        like(users.email, `%${options.search}%`),
        like(users.name, `%${options.search}%`)
      )!
    );
  }

  const [totalResult] = await db
    .select({ count: count() })
    .from(users)
    .where(and(...whereConditions));

  const total = totalResult.count;

  const memberList = await db.query.users.findMany({
    where: and(...whereConditions),
    limit: options.limit,
    offset: options.offset,
    orderBy: (users, { desc }) => [desc(users.createdAt)],
  });

  const members: MemberResponse[] = memberList.map((m) => ({
    id: m.id,
    email: m.email,
    name: m.name,
    role: m.role,
    createdAt: m.createdAt,
  }));

  return {
    members,
    pagination: buildPaginationMeta(options.page, options.limit, total),
  };
}

/**
 * Update a member's role.
 */
export async function updateMemberRole(
  organizationId: number,
  userId: number,
  newRole: string,
  requestingUserId: number
): Promise<MemberResponse> {
  const member = await db.query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.organizationId, organizationId)),
  });

  if (!member) {
    throw new NotFoundError('Member');
  }

  // Prevent self-demotion if only admin
  if (userId === requestingUserId && newRole === 'member') {
    const [adminCount] = await db
      .select({ count: count() })
      .from(users)
      .where(
        and(eq(users.organizationId, organizationId), eq(users.role, 'admin'))
      );

    if (adminCount.count <= 1) {
      throw new UnprocessableEntityError(
        'Cannot demote yourself when you are the only admin'
      );
    }
  }

  await db
    .update(users)
    .set({ role: newRole, updatedAt: new Date() })
    .where(eq(users.id, userId));

  return {
    id: member.id,
    email: member.email,
    name: member.name,
    role: newRole,
    createdAt: member.createdAt,
  };
}

/**
 * Remove a member from the organisation.
 */
export async function removeMember(
  organizationId: number,
  userId: number,
  requestingUserId: number
): Promise<void> {
  const member = await db.query.users.findFirst({
    where: and(eq(users.id, userId), eq(users.organizationId, organizationId)),
  });

  if (!member) {
    throw new NotFoundError('Member');
  }

  // Prevent self-removal if only admin
  if (userId === requestingUserId) {
    const [adminCount] = await db
      .select({ count: count() })
      .from(users)
      .where(
        and(eq(users.organizationId, organizationId), eq(users.role, 'admin'))
      );

    if (adminCount.count <= 1) {
      throw new UnprocessableEntityError(
        'Cannot remove yourself when you are the only admin'
      );
    }
  }

  await db.delete(users).where(eq(users.id, userId));
}

/**
 * List invitations for an organisation.
 */
export async function listInvitations(
  organizationId: number,
  options: {
    status?: 'pending' | 'expired' | 'used';
    page: number;
    limit: number;
    offset: number;
  }
): Promise<{ invitations: InvitationResponse[]; pagination: PaginationMeta }> {
  const now = new Date();

  // Build where conditions
  const baseCondition = eq(invitations.organizationId, organizationId);

  const [totalResult] = await db
    .select({ count: count() })
    .from(invitations)
    .where(baseCondition);

  const total = totalResult.count;

  const invitationList = await db.query.invitations.findMany({
    where: baseCondition,
    with: {
      inviter: true,
    },
    limit: options.limit,
    offset: options.offset,
    orderBy: (invitations, { desc }) => [desc(invitations.createdAt)],
  });

  const invitationResponses: InvitationResponse[] = invitationList
    .map((inv) => {
      let status: 'pending' | 'expired' | 'used';
      if (inv.usedAt) {
        status = 'used';
      } else if (now > inv.expiresAt) {
        status = 'expired';
      } else {
        status = 'pending';
      }

      return {
        id: inv.id,
        email: inv.email,
        role: inv.role,
        status,
        expiresAt: inv.expiresAt,
        createdAt: inv.createdAt,
        inviter: {
          id: inv.inviter.id,
          name: inv.inviter.name,
          email: inv.inviter.email,
        },
      };
    })
    .filter((inv) => {
      if (options.status) {
        return inv.status === options.status;
      }
      return true;
    });

  return {
    invitations: invitationResponses,
    pagination: buildPaginationMeta(options.page, options.limit, total),
  };
}

/**
 * Create a new invitation.
 */
export async function createInvitation(
  organizationId: number,
  inviterId: number,
  email: string,
  role: string = 'member'
): Promise<InvitationResponse> {
  // Check if email already exists in org
  const existingUser = await db.query.users.findFirst({
    where: and(
      eq(users.email, email.toLowerCase()),
      eq(users.organizationId, organizationId)
    ),
  });

  if (existingUser) {
    throw new ConflictError('Email already exists in this organization');
  }

  // Check for pending invitation
  const existingInvitation = await db.query.invitations.findFirst({
    where: and(
      eq(invitations.email, email.toLowerCase()),
      eq(invitations.organizationId, organizationId),
      isNull(invitations.usedAt)
    ),
  });

  if (existingInvitation && new Date() < existingInvitation.expiresAt) {
    throw new ConflictError('An active invitation already exists for this email');
  }

  const inviter = await db.query.users.findFirst({
    where: eq(users.id, inviterId),
  });

  if (!inviter) {
    throw new NotFoundError('Inviter');
  }

  // Get organization name for email
  const org = await db.query.organizations.findFirst({
    where: (orgs, { eq }) => eq(orgs.id, organizationId),
  });

  const token = generateSecureToken();
  const expiresAt = getExpirationDate(24 * 7); // 7 days

  const [newInvitation] = await db
    .insert(invitations)
    .values({
      organizationId,
      inviterId,
      email: email.toLowerCase(),
      role,
      token,
      expiresAt,
    })
    .returning();

  // Send invitation email
  await sendInvitationEmail(
    email,
    token,
    org?.name || 'Organization',
    inviter.name || inviter.email
  );

  return {
    id: newInvitation.id,
    email: newInvitation.email,
    role: newInvitation.role,
    status: 'pending',
    expiresAt: newInvitation.expiresAt,
    createdAt: newInvitation.createdAt,
    inviter: {
      id: inviter.id,
      name: inviter.name,
      email: inviter.email,
    },
  };
}

/**
 * Resend an invitation.
 */
export async function resendInvitation(
  organizationId: number,
  invitationId: number,
  requestingUserId: number
): Promise<InvitationResponse> {
  const invitation = await db.query.invitations.findFirst({
    where: and(
      eq(invitations.id, invitationId),
      eq(invitations.organizationId, organizationId)
    ),
    with: {
      inviter: true,
    },
  });

  if (!invitation) {
    throw new NotFoundError('Invitation');
  }

  if (invitation.usedAt) {
    throw new UnprocessableEntityError('Invitation has already been used');
  }

  // Get organization name
  const org = await db.query.organizations.findFirst({
    where: (orgs, { eq }) => eq(orgs.id, organizationId),
  });

  const requestingUser = await db.query.users.findFirst({
    where: eq(users.id, requestingUserId),
  });

  // Generate new token and extend expiry
  const newToken = generateSecureToken();
  const newExpiresAt = getExpirationDate(24 * 7); // 7 days

  await db
    .update(invitations)
    .set({ token: newToken, expiresAt: newExpiresAt, updatedAt: new Date() })
    .where(eq(invitations.id, invitationId));

  // Send email
  await sendInvitationEmail(
    invitation.email,
    newToken,
    org?.name || 'Organization',
    requestingUser?.name || requestingUser?.email || 'An admin'
  );

  return {
    id: invitation.id,
    email: invitation.email,
    role: invitation.role,
    status: 'pending',
    expiresAt: newExpiresAt,
    createdAt: invitation.createdAt,
    inviter: {
      id: invitation.inviter.id,
      name: invitation.inviter.name,
      email: invitation.inviter.email,
    },
  };
}

/**
 * Cancel/delete an invitation.
 */
export async function deleteInvitation(
  organizationId: number,
  invitationId: number
): Promise<void> {
  const invitation = await db.query.invitations.findFirst({
    where: and(
      eq(invitations.id, invitationId),
      eq(invitations.organizationId, organizationId)
    ),
  });

  if (!invitation) {
    throw new NotFoundError('Invitation');
  }

  await db.delete(invitations).where(eq(invitations.id, invitationId));
}
