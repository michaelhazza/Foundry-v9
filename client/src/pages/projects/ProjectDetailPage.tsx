// client/src/pages/projects/ProjectDetailPage.tsx

import { Link } from 'wouter';
import { useQuery } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import {
  ArrowLeft,
  Settings,
  FileUp,
  Database,
  Cog,
  Play,
  History,
} from 'lucide-react';

interface ProjectDetailPageProps {
  projectId: string;
}

export function ProjectDetailPage({ projectId }: ProjectDetailPageProps) {
  const { get } = useApi();

  const { data: project, isLoading } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => get<any>(`/projects/${projectId}`),
  });

  if (isLoading) {
    return (
      <DashboardLayout>
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-muted rounded w-1/4" />
          <div className="h-4 bg-muted rounded w-1/2" />
        </div>
      </DashboardLayout>
    );
  }

  if (!project) {
    return (
      <DashboardLayout>
        <div className="text-center py-12">
          <p className="text-muted-foreground">Project not found</p>
          <Link href="/dashboard">
            <Button variant="link">Back to dashboard</Button>
          </Link>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard">
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">{project.name}</h1>
              <p className="text-muted-foreground">
                {project.description || 'No description'}
              </p>
            </div>
          </div>
          <Link href={`/projects/${projectId}/settings`}>
            <Button variant="outline">
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
          </Link>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Link href={`/projects/${projectId}/sources`}>
            <Card className="cursor-pointer hover:border-primary transition-colors h-full">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Data Sources</CardTitle>
                </div>
                <CardDescription>
                  Upload files or connect integrations
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold">{project.sourceCount}</p>
                <p className="text-sm text-muted-foreground">sources configured</p>
              </CardContent>
            </Card>
          </Link>

          <Link href={`/projects/${projectId}/processing`}>
            <Card className="cursor-pointer hover:border-primary transition-colors h-full">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Cog className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Processing Config</CardTitle>
                </div>
                <CardDescription>
                  De-identification and filtering rules
                </CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  Configure how your data is processed
                </p>
              </CardContent>
            </Card>
          </Link>

          <Link href={`/projects/${projectId}/runs`}>
            <Card className="cursor-pointer hover:border-primary transition-colors h-full">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-primary" />
                  <CardTitle className="text-lg">Processing History</CardTitle>
                </div>
                <CardDescription>
                  View past processing runs
                </CardDescription>
              </CardHeader>
              <CardContent>
                {project.latestRun ? (
                  <>
                    <p className="text-sm">
                      Last run: {project.latestRun.status}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {project.latestRun.completedAt
                        ? new Date(project.latestRun.completedAt).toLocaleDateString()
                        : 'In progress'}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">No runs yet</p>
                )}
              </CardContent>
            </Card>
          </Link>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Quick Actions</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Link href={`/projects/${projectId}/sources/upload`}>
              <Button variant="outline">
                <FileUp className="h-4 w-4 mr-2" />
                Upload Data
              </Button>
            </Link>
            <Link href={`/projects/${projectId}/integrations/new`}>
              <Button variant="outline">
                <Database className="h-4 w-4 mr-2" />
                Add Integration
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
