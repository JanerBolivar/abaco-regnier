/**
 * Middlewares de autenticación por cookie HttpOnly y autorización basada en roles.
 * Capa: Middleware (Backend MVC).
 */
import { NextFunction, Request, Response } from 'express';
import { Role, UserStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

export interface AuthenticatedUser {
  id: string;
  fullName: string;
  email: string;
  role: Role;
  status: UserStatus;
  authProvider: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      sessionId?: string;
    }
  }
}

function clearSessionCookie(res: Response): void {
  res.clearCookie(env.SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  });
}

/**
 * Valida la sesión activa del usuario a partir de la cookie HTTP, verifica su vigencia
 * y comprueba que la cuenta permanezca en estado ACTIVE.
 *
 * @param req - Solicitud HTTP entrante.
 * @param res - Respuesta HTTP.
 * @param next - Función de continuación de Express.
 * @throws {AppError} 401 si no existe sesión o expiró; 403 si la cuenta está inactiva.
 */
export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const sessionId = req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined;

    if (!sessionId) {
      throw new AppError('No autenticado', 401, 'UNAUTHENTICATED');
    }

    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });

    if (!session) {
      clearSessionCookie(res);
      throw new AppError('Sesión inválida', 401, 'INVALID_SESSION');
    }

    if (session.expiresAt <= new Date()) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      clearSessionCookie(res);
      throw new AppError('La sesión ha expirado', 401, 'SESSION_EXPIRED');
    }

    if (session.user.status !== UserStatus.ACTIVE) {
      await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
      clearSessionCookie(res);
      throw new AppError(
        'Tu cuenta está inactiva. Contacta a un administrador.',
        403,
        'ACCOUNT_INACTIVE',
      );
    }

    req.sessionId = session.id;
    req.user = {
      id: session.user.id,
      fullName: session.user.fullName,
      email: session.user.email,
      role: session.user.role,
      status: session.user.status,
      authProvider: session.user.authProvider,
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Restringe el acceso a una ruta verificando que el usuario autenticado posea alguno de los roles permitidos.
 *
 * @param allowedRoles - Lista de roles autorizados para ejecutar el endpoint.
 * @returns Middleware de Express que valida el rol del usuario.
 */
export function requireRole(...allowedRoles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError('No autenticado', 401, 'UNAUTHENTICATED'));
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError('No tienes permisos para realizar esta acción', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
}
