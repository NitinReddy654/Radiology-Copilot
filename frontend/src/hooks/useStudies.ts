import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  getStudies,
  getStudy,
  uploadStudy,
  updateReport,
  ListStudiesParams,
  UploadStudyParams,
  UpdateReportParams,
} from '@/lib/api/studies';

// Query keys
export const studiesKeys = {
  all: ['studies'] as const,
  lists: () => [...studiesKeys.all, 'list'] as const,
  list: (params: ListStudiesParams) => [...studiesKeys.lists(), params] as const,
  details: () => [...studiesKeys.all, 'detail'] as const,
  detail: (id: string) => [...studiesKeys.details(), id] as const,
};

// Hooks
export function useStudies(params: ListStudiesParams = {}) {
  return useQuery({
    queryKey: studiesKeys.list(params),
    queryFn: () => getStudies(params),
  });
}

export function useStudy(id: string) {
  return useQuery({
    queryKey: studiesKeys.detail(id),
    queryFn: () => getStudy(id),
    enabled: !!id,
  });
}

export function useUploadStudy() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: UploadStudyParams) => uploadStudy(params),
    onSuccess: () => {
      // Invalidate studies list to show the new study
      queryClient.invalidateQueries({ queryKey: studiesKeys.lists() });
    },
  });
}

export function useUpdateReport() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (params: UpdateReportParams) => updateReport(params),
    onSuccess: (_, variables) => {
      // Invalidate the specific study to refresh report data
      queryClient.invalidateQueries({ queryKey: studiesKeys.detail(variables.studyId) });
      // Also invalidate the list
      queryClient.invalidateQueries({ queryKey: studiesKeys.lists() });
    },
  });
}
