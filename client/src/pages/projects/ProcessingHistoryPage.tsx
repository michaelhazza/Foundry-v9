// client/src/pages/projects/ProcessingHistoryPage.tsx

import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Play, CheckCircle, XCircle, Clock, Loader2 } from 'lucide-react';

interface ProcessingHistoryPageProps {
  projectId: string;
}

export function ProcessingHistoryPage({ projectId }: ProcessingHistoryPageProps) {
  const { get } = useApi();

  const { data: runs, isLoading } = useQuery({
    queryKey: ['runs', projectId],
    queryFn: () => get<any[]>(`/projects/${projectId}/runs`),
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'completed':
        return <CheckCircle className="h-5 w-5 text-success" />;
      case 'failed':
        return <XCircle className="h-5 w-5 text-destructive" />;
      case 'processing':
        return <Loader2 className="h-5 w-5 text-primary animate-spin" />;
      default:
        return <Clock className="h-5 w-5 text-warning" />;
    }
  };

  const formatDuration = (start: string, end?: string) => {
    if (!end) return 'In progress...';
    const duration = new Date(end).getTime() - new Date(start).getTime();
    const seconds = Math.floor(duration / 1000);
    const minutes = Math.floor(seconds / 60);
    if (minutes > 0) {
      return `${minutes}m ${seconds % 60}s`;
    }
    return `${seconds}s`;
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href={`/projects/${projectId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Processing History</h1>
              <p className="text-muted-foreground">View past processing runs</p>
            </div>
          </div>
          <Link href={`/projects/${projectId}/processing`}>
            <Button>
              <Play className="h-4 w-4 mr-2" />
              New Run
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-5 bg-muted rounded w-1/3" />
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : !runs || runs.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <Clock className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No runs yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Start a processing run to see history
              </p>
              <Link href={`/projects/${projectId}/processing`}>
                <Button>
                  <Play className="h-4 w-4 mr-2" />
                  Start Processing
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {runs.map((run: any) => (
              <Link key={run.id} href={`/projects/${projectId}/runs/${run.id}`}>
                <Card className="cursor-pointer hover:border-primary transition-colors">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        {getStatusIcon(run.status)}
                        <div>
                          <CardTitle className="text-lg">
                            Run #{run.id.slice(0, 8)}
                          </CardTitle>
                          <CardDescription>
                            {new Date(run.startedAt).toLocaleString()}
                          </CardDescription>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm font-medium capitalize">{run.status}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatDuration(run.startedAt, run.completedAt)}
                        </p>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="flex gap-6 text-sm">
                      <div>
                        <span className="text-muted-foreground">Records:</span>{' '}
                        <span className="font-medium">{run.recordsProcessed || 0}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Errors:</span>{' '}
                        <span className={`font-medium ${run.errorsCount > 0 ? 'text-destructive' : ''}`}>
                          {run.errorsCount || 0}
                        </span>
                      </div>
                      {run.outputSize && (
                        <div>
                          <span className="text-muted-foreground">Output:</span>{' '}
                          <span className="font-medium">
                            {(run.outputSize / 1024 / 1024).toFixed(2)} MB
                          </span>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
