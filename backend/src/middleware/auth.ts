import type { Request, Response, NextFunction } from 'express';
import { extractBearer, verifyAccessToken, type TokenPayload } from './security';

export interface AuthedRequest extends Request {
  auth?: TokenPayload;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const payload = verifyAccessToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.auth = payload;
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  requireAuth(req, res, () => {
    if (req.auth?.role !== 'ADMIN') {
      res.status(403).json({ error: 'Administrator access required.' });
      return;
    }
    next();
  });
}
