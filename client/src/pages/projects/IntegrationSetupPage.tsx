// client/src/pages/projects/IntegrationSetupPage.tsx

import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Database, Mail, ExternalLink } from 'lucide-react';

interface IntegrationSetupPageProps {
  projectId: string;
}

const INTEGRATION_TYPES = [
  {
    type: 'teamwork',
    name: 'Teamwork',
    description: 'Import data from Teamwork CRM',
    icon: Database,
  },
  {
    type: 'email',
    name: 'Email (SMTP)',
    description: 'Send outputs via email',
    icon: Mail,
  },
  {
    type: 'webhook',
    name: 'Webhook',
    description: 'Send data to external endpoints',
    icon: ExternalLink,
  },
];

export function IntegrationSetupPage({ projectId }: IntegrationSetupPageProps) {
  const { post } = useApi();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [config, setConfig] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const createMutation = useMutation({
    mutationFn: (data: { type: string; name: string; config: Record<string, string> }) =>
      post<any>(`/projects/${projectId}/integrations`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['integrations', projectId] });
      setLocation(`/projects/${projectId}/integrations/${data.id}`);
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to create integration');
    },
  });

  const handleCreate = () => {
    if (!selectedType) return;
    const integrationType = INTEGRATION_TYPES.find((t) => t.type === selectedType);
    createMutation.mutate({
      type: selectedType,
      name: integrationType?.name || selectedType,
      config,
    });
  };

  const renderConfigFields = () => {
    switch (selectedType) {
      case 'teamwork':
        return (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Teamwork Domain</label>
              <Input
                placeholder="yourcompany.teamwork.com"
                value={config.domain || ''}
                onChange={(e) => setConfig({ ...config, domain: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">API Key</label>
              <Input
                type="password"
                placeholder="Your Teamwork API key"
                value={config.apiKey || ''}
                onChange={(e) => setConfig({ ...config, apiKey: e.target.value })}
              />
            </div>
          </>
        );
      case 'email':
        return (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">SMTP Host</label>
              <Input
                placeholder="smtp.example.com"
                value={config.smtpHost || ''}
                onChange={(e) => setConfig({ ...config, smtpHost: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">SMTP Port</label>
              <Input
                type="number"
                placeholder="587"
                value={config.smtpPort || ''}
                onChange={(e) => setConfig({ ...config, smtpPort: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Username</label>
              <Input
                placeholder="SMTP username"
                value={config.smtpUser || ''}
                onChange={(e) => setConfig({ ...config, smtpUser: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Password</label>
              <Input
                type="password"
                placeholder="SMTP password"
                value={config.smtpPass || ''}
                onChange={(e) => setConfig({ ...config, smtpPass: e.target.value })}
              />
            </div>
          </>
        );
      case 'webhook':
        return (
          <>
            <div className="space-y-2">
              <label className="text-sm font-medium">Webhook URL</label>
              <Input
                placeholder="https://api.example.com/webhook"
                value={config.webhookUrl || ''}
                onChange={(e) => setConfig({ ...config, webhookUrl: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Secret (optional)</label>
              <Input
                type="password"
                placeholder="Webhook signing secret"
                value={config.webhookSecret || ''}
                onChange={(e) => setConfig({ ...config, webhookSecret: e.target.value })}
              />
            </div>
          </>
        );
      default:
        return null;
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl">
        <div className="flex items-center gap-4">
          <Link href={`/projects/${projectId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Add Integration</h1>
            <p className="text-muted-foreground">Connect external services</p>
          </div>
        </div>

        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
            {error}
          </div>
        )}

        {!selectedType ? (
          <div className="grid gap-4 md:grid-cols-2">
            {INTEGRATION_TYPES.map((integration) => (
              <Card
                key={integration.type}
                className="cursor-pointer hover:border-primary transition-colors"
                onClick={() => setSelectedType(integration.type)}
              >
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <integration.icon className="h-8 w-8 text-primary" />
                    <div>
                      <CardTitle className="text-lg">{integration.name}</CardTitle>
                      <CardDescription>{integration.description}</CardDescription>
                    </div>
                  </div>
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>
                Configure {INTEGRATION_TYPES.find((t) => t.type === selectedType)?.name}
              </CardTitle>
              <CardDescription>Enter your connection details</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {renderConfigFields()}
              <div className="flex gap-2 pt-4">
                <Button variant="outline" onClick={() => setSelectedType(null)}>
                  Back
                </Button>
                <Button onClick={handleCreate} disabled={createMutation.isPending}>
                  {createMutation.isPending ? 'Creating...' : 'Create Integration'}
                </Button>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
}
