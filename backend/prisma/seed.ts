import { PrismaClient, UserRole, StudyStatus } from '@prisma/client';

const prisma = new PrismaClient();

// Fixed IDs for demo users - must match auth.ts DEMO_USER.id
const DEMO_USER_ID = 'demo-user-id';
const ADMIN_USER_ID = 'admin-user-id';

async function main(): Promise<void> {
  console.log('🌱 Starting database seed...');

  // Create demo users with fixed IDs
  const reviewerUser = await prisma.user.upsert({
    where: { email: 'reviewer@example.local' },
    update: { id: DEMO_USER_ID }, // Update ID if user exists with different ID
    create: {
      id: DEMO_USER_ID,
      email: 'reviewer@example.local',
      name: 'Clinical Reviewer',
      role: UserRole.RADIOLOGIST,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@example.local' },
    update: {},
    create: {
      id: ADMIN_USER_ID,
      email: 'admin@example.local',
      name: 'Platform Admin',
      role: UserRole.ADMIN,
    },
  });

  console.log('✅ Created users:', {
    reviewerUser: reviewerUser.email,
    adminUser: adminUser.email,
  });

  // Create a model run entry
  const modelRun = await prisma.modelRun.upsert({
    where: { id: 'default-model-v1' },
    update: {},
    create: {
      id: 'default-model-v1',
      modelName: 'RadiologyVisionTransformer',
      modelVersion: '1.0.0',
      checkpointPath: '/models/radiology_vit_v1.pt',
      isActive: true,
    },
  });

  console.log('✅ Created model run:', modelRun.modelName);

  // Create sample studies for development
  const sampleStudies = [
    {
      patientPseudoId: 'PATIENT_001',
      accessionNumber: 'ACC_2024_001',
      studyDate: new Date('2024-01-15'),
      status: StudyStatus.COMPLETED,
      originalFilePath: '/storage/studies/sample_001.dcm',
      fileType: 'application/dicom',
      fileSizeBytes: 2048576,
      inferenceTimeMs: 1250,
    },
    {
      patientPseudoId: 'PATIENT_002',
      accessionNumber: 'ACC_2024_002',
      studyDate: new Date('2024-01-16'),
      status: StudyStatus.REVIEWED,
      originalFilePath: '/storage/studies/sample_002.png',
      fileType: 'image/png',
      fileSizeBytes: 1024000,
      inferenceTimeMs: 980,
    },
    {
      patientPseudoId: 'PATIENT_003',
      accessionNumber: 'ACC_2024_003',
      studyDate: new Date('2024-01-17'),
      status: StudyStatus.PENDING,
      originalFilePath: '/storage/studies/sample_003.dcm',
      fileType: 'application/dicom',
      fileSizeBytes: 3145728,
    },
  ];

  for (const studyData of sampleStudies) {
    const study = await prisma.study.create({
      data: {
        ...studyData,
        userId: reviewerUser.id,
        modelRunId: modelRun.id,
      },
    });

    // Add sample findings for completed studies
    if (study.status === StudyStatus.COMPLETED || study.status === StudyStatus.REVIEWED) {
      await prisma.findingPrediction.createMany({
        data: [
          {
            studyId: study.id,
            label: 'Cardiomegaly',
            probability: 0.85,
            uncertaintyLow: 0.78,
            uncertaintyHigh: 0.92,
            isPositive: true,
          },
          {
            studyId: study.id,
            label: 'Effusion',
            probability: 0.32,
            uncertaintyLow: 0.25,
            uncertaintyHigh: 0.40,
            isPositive: false,
          },
          {
            studyId: study.id,
            label: 'Pneumonia',
            probability: 0.12,
            uncertaintyLow: 0.08,
            uncertaintyHigh: 0.18,
            isPositive: false,
          },
          {
            studyId: study.id,
            label: 'Consolidation',
            probability: 0.65,
            uncertaintyLow: 0.55,
            uncertaintyHigh: 0.75,
            isPositive: true,
          },
        ],
      });

      // Add sample report
      await prisma.report.create({
        data: {
          studyId: study.id,
          draftText: generateSampleReport(study.patientPseudoId),
          isFinalized: study.status === StudyStatus.REVIEWED,
          finalText:
            study.status === StudyStatus.REVIEWED
              ? generateSampleReport(study.patientPseudoId)
              : null,
          finalizedAt: study.status === StudyStatus.REVIEWED ? new Date() : null,
          finalizedById: study.status === StudyStatus.REVIEWED ? reviewerUser.id : null,
        },
      });
    }

    console.log('✅ Created study:', study.id);
  }

  // Update model run metrics
  await prisma.modelRun.update({
    where: { id: modelRun.id },
    data: {
      totalInferences: 2,
      avgInferenceTimeMs: 1115,
    },
  });

  console.log('✅ Database seed completed successfully!');
}

function generateSampleReport(patientId: string): string {
  return `
CHEST X-RAY REPORT

Patient ID: ${patientId}
Examination: PA and Lateral Chest Radiograph
Clinical History: Routine screening

FINDINGS:

Heart Size: The cardiac silhouette is mildly enlarged, suggesting cardiomegaly.

Lungs: There is evidence of mild consolidation in the right lower lobe. 
No pleural effusion is identified. The lung fields are otherwise clear.

Mediastinum: The mediastinal contours are within normal limits.
The aortic arch is unremarkable.

Bones: No acute osseous abnormality is identified.

IMPRESSION:

1. Mild cardiomegaly
2. Right lower lobe consolidation, which may represent pneumonia in the appropriate clinical context
3. No pleural effusion

RECOMMENDATION:

Clinical correlation is recommended. Follow-up imaging may be considered 
based on clinical response to treatment.

---
Report generated by AI - Review required
  `.trim();
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
