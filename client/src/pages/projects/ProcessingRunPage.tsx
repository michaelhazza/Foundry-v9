// client/src/pages/projects/ProcessingRunPage.tsx

import { useEffect } from 'react';
import { Link } from 'wouter';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Download, CheckCircle, XCircle, Clock, Loader2 } from 'lucide-react';

interface ProcessingRunPageProps {
  projectId: string;
  runId: string;
}

export function ProcessingRunPage({ projectId, runId }: ProcessingRunPageProps) {
  const { get } = useApi();
  const queryClient = useQueryClient();

  const { data: run, isLoading } = useQuery({
    queryKey: ['run', runId],
    queryFn: () => get<any>(`/projects/${projectId}/runs/${runId}`),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data?.status === 'processing' || data?.status === 'pending') {
        return 2000;
      }
      return false;
    },
  });

  const { data: outputs } = useQuery({
    queryKey: ['outputs', runId],
    queryFn: () => get<any[]>(`/projects/${projectId}/runs/${runId}/outputs`),
    enabled: run?.status === 'completed',
  });

  useEffect(() => {
    if (run?.status === 'completed') {
      queryClient.invalidateQueries({ queryKey: ['outputs', runId] });
    }
  }, [run?.status, runId, queryClient]);

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-6 w-6 text-success" />;
      case 'failed':
        return <XCircle className="h-6 w-6 text-destructive" />;
      case 'processing':
        return <Loader2 className="h-6 w-6 text-primary animate-spin" />;
      default:
        return <Clock className="h-6 w-6 text-warning" />;
    }
  };

  const getProgress = () => {
    if (!run?.recordsTotal) return 0;
    return Math.round((run.recordsProcessed / run.recordsTotal) * 100);
  };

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
          <div className="flex items-center gap-4">
            <Link href={`/projects/${projectId}/runs`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Processing Run</h1>
              <p className="text-muted-foreground">Run #{runId.slice(0, 8)}</p>
            </div>
          </div>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {getStatusIcon(run?.status)}
                <div>
                  <CardTitle className="capitalize">{run?.status}</CardTitle>
                  <CardDescription>
                    Started {new Date(run?.startedAt).toLocaleString()}
                  </CardDescription>
                </div>
              </div>
              {run?.completedAt && (
                <div className="text-right">
                  <p className="text-sm text-muted-foreground">Completed</p>
                  <p className="text-sm font-medium">
                    {new Date(run.completedAt).toLocaleString()}
                  </p>
                </div>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {(run?.status === 'processing' || run?.status === 'pending') && (
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Progress</span>
                  <span>{getProgress()}%</span>
                </div>
                <div className="h-2 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary transition-all duration-500"
                    style={{ width: `${getProgress()}%` }}
                  />
                </div>
                <p className="text-sm text-muted-foreground">
                  {run?.recordsProcessed || 0} of {run?.recordsTotal || 0} records processed
                </p>
              </div>
            )}

            {run?.status === 'completed' && (
              <div className="grid gap-4 md:grid-cols-3">
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Records Processed</p>
                  <p className="text-2xl font-bold">{run.recordsProcessed || 0}</p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Errors</p>
                  <p className={`text-2xl font-bold ${run.errorsCount > 0 ? 'text-destructive' : ''}`}>
                    {run.errorsCount || 0}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Duration</p>
                  <p className="text-2xl font-bold">
                    {Math.round((new Date(run.completedAt).getTime() - new Date(run.startedAt).getTime()) / 1000)}s
                  </p>
                </div>
              </div>
            )}

            {run?.status === 'failed' && run?.errorMessage && (
              <div className="p-4 bg-destructive/10 rounded-lg">
                <p className="text-sm font-medium text-destructive">Error</p>
                <p className="text-sm text-muted-foreground">{run.errorMessage}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {run?.status === 'completed' && outputs && outputs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Output Files</CardTitle>
              <CardDescription>Download your processed data</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {outputs.map((output: any) => (
                  <div
                    key={output.id}
                    className="flex items-center justify-between p-3 bg-muted rounded-lg"
                  >
                    <div>
                      <p className="font-medium">{output.fileName}</p>
                      <p className="text-sm text-muted-foreground">
                        {(output.fileSize / 1024 / 1024).toFixed(2)} MB • {output.format?.toUpperCase()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Link href={`/projects/${projectId}/runs/${runId}/outputs/${output.id}/preview`}>
                        <Button variant="outline" size="sm">
                          Preview
                        </Button>
                      </Link>
                      <a
                        href={`/api/projects/${projectId}/runs/${runId}/outputs/${output.id}/download`}
                        download
                      >
                        <Button size="sm">
                          <Download className="h-4 w-4 mr-2" />
                          Download
                        </Button>
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {run?.logs && run.logs.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Processing Logs</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="bg-muted rounded-lg p-4 max-h-64 overflow-y-auto font-mono text-xs">
                {run.logs.map((log: any, i: number) => (
                  <div key={i} className="py-1">
                    <span className="text-muted-foreground">
                      {new Date(log.timestamp).toLocaleTimeString()}
                    </span>{' '}
                    <span className={log.level === 'error' ? 'text-destructive' : ''}>
                      [{log.level}]
                    </span>{' '}
                    {log.message}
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
