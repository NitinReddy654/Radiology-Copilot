import apiClient, { ApiResponse } from './client';

// Types
export interface OverviewMetrics {
  totalStudies: number;
  studiesByStatus: Record<string, number>;
  averageInferenceTimeMs: number;
  studiesProcessedToday: number;
  studiesProcessedThisWeek: number;
}

export interface FindingDistribution {
  label: string;
  totalCount: number;
  positiveCount: number;
  averageProbability: number;
}

export interface PerformanceMetrics {
  averageInferenceTimeMs: number;
  minInferenceTimeMs: number;
  maxInferenceTimeMs: number;
  totalInferences: number;
  successRate: number;
}

// API Functions
export async function getOverviewMetrics(): Promise<OverviewMetrics> {
  const response = await apiClient.get<ApiResponse<OverviewMetrics>>('/metrics/overview');
  return response.data.data;
}

export async function getFindingsDistribution(): Promise<FindingDistribution[]> {
  const response = await apiClient.get<ApiResponse<FindingDistribution[]>>('/metrics/findings');
  return response.data.data;
}

export async function getPerformanceMetrics(): Promise<PerformanceMetrics> {
  const response = await apiClient.get<ApiResponse<PerformanceMetrics>>('/metrics/performance');
  return response.data.data;
}
