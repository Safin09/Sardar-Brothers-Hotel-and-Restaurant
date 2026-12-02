import fs from "fs";
import path from "path";
import multer from "multer";
import crypto from "crypto";

export const UPLOADS_ROOT = path.resolve(process.cwd(), "uploads");
export const FOOD_ITEMS_DIR = path.join(UPLOADS_ROOT, "food-items");
export const MENU_DIR = path.join(UPLOADS_ROOT, "menu");
export const LOGO_DIR = path.join(UPLOADS_ROOT, "logo");
export const TEMP_DIR = path.join(UPLOADS_ROOT, "tmp");

export function ensureUploadDirs(): void {
  for (const dir of [UPLOADS_ROOT, FOOD_ITEMS_DIR, MENU_DIR, LOGO_DIR, TEMP_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

function createDiskStorage(targetDir: string) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDirs();
      cb(null, targetDir);
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const unique = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}`;
      cb(null, `${unique}${ext}`);
    },
  });
}

const IMAGE_MIMES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

const MENU_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
]);

export const uploadFoodImage = multer({
  storage: createDiskStorage(FOOD_ITEMS_DIR),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (IMAGE_MIMES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("INVALID_IMAGE_TYPE"));
    }
  },
});

export const uploadMenuFile = multer({
  storage: createDiskStorage(MENU_DIR),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (MENU_MIMES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error("INVALID_MENU_FILE_TYPE"));
    }
  },
});

export const uploadLogoImage = multer({
  storage: createDiskStorage(LOGO_DIR),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (
      IMAGE_MIMES.has(file.mimetype.toLowerCase()) ||
      file.mimetype.toLowerCase() === "image/svg+xml"
    ) {
      cb(null, true);
    } else {
      cb(new Error("INVALID_IMAGE_TYPE"));
    }
  },
});

export const uploadBackupFile = multer({
  storage: createDiskStorage(TEMP_DIR),
  limits: { fileSize: 100 * 1024 * 1024 },
});

export function removeUploadedFileByUrl(fileUrl: string | null | undefined): void {
  if (!fileUrl || !fileUrl.startsWith("/uploads/")) return;
  const rel = fileUrl.replace(/^\/uploads\//, "");
  const fullPath = path.resolve(UPLOADS_ROOT, rel);
  if (!fullPath.startsWith(UPLOADS_ROOT)) return;
  try {
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  } catch {
    // Best-effort cleanup
  }
}
