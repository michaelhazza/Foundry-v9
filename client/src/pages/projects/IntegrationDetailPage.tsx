// client/src/pages/projects/IntegrationDetailPage.tsx

import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Trash2, RefreshCw, CheckCircle, XCircle } from 'lucide-react';

interface IntegrationDetailPageProps {
  projectId: string;
  integrationId: string;
}

export function IntegrationDetailPage({ projectId, integrationId }: IntegrationDetailPageProps) {
  const { get, patch, del, post } = useApi();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const { data: integration, isLoading } = useQuery({
    queryKey: ['integration', integrationId],
    queryFn: () => get<any>(`/projects/${projectId}/integrations/${integrationId}`),
  });

  const updateMutation = useMutation({
    mutationFn: (data: { name?: string; config?: Record<string, string> }) =>
      patch(`/projects/${projectId}/integrations/${integrationId}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integration', integrationId] });
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to update integration');
    },
  });

  const testMutation = useMutation({
    mutationFn: () =>
      post(`/projects/${projectId}/integrations/${integrationId}/test`, {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integration', integrationId] });
    },
    onError: (err: any) => {
      setError(err.message || 'Connection test failed');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => del(`/projects/${projectId}/integrations/${integrationId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['integrations', projectId] });
      setLocation(`/projects/${projectId}`);
    },
  });

  const [name, setName] = useState('');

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
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href={`/projects/${projectId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{integration?.name}</h1>
              <p className="text-muted-foreground capitalize">{integration?.type} Integration</p>
            </div>
          </div>
          <Button
            variant="destructive"
            onClick={() => deleteMutation.mutate()}
            disabled={deleteMutation.isPending}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete
          </Button>
        </div>

        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Connection Status</CardTitle>
            <CardDescription>Test and verify your integration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
              <div className="flex items-center gap-3">
                {integration?.status === 'active' ? (
                  <CheckCircle className="h-5 w-5 text-success" />
                ) : (
                  <XCircle className="h-5 w-5 text-destructive" />
                )}
                <div>
                  <p className="font-medium">
                    {integration?.status === 'active' ? 'Connected' : 'Not Connected'}
                  </p>
                  {integration?.lastTestedAt && (
                    <p className="text-sm text-muted-foreground">
                      Last tested: {new Date(integration.lastTestedAt).toLocaleString()}
                    </p>
                  )}
                </div>
              </div>
              <Button
                variant="outline"
                onClick={() => testMutation.mutate()}
                disabled={testMutation.isPending}
              >
                <RefreshCw className={`h-4 w-4 mr-2 ${testMutation.isPending ? 'animate-spin' : ''}`} />
                Test Connection
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Settings</CardTitle>
            <CardDescription>Update integration configuration</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Integration Name</label>
              <Input
                defaultValue={integration?.name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Integration name"
              />
            </div>
            <Button
              onClick={() => updateMutation.mutate({ name: name || undefined })}
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </CardContent>
        </Card>

        {integration?.type === 'teamwork' && (
          <Card>
            <CardHeader>
              <CardTitle>Teamwork Settings</CardTitle>
              <CardDescription>Configure Teamwork connection</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <label className="text-sm font-medium">Domain</label>
                <p className="text-sm text-muted-foreground">
                  {integration?.config?.domain || 'Not configured'}
                </p>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
