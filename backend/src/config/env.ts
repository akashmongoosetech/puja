import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKEND_ROOT = path.resolve(__dirname, '../..');
export const WORKSPACE_ROOT = path.resolve(BACKEND_ROOT, '..');

export const ENV = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  IS_PROD: process.env.NODE_ENV === 'production',
  PORT: Number(process.env.PORT || 5000),
  FRONTEND_ORIGIN: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  DATA_DIR: process.env.DATA_DIR || path.resolve(WORKSPACE_ROOT, 'data'),
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || 'admin@mahakalseva.local').trim().toLowerCase(),
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD?.trim() || '',
};
