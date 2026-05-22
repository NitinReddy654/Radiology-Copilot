import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { logger } from '../utils/logger.js';
import { ApiError } from './errorHandler.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser;
}

const JWT_SECRET = process.env.JWT_SECRET || 'development-secret-change-me';
const JWT_EXPIRES_IN = (process.env.JWT_EXPIRES_IN ?? '7d') as jwt.SignOptions['expiresIn'];

// Demo user for development - in production, this would come from the JWT
const DEMO_USER: AuthenticatedUser = {
  id: 'demo-user-id',
  email: 'reviewer@example.local',
  name: 'Clinical Reviewer',
  role: 'RADIOLOGIST',
};

export function authMiddleware(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  try {
    const authHeader = req.headers.authorization;

    // In development mode, allow requests without auth by using demo user
    if (process.env.NODE_ENV === 'development') {
      if (!authHeader) {
        req.user = DEMO_USER;
        logger.debug('Using demo user for unauthenticated request');
        next();
        return;
      }
    }

    if (!authHeader) {
      throw ApiError.unauthorized('No authorization header provided');
    }

    const parts = authHeader.split(' ');

    if (parts.length !== 2 || parts[0] !== 'Bearer') {
      throw ApiError.unauthorized('Invalid authorization header format');
    }

    const token = parts[1];

    // Verify JWT token
    const decoded = jwt.verify(token, JWT_SECRET) as AuthenticatedUser;

    req.user = {
      id: decoded.id,
      email: decoded.email,
      name: decoded.name,
      role: decoded.role,
    };

    next();
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      next(ApiError.unauthorized('Invalid token'));
      return;
    }
    if (error instanceof jwt.TokenExpiredError) {
      next(ApiError.unauthorized('Token expired'));
      return;
    }
    next(error);
  }
}

// Helper to generate tokens (for testing and seed scripts)
export function generateToken(
  user: AuthenticatedUser,
  expiresIn: jwt.SignOptions['expiresIn'] = JWT_EXPIRES_IN
): string {
  return jwt.sign(user, JWT_SECRET, { expiresIn });
}

// Role-based authorization middleware
export function requireRole(...allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(ApiError.unauthorized());
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(ApiError.forbidden('Insufficient permissions'));
      return;
    }

    next();
  };
}
