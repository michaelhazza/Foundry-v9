// server/lib/email.ts
// Email service using Resend
// Implements optional service pattern: works with or without RESEND_API_KEY

import { Resend } from 'resend';
import { config } from '../config';

// Initialize Resend client if API key is available
const resend = config.resendApiKey ? new Resend(config.resendApiKey) : null;

interface EmailOptions {
  to: string;
  subject: string;
  html: string;
}

/**
 * Send an email using Resend.
 * If RESEND_API_KEY is not configured:
 * - In development: logs the email to console
 * - In production: logs a warning and returns success
 */
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  if (!resend) {
    if (config.isDevelopment) {
      console.log('\n📧 Email (DEV MODE - Not sent):');
      console.log(`To: ${options.to}`);
      console.log(`Subject: ${options.subject}`);
      console.log('---');
      console.log(options.html);
      console.log('---\n');
    } else {
      console.warn('Email service not configured (RESEND_API_KEY missing)');
    }
    return true;
  }

  try {
    await resend.emails.send({
      from: 'Foundry <noreply@foundry.app>',
      to: options.to,
      subject: options.subject,
      html: options.html,
    });
    return true;
  } catch (error) {
    console.error('Failed to send email:', error);
    return false;
  }
}

/**
 * Send a password reset email.
 */
export async function sendPasswordResetEmail(
  email: string,
  resetToken: string
): Promise<boolean> {
  const resetUrl = `${config.appUrl}/reset-password?token=${resetToken}`;

  return sendEmail({
    to: email,
    subject: 'Reset Your Password - Foundry',
    html: `
      <h2>Reset Your Password</h2>
      <p>You requested to reset your password. Click the link below to set a new password:</p>
      <p><a href="${resetUrl}">Reset Password</a></p>
      <p>This link will expire in 1 hour.</p>
      <p>If you didn't request this, please ignore this email.</p>
    `,
  });
}

/**
 * Send an invitation email.
 */
export async function sendInvitationEmail(
  email: string,
  inviteToken: string,
  organizationName: string,
  inviterName: string
): Promise<boolean> {
  const inviteUrl = `${config.appUrl}/accept-invite?token=${inviteToken}`;

  return sendEmail({
    to: email,
    subject: `You've been invited to ${organizationName} - Foundry`,
    html: `
      <h2>You've Been Invited!</h2>
      <p>${inviterName} has invited you to join ${organizationName} on Foundry.</p>
      <p><a href="${inviteUrl}">Accept Invitation</a></p>
      <p>This invitation will expire in 7 days.</p>
    `,
  });
}
