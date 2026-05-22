import { useQuery } from '@tanstack/react-query';
import {
  getOverviewMetrics,
  getFindingsDistribution,
  getPerformanceMetrics,
} from '@/lib/api/metrics';

// Query keys
export const metricsKeys = {
  all: ['metrics'] as const,
  overview: () => [...metricsKeys.all, 'overview'] as const,
  findings: () => [...metricsKeys.all, 'findings'] as const,
  performance: () => [...metricsKeys.all, 'performance'] as const,
};

// Hooks
export function useOverviewMetrics() {
  return useQuery({
    queryKey: metricsKeys.overview(),
    queryFn: getOverviewMetrics,
    staleTime: 60 * 1000, // 1 minute
  });
}

export function useFindingsDistribution() {
  return useQuery({
    queryKey: metricsKeys.findings(),
    queryFn: getFindingsDistribution,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function usePerformanceMetrics() {
  return useQuery({
    queryKey: metricsKeys.performance(),
    queryFn: getPerformanceMetrics,
    staleTime: 60 * 1000, // 1 minute
  });
}
