// client/src/pages/projects/OutputPreviewPage.tsx

import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Download } from 'lucide-react';

interface OutputPreviewPageProps {
  projectId: string;
  runId: string;
  outputId: string;
}

export function OutputPreviewPage({ projectId, runId, outputId }: OutputPreviewPageProps) {
  const { get } = useApi();

  const { data: output, isLoading: outputLoading } = useQuery({
    queryKey: ['output', outputId],
    queryFn: () => get<any>(`/projects/${projectId}/runs/${runId}/outputs/${outputId}`),
  });

  const { data: preview, isLoading: previewLoading } = useQuery({
    queryKey: ['output-preview', outputId],
    queryFn: () => get<any>(`/projects/${projectId}/runs/${runId}/outputs/${outputId}/preview`),
  });

  const isLoading = outputLoading || previewLoading;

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
            <Link href={`/projects/${projectId}/runs/${runId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Output Preview</h1>
              <p className="text-muted-foreground">{output?.fileName}</p>
            </div>
          </div>
          <a
            href={`/api/projects/${projectId}/runs/${runId}/outputs/${outputId}/download`}
            download
          >
            <Button>
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          </a>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>File Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-4">
              <div>
                <p className="text-sm text-muted-foreground">Format</p>
                <p className="font-medium">{output?.format?.toUpperCase()}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Size</p>
                <p className="font-medium">
                  {((output?.fileSize || 0) / 1024 / 1024).toFixed(2)} MB
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Records</p>
                <p className="font-medium">{output?.recordCount || 0}</p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground">Created</p>
                <p className="font-medium">
                  {output?.createdAt ? new Date(output.createdAt).toLocaleString() : '-'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Data Preview</CardTitle>
            <CardDescription>
              Showing first {preview?.records?.length || 0} of {preview?.total || 0} records
            </CardDescription>
          </CardHeader>
          <CardContent>
            {preview?.records?.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b">
                      {Object.keys(preview.records[0]).map((key) => (
                        <th key={key} className="text-left p-2 font-medium bg-muted">
                          {key}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.records.map((row: any, i: number) => (
                      <tr key={i} className="border-b hover:bg-muted/50">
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

        {preview?.transformationsSummary && (
          <Card>
            <CardHeader>
              <CardTitle>Transformations Applied</CardTitle>
              <CardDescription>Summary of data transformations</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {Object.entries(preview.transformationsSummary).map(([field, transform]: [string, any]) => (
                  <div key={field} className="flex items-center justify-between p-2 bg-muted rounded">
                    <span className="font-mono text-sm">{field}</span>
                    <span className="text-sm text-muted-foreground capitalize">{transform}</span>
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
