import apiClient, { ApiResponse, PaginatedResponse } from './client';

// Types
export interface Study {
  id: string;
  patientPseudoId: string;
  accessionNumber: string | null;
  studyDate: string;
  modality: string;
  bodyPart: string;
  status: 'PENDING' | 'PROCESSING' | 'COMPLETED' | 'FAILED' | 'REVIEWED';
  originalFilePath: string;
  processedFilePath: string | null;
  fileType: string;
  fileSizeBytes: number;
  dicomMetadata: Record<string, unknown> | null;
  inferenceTimeMs: number | null;
  userId: string;
  modelRunId: string | null;
  findings: FindingPrediction[];
  saliencyMaps: SaliencyMap[];
  report: Report | null;
  createdAt: string;
  updatedAt: string;
}

export interface FindingPrediction {
  id: string;
  studyId: string;
  label: string;
  probability: number;
  uncertaintyLow: number;
  uncertaintyHigh: number;
  isPositive: boolean;
  createdAt: string;
}

export interface SaliencyMap {
  id: string;
  studyId: string;
  findingLabel: string;
  filePath: string;
  algorithm: string;
  createdAt: string;
}

export interface Report {
  id: string;
  studyId: string;
  draftText: string;
  finalText: string | null;
  isFinalized: boolean;
  finalizedAt: string | null;
  finalizedById: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListStudiesParams {
  page?: number;
  limit?: number;
  status?: string;
  patientPseudoId?: string;
  startDate?: string;
  endDate?: string;
}

export interface UploadStudyParams {
  file: File;
  patientPseudoId?: string;
  accessionNumber?: string;
  studyDate?: string;
}

export interface UpdateReportParams {
  studyId: string;
  finalText: string;
  isFinalized: boolean;
}

// API Functions
export async function getStudies(
  params: ListStudiesParams = {}
): Promise<PaginatedResponse<Study>> {
  const response = await apiClient.get<PaginatedResponse<Study>>('/studies', { params });
  return response.data;
}

export async function getStudy(id: string): Promise<Study> {
  const response = await apiClient.get<ApiResponse<Study>>(`/studies/${id}`);
  return response.data.data;
}

export async function uploadStudy(params: UploadStudyParams): Promise<ApiResponse<Study>> {
  const formData = new FormData();
  formData.append('file', params.file);

  if (params.patientPseudoId) {
    formData.append('patientPseudoId', params.patientPseudoId);
  }
  if (params.accessionNumber) {
    formData.append('accessionNumber', params.accessionNumber);
  }
  if (params.studyDate) {
    formData.append('studyDate', params.studyDate);
  }

  const response = await apiClient.post<ApiResponse<Study>>('/studies/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
    timeout: 120000, // 2 minutes for upload
  });

  return response.data;
}

export async function updateReport(params: UpdateReportParams): Promise<ApiResponse<Report>> {
  const { studyId, ...data } = params;
  const response = await apiClient.put<ApiResponse<Report>>(`/studies/${studyId}/report`, data);
  return response.data;
}

export async function getSaliencyMaps(studyId: string): Promise<SaliencyMap[]> {
  const response = await apiClient.get<ApiResponse<SaliencyMap[]>>(`/studies/${studyId}/saliency`);
  return response.data.data;
}
