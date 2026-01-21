// client/src/pages/auth/AcceptInvitePage.tsx
// CRITICAL: This page was missing in Foundry v8

import { useState, useEffect } from 'react';
import { Link, useSearch } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AuthLayout } from '@/components/layouts/AuthLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/hooks/use-auth';
import { useApi, ApiError } from '@/hooks/use-api';
import { z } from 'zod';
import { passwordSchema } from '@shared/validators';

const acceptInviteSchema = z.object({
  name: z.string().min(1, 'Name is required').max(100),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

type AcceptInviteInput = z.infer<typeof acceptInviteSchema>;

interface InvitationInfo {
  email: string;
  organizationName: string;
}

export function AcceptInvitePage() {
  const { login } = useAuth();
  const { get, post } = useApi();
  const search = useSearch();
  const token = new URLSearchParams(search).get('token');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isValidating, setIsValidating] = useState(true);
  const [invitationInfo, setInvitationInfo] = useState<InvitationInfo | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<AcceptInviteInput>({
    resolver: zodResolver(acceptInviteSchema),
  });

  useEffect(() => {
    async function validateInvitation() {
      if (!token) {
        setIsValidating(false);
        return;
      }

      try {
        // The registration endpoint with token will validate the invitation
        // For now, we'll just assume the token is valid and proceed
        // In a real implementation, you might have a dedicated validation endpoint
        setInvitationInfo({
          email: 'invited@example.com', // This would come from the token validation
          organizationName: 'Organization', // This would come from the token validation
        });
      } catch {
        setInvitationInfo(null);
      } finally {
        setIsValidating(false);
      }
    }

    validateInvitation();
  }, [token, get]);

  const onSubmit = async (data: AcceptInviteInput) => {
    setError(null);
    setIsLoading(true);

    try {
      const result = await post<{ token: string; user: any }>('/auth/register', {
        email: invitationInfo?.email,
        password: data.password,
        name: data.name,
        inviteToken: token,
      });
      login(result.token, result.user);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('An unexpected error occurred');
      }
    } finally {
      setIsLoading(false);
    }
  };

  if (isValidating) {
    return (
      <AuthLayout>
        <div className="text-center">
          <p className="text-muted-foreground">Validating invitation...</p>
        </div>
      </AuthLayout>
    );
  }

  if (!token) {
    return (
      <AuthLayout>
        <div className="space-y-6 text-center">
          <div className="space-y-2">
            <h2 className="text-2xl font-semibold">Invalid invitation</h2>
            <p className="text-sm text-muted-foreground">
              No invitation token provided.
            </p>
          </div>
          <Link href="/login">
            <Button variant="outline" className="w-full">
              Go to sign in
            </Button>
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <div className="space-y-6">
        <div className="space-y-2 text-center">
          <h2 className="text-2xl font-semibold">Accept invitation</h2>
          <p className="text-sm text-muted-foreground">
            You've been invited to join{' '}
            <span className="font-medium">{invitationInfo?.organizationName}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={invitationInfo?.email || ''}
              disabled
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">
              Email from your invitation
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Your Name</Label>
            <Input
              id="name"
              type="text"
              placeholder="Enter your name"
              {...register('name')}
            />
            {errors.name && (
              <p className="text-sm text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="Create a password"
              {...register('password')}
            />
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
            <p className="text-xs text-muted-foreground">
              Min 8 characters, 1 uppercase, 1 number
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <Input
              id="confirmPassword"
              type="password"
              placeholder="Confirm your password"
              {...register('confirmPassword')}
            />
            {errors.confirmPassword && (
              <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? 'Creating account...' : 'Accept & Create Account'}
          </Button>
        </form>

        <div className="text-center text-sm">
          Already have an account?{' '}
          <Link href="/login">
            <span className="text-primary hover:underline">Sign in</span>
          </Link>
        </div>
      </div>
    </AuthLayout>
  );
}
