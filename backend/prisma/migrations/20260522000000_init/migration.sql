-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('ADMIN', 'CLINICIAN', 'RADIOLOGIST');

-- CreateEnum
CREATE TYPE "StudyStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVIEWED');

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "role" "UserRole" NOT NULL DEFAULT 'CLINICIAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "studies" (
    "id" TEXT NOT NULL,
    "patient_pseudo_id" TEXT NOT NULL,
    "accession_number" TEXT,
    "study_date" TIMESTAMP(3) NOT NULL,
    "modality" TEXT NOT NULL DEFAULT 'CR',
    "body_part" TEXT NOT NULL DEFAULT 'CHEST',
    "status" "StudyStatus" NOT NULL DEFAULT 'PENDING',
    "original_file_path" TEXT NOT NULL,
    "processed_file_path" TEXT,
    "file_type" TEXT NOT NULL,
    "file_size_bytes" INTEGER NOT NULL,
    "dicom_metadata" JSONB,
    "inference_time_ms" INTEGER,
    "user_id" TEXT NOT NULL,
    "model_run_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "studies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "finding_predictions" (
    "id" TEXT NOT NULL,
    "study_id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "probability" DOUBLE PRECISION NOT NULL,
    "uncertainty_low" DOUBLE PRECISION NOT NULL,
    "uncertainty_high" DOUBLE PRECISION NOT NULL,
    "is_positive" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "finding_predictions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saliency_maps" (
    "id" TEXT NOT NULL,
    "study_id" TEXT NOT NULL,
    "finding_label" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "algorithm" TEXT NOT NULL DEFAULT 'grad_cam',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saliency_maps_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reports" (
    "id" TEXT NOT NULL,
    "study_id" TEXT NOT NULL,
    "draft_text" TEXT NOT NULL,
    "final_text" TEXT,
    "is_finalized" BOOLEAN NOT NULL DEFAULT false,
    "finalized_at" TIMESTAMP(3),
    "finalized_by_id" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "model_runs" (
    "id" TEXT NOT NULL,
    "model_name" TEXT NOT NULL,
    "model_version" TEXT NOT NULL,
    "checkpoint_path" TEXT NOT NULL,
    "total_inferences" INTEGER NOT NULL DEFAULT 0,
    "avg_inference_time_ms" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "model_runs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE INDEX "studies_patient_pseudo_id_idx" ON "studies"("patient_pseudo_id");

-- CreateIndex
CREATE INDEX "studies_study_date_idx" ON "studies"("study_date");

-- CreateIndex
CREATE INDEX "studies_status_idx" ON "studies"("status");

-- CreateIndex
CREATE INDEX "finding_predictions_study_id_idx" ON "finding_predictions"("study_id");

-- CreateIndex
CREATE INDEX "finding_predictions_label_idx" ON "finding_predictions"("label");

-- CreateIndex
CREATE INDEX "saliency_maps_study_id_idx" ON "saliency_maps"("study_id");

-- CreateIndex
CREATE UNIQUE INDEX "reports_study_id_key" ON "reports"("study_id");

-- CreateIndex
CREATE INDEX "model_runs_is_active_idx" ON "model_runs"("is_active");

-- AddForeignKey
ALTER TABLE "studies" ADD CONSTRAINT "studies_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "studies" ADD CONSTRAINT "studies_model_run_id_fkey" FOREIGN KEY ("model_run_id") REFERENCES "model_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "finding_predictions" ADD CONSTRAINT "finding_predictions_study_id_fkey" FOREIGN KEY ("study_id") REFERENCES "studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saliency_maps" ADD CONSTRAINT "saliency_maps_study_id_fkey" FOREIGN KEY ("study_id") REFERENCES "studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_study_id_fkey" FOREIGN KEY ("study_id") REFERENCES "studies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reports" ADD CONSTRAINT "reports_finalized_by_id_fkey" FOREIGN KEY ("finalized_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
