import { prisma } from '../utils/prisma.js';
import { StudyStatus } from '@prisma/client';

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

export class MetricsService {
  async getOverviewMetrics(): Promise<OverviewMetrics> {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);

    const [
      totalStudies,
      statusCounts,
      avgInference,
      studiesToday,
      studiesThisWeek,
    ] = await Promise.all([
      prisma.study.count(),
      prisma.study.groupBy({
        by: ['status'],
        _count: true,
      }),
      prisma.study.aggregate({
        _avg: {
          inferenceTimeMs: true,
        },
        where: {
          inferenceTimeMs: { not: null },
        },
      }),
      prisma.study.count({
        where: {
          createdAt: { gte: startOfDay },
        },
      }),
      prisma.study.count({
        where: {
          createdAt: { gte: startOfWeek },
        },
      }),
    ]);

    const studiesByStatus: Record<string, number> = {};
    for (const status of Object.values(StudyStatus)) {
      studiesByStatus[status] = 0;
    }
    for (const item of statusCounts) {
      studiesByStatus[item.status] = item._count;
    }

    return {
      totalStudies,
      studiesByStatus,
      averageInferenceTimeMs: avgInference._avg.inferenceTimeMs || 0,
      studiesProcessedToday: studiesToday,
      studiesProcessedThisWeek: studiesThisWeek,
    };
  }

  async getFindingsDistribution(): Promise<FindingDistribution[]> {
    const findings = await prisma.findingPrediction.groupBy({
      by: ['label'],
      _count: true,
      _avg: {
        probability: true,
      },
    });

    const positives = await prisma.findingPrediction.groupBy({
      by: ['label'],
      where: {
        isPositive: true,
      },
      _count: true,
    });

    const positiveMap = new Map(positives.map((p) => [p.label, p._count]));

    return findings.map((f) => ({
      label: f.label,
      totalCount: f._count,
      positiveCount: positiveMap.get(f.label) || 0,
      averageProbability: f._avg.probability || 0,
    }));
  }

  async getPerformanceMetrics(): Promise<PerformanceMetrics> {
    const [stats, totalCompleted, totalFailed] = await Promise.all([
      prisma.study.aggregate({
        _avg: {
          inferenceTimeMs: true,
        },
        _min: {
          inferenceTimeMs: true,
        },
        _max: {
          inferenceTimeMs: true,
        },
        _count: true,
        where: {
          inferenceTimeMs: { not: null },
        },
      }),
      prisma.study.count({
        where: {
          status: { in: [StudyStatus.COMPLETED, StudyStatus.REVIEWED] },
        },
      }),
      prisma.study.count({
        where: {
          status: StudyStatus.FAILED,
        },
      }),
    ]);

    const totalProcessed = totalCompleted + totalFailed;
    const successRate = totalProcessed > 0 ? totalCompleted / totalProcessed : 1;

    return {
      averageInferenceTimeMs: stats._avg.inferenceTimeMs || 0,
      minInferenceTimeMs: stats._min.inferenceTimeMs || 0,
      maxInferenceTimeMs: stats._max.inferenceTimeMs || 0,
      totalInferences: stats._count,
      successRate,
    };
  }
}
