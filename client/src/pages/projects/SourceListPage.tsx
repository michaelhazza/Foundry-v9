// client/src/pages/projects/SourceListPage.tsx

import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Plus, File, CheckCircle, AlertCircle, Clock } from 'lucide-react';

interface SourceListPageProps {
  projectId: string;
}

export function SourceListPage({ projectId }: SourceListPageProps) {
  const { get } = useApi();

  const { data: sources, isLoading } = useQuery({
    queryKey: ['sources', projectId],
    queryFn: () => get<any[]>(`/projects/${projectId}/sources`),
  });

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ready':
        return <CheckCircle className="h-4 w-4 text-success" />;
      case 'error':
        return <AlertCircle className="h-4 w-4 text-destructive" />;
      default:
        return <Clock className="h-4 w-4 text-warning" />;
    }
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
              <h1 className="text-2xl font-bold">Data Sources</h1>
              <p className="text-muted-foreground">Manage your data sources</p>
            </div>
          </div>
          <Link href={`/projects/${projectId}/sources/upload`}>
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Add Source
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[1, 2].map((i) => (
              <Card key={i} className="animate-pulse">
                <CardHeader>
                  <div className="h-5 bg-muted rounded w-1/2" />
                </CardHeader>
              </Card>
            ))}
          </div>
        ) : !sources || sources.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12">
              <File className="h-12 w-12 text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">No sources yet</h3>
              <p className="text-muted-foreground text-center mb-4">
                Upload a file to get started
              </p>
              <Link href={`/projects/${projectId}/sources/upload`}>
                <Button>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Source
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {sources.map((source: any) => (
              <Link key={source.id} href={`/projects/${projectId}/sources/${source.id}`}>
                <Card className="cursor-pointer hover:border-primary transition-colors">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <CardTitle className="text-lg">{source.name}</CardTitle>
                      {getStatusIcon(source.status)}
                    </div>
                    <CardDescription>
                      {source.fileType?.toUpperCase()} • {source.rowCount || 0} rows
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
