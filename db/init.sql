-- Database initialization script
-- This runs when the PostgreSQL container first starts

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create indexes for common queries
-- These will be created by Prisma migrations, but included here for reference

-- Index for studies by status
-- CREATE INDEX IF NOT EXISTS idx_studies_status ON "Study"(status);

-- Index for studies by creation date
-- CREATE INDEX IF NOT EXISTS idx_studies_created ON "Study"("createdAt" DESC);

-- Index for finding predictions by study
-- CREATE INDEX IF NOT EXISTS idx_predictions_study ON "FindingPrediction"("studyId");
