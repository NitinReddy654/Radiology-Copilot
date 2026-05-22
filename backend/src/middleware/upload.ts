import multer, { FileFilterCallback } from 'multer';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Request } from 'express';
import fs from 'fs';
import { ApiError } from './errorHandler.js';

const STORAGE_PATH = process.env.STORAGE_PATH || './storage';
const MAX_FILE_SIZE = parseInt(process.env.MAX_FILE_SIZE_MB || '100', 10) * 1024 * 1024;

// Allowed MIME types
const ALLOWED_MIME_TYPES = [
  'application/dicom',
  'application/octet-stream', // Some DICOM files use this
  'image/png',
  'image/jpeg',
  'image/jpg',
];

// Allowed extensions
const ALLOWED_EXTENSIONS = ['.dcm', '.dicom', '.png', '.jpg', '.jpeg'];

// Ensure storage directories exist
const uploadDir = path.join(STORAGE_PATH, 'uploads');
const studiesDir = path.join(STORAGE_PATH, 'studies');
const saliencyDir = path.join(STORAGE_PATH, 'saliency');

[uploadDir, studiesDir, saliencyDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

// Configure storage
const storage = multer.diskStorage({
  destination: (_req: Request, _file: Express.Multer.File, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req: Request, file: Express.Multer.File, cb) => {
    const uniqueId = uuidv4();
    const ext = path.extname(file.originalname).toLowerCase() || '.dcm';
    const sanitizedName = file.originalname
      .replace(/[^a-zA-Z0-9.-]/g, '_')
      .substring(0, 50);
    cb(null, `${uniqueId}_${sanitizedName}`);
  },
});

// File filter
const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  cb: FileFilterCallback
): void => {
  const ext = path.extname(file.originalname).toLowerCase();
  const mimeType = file.mimetype.toLowerCase();

  // Check extension
  if (!ALLOWED_EXTENSIONS.includes(ext)) {
    cb(
      new ApiError(
        400,
        `Invalid file extension. Allowed: ${ALLOWED_EXTENSIONS.join(', ')}`,
        'INVALID_FILE_TYPE'
      )
    );
    return;
  }

  // Check MIME type (be lenient with DICOM as it varies)
  if (ext === '.dcm' || ext === '.dicom') {
    // Accept any MIME type for DICOM files since they're often misidentified
    cb(null, true);
    return;
  }

  if (!ALLOWED_MIME_TYPES.includes(mimeType)) {
    cb(
      new ApiError(
        400,
        `Invalid file type. Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`,
        'INVALID_FILE_TYPE'
      )
    );
    return;
  }

  cb(null, true);
};

export const uploadMiddleware = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

export { STORAGE_PATH, uploadDir, studiesDir, saliencyDir };
