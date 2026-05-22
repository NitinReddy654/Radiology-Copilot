import { Router, Response, NextFunction } from 'express';
import { z } from 'zod';
import { StudiesService } from '../services/studies.service.js';
import { uploadMiddleware } from '../middleware/upload.js';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { ApiError } from '../middleware/errorHandler.js';

export const studiesRouter = Router();
const studiesService = new StudiesService();

// Validation schemas
const uploadMetadataSchema = z.object({
  patientPseudoId: z.string().min(1).max(100).optional(),
  accessionNumber: z.string().max(100).optional(),
  studyDate: z.string().datetime().optional(),
});

const updateReportSchema = z.object({
  finalText: z.string().min(1),
  isFinalized: z.boolean().default(false),
});

const listStudiesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVIEWED']).optional(),
  patientPseudoId: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
});

// POST /api/studies/upload - Upload a new study
studiesRouter.post(
  '/upload',
  uploadMiddleware.single('file'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        throw ApiError.badRequest('No file uploaded');
      }

      if (!req.user) {
        throw ApiError.unauthorized();
      }

      const metadata = uploadMetadataSchema.parse(req.body);

      const study = await studiesService.createStudy({
        file: req.file,
        userId: req.user.id,
        patientPseudoId: metadata.patientPseudoId || `PATIENT_${Date.now()}`,
        accessionNumber: metadata.accessionNumber,
        studyDate: metadata.studyDate ? new Date(metadata.studyDate) : new Date(),
      });

      res.status(201).json({
        success: true,
        data: study,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/studies - List studies with pagination
studiesRouter.get(
  '/',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const query = listStudiesQuerySchema.parse(req.query);
      const result = await studiesService.listStudies(query);

      res.json({
        success: true,
        data: result.studies,
        pagination: {
          page: query.page,
          limit: query.limit,
          total: result.total,
          totalPages: Math.ceil(result.total / query.limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/studies/:id - Get study details
studiesRouter.get(
  '/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const study = await studiesService.getStudyById(id);

      if (!study) {
        throw ApiError.notFound('Study not found');
      }

      res.json({
        success: true,
        data: study,
      });
    } catch (error) {
      next(error);
    }
  }
);

// PUT /api/studies/:id/report - Update study report
studiesRouter.put(
  '/:id/report',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      if (!req.user) {
        throw ApiError.unauthorized();
      }

      const data = updateReportSchema.parse(req.body);

      const report = await studiesService.updateReport(id, {
        finalText: data.finalText,
        isFinalized: data.isFinalized,
        finalizedById: data.isFinalized ? req.user.id : undefined,
      });

      res.json({
        success: true,
        data: report,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/studies/:id/saliency - Get saliency maps for a study
studiesRouter.get(
  '/:id/saliency',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const saliencyMaps = await studiesService.getSaliencyMaps(id);

      res.json({
        success: true,
        data: saliencyMaps,
      });
    } catch (error) {
      next(error);
    }
  }
);
