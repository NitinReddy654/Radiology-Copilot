import { jest } from '@jest/globals';

const resolved = <T>(value: T) => jest.fn(() => Promise.resolve(value));

// Set test environment
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/radiology_test';

// Mock Prisma
jest.mock('../utils/prisma', () => ({
  prisma: {
    $connect: jest.fn(),
    $disconnect: jest.fn(),
    $queryRaw: jest.fn(),
    study: {
      create: jest.fn(),
      findUnique: resolved(null),
      findMany: resolved([]),
      update: jest.fn(),
      count: resolved(0),
      groupBy: resolved([]),
      aggregate: resolved({
        _avg: { inferenceTimeMs: 0 },
        _min: { inferenceTimeMs: 0 },
        _max: { inferenceTimeMs: 0 },
        _count: 0,
      }),
    },
    findingPrediction: {
      createMany: jest.fn(),
      groupBy: resolved([]),
    },
    saliencyMap: {
      createMany: jest.fn(),
    },
    report: {
      create: jest.fn(),
      update: jest.fn(),
      upsert: jest.fn(),
    },
    user: {
      findUnique: resolved(null),
    },
  },
}));

// Global test timeout
jest.setTimeout(10000);
