import { Router, Request, Response, NextFunction } from 'express';
import { MetricsService } from '../services/metrics.service.js';

export const metricsRouter = Router();
const metricsService = new MetricsService();

// GET /api/metrics/overview - Get system overview metrics
metricsRouter.get(
  '/overview',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const metrics = await metricsService.getOverviewMetrics();

      res.json({
        success: true,
        data: metrics,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/metrics/findings - Get findings distribution
metricsRouter.get(
  '/findings',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const findingsDistribution = await metricsService.getFindingsDistribution();

      res.json({
        success: true,
        data: findingsDistribution,
      });
    } catch (error) {
      next(error);
    }
  }
);

// GET /api/metrics/performance - Get inference performance stats
metricsRouter.get(
  '/performance',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const performance = await metricsService.getPerformanceMetrics();

      res.json({
        success: true,
        data: performance,
      });
    } catch (error) {
      next(error);
    }
  }
);
