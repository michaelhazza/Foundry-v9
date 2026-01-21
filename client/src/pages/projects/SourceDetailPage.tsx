// client/src/pages/projects/SourceDetailPage.tsx

import { Link } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Trash2, FileJson, Map } from 'lucide-react';

interface SourceDetailPageProps {
  projectId: string;
  sourceId: string;
}

export function SourceDetailPage({ projectId, sourceId }: SourceDetailPageProps) {
  const { get, del } = useApi();
  const queryClient = useQueryClient();

  const { data: source, isLoading } = useQuery({
    queryKey: ['source', sourceId],
    queryFn: () => get<any>(`/projects/${projectId}/sources/${sourceId}`),
  });

  const { data: preview } = useQuery({
    queryKey: ['source-preview', sourceId],
    queryFn: () => get<any>(`/projects/${projectId}/sources/${sourceId}/preview`),
    enabled: !!source && source.status === 'ready',
  });

  const deleteMutation = useMutation({
    mutationFn: () => del(`/projects/${projectId}/sources/${sourceId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['sources', projectId] });
    },
  });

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
            <Link href={`/projects/${projectId}/sources`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{source?.name}</h1>
              <p className="text-muted-foreground">
                {source?.fileType?.toUpperCase()} • {source?.rowCount || 0} rows
              </p>
            </div>
          </div>
          <div className="flex gap-2">
            <Link href={`/projects/${projectId}/sources/${sourceId}/mapping`}>
              <Button variant="outline">
                <Map className="h-4 w-4 mr-2" />
                Configure Mapping
              </Button>
            </Link>
            <Button
              variant="destructive"
              onClick={() => deleteMutation.mutate()}
              disabled={deleteMutation.isPending}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete
            </Button>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Detected Schema</CardTitle>
            <CardDescription>
              Fields detected in your data
            </CardDescription>
          </CardHeader>
          <CardContent>
            {source?.detectedSchema ? (
              <div className="space-y-2">
                {source.detectedSchema.map((col: any) => (
                  <div
                    key={col.name}
                    className="flex items-center justify-between p-2 bg-muted rounded"
                  >
                    <span className="font-mono text-sm">{col.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{col.type}</span>
                      {col.piiLikely && (
                        <span className="text-xs bg-warning/20 text-warning px-2 py-0.5 rounded">
                          Possible PII
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground">No schema detected</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Data Preview</CardTitle>
            <CardDescription>
              First {preview?.records?.length || 0} of {preview?.total || 0} records
            </CardDescription>
          </CardHeader>
          <CardContent>
            {preview?.records?.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      {Object.keys(preview.records[0]).map((key) => (
                        <th key={key} className="text-left p-2 font-medium">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.records.slice(0, 5).map((row: any, i: number) => (
                      <tr key={i} className="border-b">
                        {Object.values(row).map((val: any, j: number) => (
                          <td key={j} className="p-2 truncate max-w-xs">
                            {String(val ?? '')}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-muted-foreground">No data to preview</p>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
