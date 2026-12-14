import { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import * as authService from '../services/auth.service';

function setSessionCookie(res: Response, sessionId: string): void {
  res.cookie(env.SESSION_COOKIE_NAME, sessionId, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    maxAge: env.SESSION_TTL_HOURS * 60 * 60 * 1000,
    path: '/',
  });
}

export async function loginLocal(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { email, password } = req.body as { email: string; password: string };
    const result = await authService.loginLocal(email, password, {
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    });

    setSessionCookie(res, result.session.id);
    res.status(200).json({ user: result.user });
  } catch (error) {
    next(error);
  }
}

export async function microsoftRedirect(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const url = await authService.getMicrosoftAuthUrl();
    res.redirect(url);
  } catch (error) {
    next(error);
  }
}

export async function microsoftCallback(
  req: Request,
  res: Response,
): Promise<void> {
  try {
    const code = req.query.code as string | undefined;
    if (!code) {
      res.redirect(`${env.FRONTEND_URL}/login?error=microsoft_missing_code`);
      return;
    }

    const result = await authService.handleMicrosoftCallback(code, {
      userAgent: req.get('user-agent'),
      ipAddress: req.ip,
    });

    if (result.status === 'pending_approval') {
      res.redirect(`${env.FRONTEND_URL}/login?status=pending_approval`);
      return;
    }

    setSessionCookie(res, result.sessionId);
    res.redirect(`${env.FRONTEND_URL}/catalog`);
  } catch (error) {
    console.error('Microsoft OAuth callback error:', error);
    res.redirect(`${env.FRONTEND_URL}/login?error=microsoft_auth_failed`);
  }
}

export async function me(req: Request, res: Response): Promise<void> {
  res.status(200).json({ user: req.user });
}

export async function logout(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const sessionId =
      req.sessionId ?? (req.cookies?.[env.SESSION_COOKIE_NAME] as string | undefined);
    await authService.logout(sessionId);

    res.clearCookie(env.SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.isProduction,
      path: '/',
    });

    res.status(200).json({ message: 'Sesión cerrada correctamente' });
  } catch (error) {
    next(error);
  }
}
