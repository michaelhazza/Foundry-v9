// client/src/pages/projects/ProcessingConfigPage.tsx

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Save, Play, Settings } from 'lucide-react';

interface ProcessingConfigPageProps {
  projectId: string;
}

export function ProcessingConfigPage({ projectId }: ProcessingConfigPageProps) {
  const { get, put, post } = useApi();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  const [config, setConfig] = useState({
    batchSize: 1000,
    outputFormat: 'csv',
    includeHeaders: true,
    preserveOrder: true,
  });

  const { data: existingConfig, isLoading } = useQuery({
    queryKey: ['processing-config', projectId],
    queryFn: () => get<any>(`/projects/${projectId}/processing/config`),
  });

  const { data: sources } = useQuery({
    queryKey: ['sources', projectId],
    queryFn: () => get<any[]>(`/projects/${projectId}/sources`),
  });

  useEffect(() => {
    if (existingConfig) {
      setConfig({
        batchSize: existingConfig.batchSize || 1000,
        outputFormat: existingConfig.outputFormat || 'csv',
        includeHeaders: existingConfig.includeHeaders ?? true,
        preserveOrder: existingConfig.preserveOrder ?? true,
      });
    }
  }, [existingConfig]);

  const saveMutation = useMutation({
    mutationFn: (data: typeof config) =>
      put(`/projects/${projectId}/processing/config`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['processing-config', projectId] });
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to save configuration');
    },
  });

  const runMutation = useMutation({
    mutationFn: () => post<any>(`/projects/${projectId}/runs`, {}),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['runs', projectId] });
      setLocation(`/projects/${projectId}/runs/${data.id}`);
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to start processing');
    },
  });

  const readySources = sources?.filter((s: any) => s.status === 'ready') || [];
  const canRun = readySources.length > 0;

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
              <h1 className="text-2xl font-bold">Processing Configuration</h1>
              <p className="text-muted-foreground">Configure data processing settings</p>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings className="h-5 w-5" />
              Processing Settings
            </CardTitle>
            <CardDescription>
              Configure how your data will be processed
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Batch Size</label>
              <Input
                type="number"
                value={config.batchSize}
                onChange={(e) => setConfig({ ...config, batchSize: parseInt(e.target.value) || 1000 })}
                min={100}
                max={10000}
              />
              <p className="text-xs text-muted-foreground">
                Number of records to process at a time (100-10000)
              </p>
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">Output Format</label>
              <div className="flex gap-2">
                {['csv', 'json', 'xlsx'].map((format) => (
                  <Button
                    key={format}
                    variant={config.outputFormat === format ? 'default' : 'outline'}
                    onClick={() => setConfig({ ...config, outputFormat: format })}
                  >
                    {format.toUpperCase()}
                  </Button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.includeHeaders}
                  onChange={(e) => setConfig({ ...config, includeHeaders: e.target.checked })}
                  className="rounded border-input"
                />
                <span className="text-sm font-medium">Include headers in output</span>
              </label>
            </div>

            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.preserveOrder}
                  onChange={(e) => setConfig({ ...config, preserveOrder: e.target.checked })}
                  className="rounded border-input"
                />
                <span className="text-sm font-medium">Preserve record order</span>
              </label>
            </div>

            <Button
              onClick={() => saveMutation.mutate(config)}
              disabled={saveMutation.isPending}
            >
              <Save className="h-4 w-4 mr-2" />
              {saveMutation.isPending ? 'Saving...' : 'Save Configuration'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ready to Process</CardTitle>
            <CardDescription>
              {readySources.length} of {sources?.length || 0} sources ready
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {readySources.length > 0 ? (
              <div className="space-y-2">
                {readySources.map((source: any) => (
                  <div key={source.id} className="flex items-center justify-between p-2 bg-muted rounded">
                    <span className="font-medium">{source.name}</span>
                    <span className="text-sm text-muted-foreground">{source.rowCount} rows</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">
                No sources are ready for processing. Upload and configure your data sources first.
              </p>
            )}

            <Button
              className="w-full"
              onClick={() => runMutation.mutate()}
              disabled={!canRun || runMutation.isPending}
            >
              <Play className="h-4 w-4 mr-2" />
              {runMutation.isPending ? 'Starting...' : 'Start Processing'}
            </Button>
          </CardContent>
        </Card>

        <div className="flex justify-center">
          <Link href={`/projects/${projectId}/runs`}>
            <Button variant="link">View Processing History</Button>
          </Link>
        </div>
      </div>
    </DashboardLayout>
  );
}
