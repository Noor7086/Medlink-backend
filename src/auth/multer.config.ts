import { randomUUID } from 'crypto';
import { diskStorage } from 'multer';
import { extname, join } from 'path';

const uploadsDir = join(process.cwd(), 'uploads');

export const multerPatientProfileConfig = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
      const ext = extname(file.originalname) || '.jpg';
      cb(null, `${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (_req, file, cb) => {
    const allowed = /^image\/(jpeg|jpg|png|gif|webp)$/i;
    if (allowed.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files (jpeg, png, gif, webp) are allowed'), false);
    }
  },
};

// Doctor: profile pic (image) + license document (image or PDF)
const allowedDoctorFiles = /^image\/(jpeg|jpg|png|gif|webp)$|^application\/pdf$/i;
export const multerDoctorFilesConfig = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
      const ext = extname(file.originalname) || '.jpg';
      const prefix = file.fieldname === 'medicalLicenseDocument' ? 'license_' : '';
      cb(null, `${prefix}${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB per file
  fileFilter: (_req, file, cb) => {
    if (allowedDoctorFiles.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only images (jpeg, png, gif, webp) or PDF allowed'), false);
    }
  },
};

// Chat: image or file (for IMAGE/FILE message types)
const allowedChatFiles = /^image\/(jpeg|jpg|png|gif|webp)$|^application\/pdf$/i;
export const multerChatMessageFileConfig = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, uploadsDir);
    },
    filename: (_req, file, cb) => {
      const ext = extname(file.originalname) || '.jpg';
      cb(null, `chat_${randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (_req, file, cb) => {
    if (allowedChatFiles.test(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only images or PDF allowed for chat'), false);
    }
  },
};
