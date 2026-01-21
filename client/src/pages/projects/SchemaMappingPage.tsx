// client/src/pages/projects/SchemaMappingPage.tsx

import { useState, useEffect } from 'react';
import { Link, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { DashboardLayout } from '@/components/layouts/DashboardLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useApi } from '@/hooks/use-api';
import { ArrowLeft, Save, ArrowRight, Shield, Eye, EyeOff, Hash } from 'lucide-react';

interface SchemaMappingPageProps {
  projectId: string;
  sourceId: string;
}

const TRANSFORM_TYPES = [
  { value: 'passthrough', label: 'Keep Original', icon: ArrowRight },
  { value: 'hash', label: 'Hash (SHA-256)', icon: Hash },
  { value: 'mask', label: 'Mask', icon: EyeOff },
  { value: 'redact', label: 'Redact', icon: Shield },
  { value: 'exclude', label: 'Exclude', icon: Eye },
];

export function SchemaMappingPage({ projectId, sourceId }: SchemaMappingPageProps) {
  const { get, put } = useApi();
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const [mappings, setMappings] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  const { data: source, isLoading: sourceLoading } = useQuery({
    queryKey: ['source', sourceId],
    queryFn: () => get<any>(`/projects/${projectId}/sources/${sourceId}`),
  });

  const { data: existingMapping, isLoading: mappingLoading } = useQuery({
    queryKey: ['schema-mapping', sourceId],
    queryFn: () => get<any>(`/projects/${projectId}/sources/${sourceId}/mapping`),
  });

  useEffect(() => {
    if (existingMapping?.fieldMappings) {
      const initial: Record<string, string> = {};
      existingMapping.fieldMappings.forEach((m: any) => {
        initial[m.sourceField] = m.transform;
      });
      setMappings(initial);
    } else if (source?.detectedSchema) {
      const initial: Record<string, string> = {};
      source.detectedSchema.forEach((col: any) => {
        initial[col.name] = col.piiLikely ? 'hash' : 'passthrough';
      });
      setMappings(initial);
    }
  }, [existingMapping, source]);

  const saveMutation = useMutation({
    mutationFn: (data: { fieldMappings: Array<{ sourceField: string; targetField: string; transform: string }> }) =>
      put(`/projects/${projectId}/sources/${sourceId}/mapping`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schema-mapping', sourceId] });
      setLocation(`/projects/${projectId}/sources/${sourceId}`);
    },
    onError: (err: any) => {
      setError(err.message || 'Failed to save mapping');
    },
  });

  const handleSave = () => {
    const fieldMappings = Object.entries(mappings).map(([sourceField, transform]) => ({
      sourceField,
      targetField: sourceField,
      transform,
    }));
    saveMutation.mutate({ fieldMappings });
  };

  const handleTransformChange = (field: string, transform: string) => {
    setMappings((prev) => ({ ...prev, [field]: transform }));
  };

  const isLoading = sourceLoading || mappingLoading;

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
            <Link href={`/projects/${projectId}/sources/${sourceId}`}>
              <Button variant="ghost" size="icon">
                <ArrowLeft className="h-4 w-4" />
              </Button>
            </Link>
            <div>
              <h1 className="text-2xl font-bold">Schema Mapping</h1>
              <p className="text-muted-foreground">{source?.name}</p>
            </div>
          </div>
          <Button onClick={handleSave} disabled={saveMutation.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {saveMutation.isPending ? 'Saving...' : 'Save Mapping'}
          </Button>
        </div>

        {error && (
          <div className="p-3 text-sm text-destructive bg-destructive/10 rounded-md">
            {error}
          </div>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Field Transformations</CardTitle>
            <CardDescription>
              Configure how each field should be processed for de-identification
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="grid grid-cols-12 gap-4 text-sm font-medium text-muted-foreground pb-2 border-b">
                <div className="col-span-3">Field Name</div>
                <div className="col-span-2">Type</div>
                <div className="col-span-2">PII Risk</div>
                <div className="col-span-5">Transformation</div>
              </div>

              {source?.detectedSchema?.map((col: any) => (
                <div
                  key={col.name}
                  className="grid grid-cols-12 gap-4 items-center py-2 border-b last:border-0"
                >
                  <div className="col-span-3">
                    <span className="font-mono text-sm">{col.name}</span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-sm text-muted-foreground">{col.type}</span>
                  </div>
                  <div className="col-span-2">
                    {col.piiLikely ? (
                      <span className="text-xs bg-warning/20 text-warning px-2 py-0.5 rounded">
                        Likely PII
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">Low risk</span>
                    )}
                  </div>
                  <div className="col-span-5">
                    <div className="flex gap-1">
                      {TRANSFORM_TYPES.map((transform) => (
                        <Button
                          key={transform.value}
                          variant={mappings[col.name] === transform.value ? 'default' : 'outline'}
                          size="sm"
                          onClick={() => handleTransformChange(col.name, transform.value)}
                          title={transform.label}
                        >
                          <transform.icon className="h-3 w-3" />
                        </Button>
                      ))}
                    </div>
                  </div>
                </div>
              ))}

              {(!source?.detectedSchema || source.detectedSchema.length === 0) && (
                <p className="text-muted-foreground text-center py-4">
                  No schema detected for this source
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Transformation Reference</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {TRANSFORM_TYPES.map((transform) => (
                <div key={transform.value} className="flex items-start gap-3 p-3 bg-muted rounded-lg">
                  <transform.icon className="h-5 w-5 text-primary mt-0.5" />
                  <div>
                    <p className="font-medium">{transform.label}</p>
                    <p className="text-sm text-muted-foreground">
                      {transform.value === 'passthrough' && 'Keep the original value unchanged'}
                      {transform.value === 'hash' && 'One-way hash using SHA-256'}
                      {transform.value === 'mask' && 'Replace with asterisks (e.g., ****1234)'}
                      {transform.value === 'redact' && 'Replace with [REDACTED]'}
                      {transform.value === 'exclude' && 'Remove field from output'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
