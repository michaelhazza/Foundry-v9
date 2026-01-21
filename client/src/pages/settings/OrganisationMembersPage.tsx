// client/src/pages/settings/OrganisationMembersPage.tsx

import { useState } from 'react';
import { Link } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { useAuth } from '@/hooks/use-auth';
import { Users, UserPlus, Trash2, Shield, User } from 'lucide-react';

export function OrganisationMembersPage() {
  const { get, post, patch, del } = useApi();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [showInviteForm, setShowInviteForm] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');

  const { data: members, isLoading } = useQuery({
    queryKey: ['organisation-members'],
    queryFn: () => get<any[]>('/organisation/members'),
  });

  const { data: invitations } = useQuery({
    queryKey: ['organisation-invitations'],
    queryFn: () => get<any[]>('/organisation/invitations'),
  });

  const inviteMutation = useMutation({
    mutationFn: (data: { email: string; role: string }) =>
      post('/organisation/invitations', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation-invitations'] });
      setShowInviteForm(false);
      setInviteEmail('');
      setInviteRole('member');
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to send invitation');
    },
  });

  const updateRoleMutation = useMutation({
    mutationFn: ({ memberId, role }: { memberId: string; role: string }) =>
      patch(`/organisation/members/${memberId}`, { role }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation-members'] });
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to update role');
    },
  });

  const removeMemberMutation = useMutation({
    mutationFn: (memberId: string) => del(`/organisation/members/${memberId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation-members'] });
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to remove member');
    },
  });

  const cancelInviteMutation = useMutation({
    mutationFn: (invitationId: string) =>
      del(`/organisation/invitations/${invitationId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organisation-invitations'] });
    },
  });

  const handleInvite = () => {
    setError(null);
    if (!inviteEmail.trim()) {
      setError('Email is required');
      return;
    }
    inviteMutation.mutate({ email: inviteEmail.trim(), role: inviteRole });
  };

  const isAdmin = user?.role === 'admin';

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4" />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Organisation Members</h1>
            <p className="text-muted-foreground">Manage team members and access</p>
          </div>
          {isAdmin && (
            <Button onClick={() => setShowInviteForm(true)}>
              <UserPlus className="h-4 w-4 mr-2" />
              Invite Member
            </Button>
          )}
        </div>

        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
            {error}
          </div>
        )}

        {showInviteForm && (
          <Card>
            <CardHeader>
              <CardTitle>Invite New Member</CardTitle>
              <CardDescription>Send an invitation to join your organisation</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium">Email Address</label>
                <Input
                  type="email"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@example.com"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium">Role</label>
                <div className="flex gap-2">
                  <Button
                    variant={inviteRole === 'member' ? 'default' : 'outline'}
                    onClick={() => setInviteRole('member')}
                  >
                    <User className="h-4 w-4 mr-2" />
                    Member
                  </Button>
                  <Button
                    variant={inviteRole === 'admin' ? 'default' : 'outline'}
                    onClick={() => setInviteRole('admin')}
                  >
                    <Shield className="h-4 w-4 mr-2" />
                    Admin
                  </Button>
                </div>
              </div>

              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setShowInviteForm(false)}>
                  Cancel
                </Button>
                <Button onClick={handleInvite} disabled={inviteMutation.isPending}>
                  {inviteMutation.isPending ? 'Sending...' : 'Send Invitation'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5" />
              Members ({members?.length || 0})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {members?.map((member: any) => (
                <div
                  key={member.id}
                  className="flex items-center justify-between p-3 bg-muted rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{member.name || member.email}</p>
                      <p className="text-sm text-muted-foreground">{member.email}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isAdmin && member.id !== user?.id ? (
                      <>
                        <select
                          className="text-sm border rounded px-2 py-1"
                          value={member.role}
                          onChange={(e) =>
                            updateRoleMutation.mutate({
                              memberId: member.id,
                              role: e.target.value,
                            })
                          }
                        >
                          <option value="member">Member</option>
                          <option value="admin">Admin</option>
                        </select>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => removeMemberMutation.mutate(member.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </>
                    ) : (
                      <span className="text-sm capitalize px-2 py-1 bg-background rounded">
                        {member.role}
                        {member.id === user?.id && ' (You)'}
                      </span>
                    )}
                  </div>
                </div>
              ))}

              {(!members || members.length === 0) && (
                <p className="text-muted-foreground text-center py-4">No members found</p>
              )}
            </div>
          </CardContent>
        </Card>

        {invitations && invitations.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Pending Invitations ({invitations.length})</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {invitations.map((invite: any) => (
                  <div
                    key={invite.id}
                    className="flex items-center justify-between p-3 bg-muted rounded-lg"
                  >
                    <div>
                      <p className="font-medium">{invite.email}</p>
                      <p className="text-sm text-muted-foreground">
                        Invited {new Date(invite.createdAt).toLocaleDateString()} • {invite.role}
                      </p>
                    </div>
                    {isAdmin && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => cancelInviteMutation.mutate(invite.id)}
                      >
                        Cancel
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
