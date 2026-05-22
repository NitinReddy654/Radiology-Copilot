import { Study, StudyStatus, FindingPrediction, Report, SaliencyMap } from '@prisma/client';
import { prisma } from '../utils/prisma.js';
import { logger } from '../utils/logger.js';
import { ApiError } from '../middleware/errorHandler.js';
import { MLServiceClient } from './ml.service.js';
import { studiesDir, saliencyDir } from '../middleware/upload.js';
import path from 'path';
import fs from 'fs/promises';

export interface CreateStudyInput {
  file: Express.Multer.File;
  userId: string;
  patientPseudoId: string;
  accessionNumber?: string;
  studyDate: Date;
}

export interface ListStudiesQuery {
  page: number;
  limit: number;
  status?: StudyStatus;
  patientPseudoId?: string;
  startDate?: string;
  endDate?: string;
}

export interface UpdateReportInput {
  finalText: string;
  isFinalized: boolean;
  finalizedById?: string;
}

export type StudyWithRelations = Study & {
  findings: FindingPrediction[];
  report: Report | null;
  saliencyMaps: SaliencyMap[];
};

export class StudiesService {
  private mlClient: MLServiceClient;

  constructor() {
    this.mlClient = new MLServiceClient();
  }

  async createStudy(input: CreateStudyInput): Promise<StudyWithRelations> {
    const { file, userId, patientPseudoId, accessionNumber, studyDate } = input;

    // Determine file type
    const ext = path.extname(file.originalname).toLowerCase();
    const isDicom = ext === '.dcm' || ext === '.dicom';
    const fileType = isDicom ? 'application/dicom' : file.mimetype;

    // Move file to permanent storage
    const studyId = `study_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    const newFileName = `${studyId}${ext}`;
    const newFilePath = path.join(studiesDir, newFileName);
    // Store relative path for serving via static route (relative to storage folder)
    const relativeFilePath = `studies/${newFileName}`;

    try {
      await fs.rename(file.path, newFilePath);
    } catch (error) {
      logger.error({ error, file: file.path }, 'Failed to move uploaded file');
      throw ApiError.internal('Failed to process uploaded file');
    }

    // Create study record with relative path for frontend
    const study = await prisma.study.create({
      data: {
        patientPseudoId,
        accessionNumber,
        studyDate,
        originalFilePath: relativeFilePath,
        fileType,
        fileSizeBytes: file.size,
        status: StudyStatus.PROCESSING,
        userId,
      },
      include: {
        findings: true,
        report: true,
        saliencyMaps: true,
      },
    });

    // Run inference asynchronously
    this.runInference(study.id, newFilePath).catch((error) => {
      logger.error({ error, studyId: study.id }, 'Inference failed');
    });

    return study;
  }

  private async runInference(studyId: string, filePath: string): Promise<void> {
    const startTime = Date.now();

    try {
      // Call ML service with absolute path
      const absolutePath = path.resolve(filePath);
      const result = await this.mlClient.infer(absolutePath);
      const inferenceTimeMs = Date.now() - startTime;

      // Save findings
      if (result.findings && result.findings.length > 0) {
        await prisma.findingPrediction.createMany({
          data: result.findings.map((f) => ({
            studyId,
            label: f.label,
            probability: f.probability,
            uncertaintyLow: f.uncertainty_low,
            uncertaintyHigh: f.uncertainty_high,
            isPositive: f.probability >= 0.5,
          })),
        });
      }

      // Save saliency maps
      if (result.saliency_maps && result.saliency_maps.length > 0) {
        await prisma.saliencyMap.createMany({
          data: result.saliency_maps.map((s) => ({
            studyId,
            findingLabel: s.label,
            filePath: s.path,
            algorithm: 'grad_cam',
          })),
        });
      }

      // Create draft report
      await prisma.report.create({
        data: {
          studyId,
          draftText: result.report_text || 'Report generation pending.',
          isFinalized: false,
        },
      });

      // Update study status
      await prisma.study.update({
        where: { id: studyId },
        data: {
          status: StudyStatus.COMPLETED,
          inferenceTimeMs,
        },
      });

      logger.info({ studyId, inferenceTimeMs }, 'Inference completed successfully');
    } catch (error) {
      logger.error({ error, studyId }, 'Inference failed');

      await prisma.study.update({
        where: { id: studyId },
        data: { status: StudyStatus.FAILED },
      });

      // Create a fallback report
      await prisma.report.upsert({
        where: { studyId },
        create: {
          studyId,
          draftText: 'Inference failed. Please try uploading again or contact support.',
          isFinalized: false,
        },
        update: {
          draftText: 'Inference failed. Please try uploading again or contact support.',
        },
      });
    }
  }

  async listStudies(
    query: ListStudiesQuery
  ): Promise<{ studies: StudyWithRelations[]; total: number }> {
    const { page, limit, status, patientPseudoId, startDate, endDate } = query;
    const skip = (page - 1) * limit;

    const where: Record<string, unknown> = {};

    if (status) {
      where.status = status;
    }

    if (patientPseudoId) {
      where.patientPseudoId = { contains: patientPseudoId, mode: 'insensitive' };
    }

    if (startDate || endDate) {
      where.studyDate = {};
      if (startDate) {
        (where.studyDate as Record<string, unknown>).gte = new Date(startDate);
      }
      if (endDate) {
        (where.studyDate as Record<string, unknown>).lte = new Date(endDate);
      }
    }

    const [studies, total] = await Promise.all([
      prisma.study.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          findings: true,
          report: true,
          saliencyMaps: true,
        },
      }),
      prisma.study.count({ where }),
    ]);

    return { studies, total };
  }

  async getStudyById(id: string): Promise<StudyWithRelations | null> {
    return prisma.study.findUnique({
      where: { id },
      include: {
        findings: true,
        report: true,
        saliencyMaps: true,
      },
    });
  }

  async updateReport(studyId: string, input: UpdateReportInput): Promise<Report> {
    const study = await prisma.study.findUnique({
      where: { id: studyId },
      include: { report: true },
    });

    if (!study) {
      throw ApiError.notFound('Study not found');
    }

    if (!study.report) {
      throw ApiError.notFound('Report not found');
    }

    const report = await prisma.report.update({
      where: { studyId },
      data: {
        finalText: input.finalText,
        isFinalized: input.isFinalized,
        finalizedAt: input.isFinalized ? new Date() : null,
        finalizedById: input.finalizedById,
      },
    });

    // Update study status if report is finalized
    if (input.isFinalized) {
      await prisma.study.update({
        where: { id: studyId },
        data: { status: StudyStatus.REVIEWED },
      });
    }

    return report;
  }

  async getSaliencyMaps(studyId: string): Promise<SaliencyMap[]> {
    const study = await prisma.study.findUnique({
      where: { id: studyId },
      include: { saliencyMaps: true },
    });

    if (!study) {
      throw ApiError.notFound('Study not found');
    }

    return study.saliencyMaps;
  }
}
