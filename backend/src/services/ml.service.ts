import axios, { AxiosInstance, AxiosError } from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import { logger } from '../utils/logger.js';
import { ApiError } from '../middleware/errorHandler.js';

export interface Finding {
  label: string;
  probability: number;
  uncertainty_low: number;
  uncertainty_high: number;
}

export interface SaliencyMapInfo {
  label: string;
  path: string;
}

export interface InferenceResult {
  findings: Finding[];
  report_text: string;
  saliency_maps: SaliencyMapInfo[];
  inference_time_ms: number;
  model_version: string;
}

export interface HealthStatus {
  status: string;
  model_loaded: boolean;
  gpu_available: boolean;
}

export class MLServiceClient {
  private client: AxiosInstance;
  private baseUrl: string;

  constructor() {
    this.baseUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';
    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 120000, // 2 minutes for inference
      headers: {
        'Content-Type': 'application/json',
      },
    });
  }

  async health(): Promise<HealthStatus> {
    try {
      const response = await this.client.get<HealthStatus>('/health');
      return response.data;
    } catch (error) {
      logger.error({ error }, 'ML service health check failed');
      throw ApiError.serviceUnavailable('ML service is unavailable');
    }
  }

  async infer(imagePath: string): Promise<InferenceResult> {
    try {
      logger.info({ imagePath }, 'Starting inference request');

      // Option 1: Send file path (preferred when ML service has access to same filesystem)
      const response = await this.client.post<InferenceResult>('/infer', {
        file_path: imagePath,
      });

      logger.info(
        {
          inferenceTimeMs: response.data.inference_time_ms,
          findingsCount: response.data.findings.length,
        },
        'Inference completed'
      );

      return response.data;
    } catch (error) {
      if (axios.isAxiosError(error)) {
        const axiosError = error as AxiosError<{ detail?: string }>;

        if (axiosError.code === 'ECONNREFUSED') {
          logger.error('ML service is not running');
          throw ApiError.serviceUnavailable('ML service is not available');
        }

        if (axiosError.response) {
          const status = axiosError.response.status;
          const message = axiosError.response.data?.detail || 'Inference failed';

          if (status === 400) {
            throw ApiError.badRequest(message);
          }
          if (status === 500) {
            throw ApiError.internal(`ML service error: ${message}`);
          }
        }
      }

      logger.error({ error }, 'Inference request failed');
      throw ApiError.internal('Failed to run inference');
    }
  }

  async inferWithFile(fileBuffer: Buffer, filename: string): Promise<InferenceResult> {
    try {
      const formData = new FormData();
      formData.append('file', fileBuffer, {
        filename,
        contentType: 'application/octet-stream',
      });

      const response = await this.client.post<InferenceResult>('/infer/upload', formData, {
        headers: formData.getHeaders(),
      });

      return response.data;
    } catch (error) {
      logger.error({ error }, 'Inference with file upload failed');
      throw ApiError.internal('Failed to run inference');
    }
  }
}
