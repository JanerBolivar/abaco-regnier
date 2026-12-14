import bcrypt from 'bcryptjs';
import { AuthProvider, Role, UserStatus } from '@prisma/client';
import { env } from '../config/env';
import { getMsalClient, MICROSOFT_SCOPES } from '../config/microsoft';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

interface SessionMetadata {
  userAgent?: string;
  ipAddress?: string;
}

export async function createSession(userId: string, meta: SessionMetadata) {
  const expiresAt = new Date(Date.now() + env.SESSION_TTL_HOURS * 60 * 60 * 1000);
  return prisma.session.create({
    data: {
      userId,
      expiresAt,
      userAgent: meta.userAgent,
      ipAddress: meta.ipAddress,
    },
  });
}

export async function loginLocal(
  email: string,
  password: string,
  meta: SessionMetadata,
) {
  const normalizedEmail = email.trim().toLowerCase();
  const user = await prisma.user.findUnique({
    where: { email: normalizedEmail },
  });

  if (!user || !user.passwordHash) {
    throw new AppError('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');
  }

  const isValid = await bcrypt.compare(password, user.passwordHash);
  if (!isValid) {
    throw new AppError('Credenciales inválidas', 401, 'INVALID_CREDENTIALS');
  }

  if (user.status !== UserStatus.ACTIVE) {
    throw new AppError(
      'Tu cuenta está pendiente de activación por un administrador.',
      403,
      'ACCOUNT_INACTIVE',
    );
  }

  const session = await createSession(user.id, meta);

  return {
    session,
    user: {
      id: user.id,
      fullName: user.fullName,
      email: user.email,
      role: user.role,
      status: user.status,
      authProvider: user.authProvider,
    },
  };
}

export async function getMicrosoftAuthUrl(): Promise<string> {
  const msalClient = getMsalClient();
  return msalClient.getAuthCodeUrl({
    scopes: MICROSOFT_SCOPES,
    redirectUri: env.MICROSOFT_REDIRECT_URI,
    prompt: 'select_account',
  });
}

interface MicrosoftTokenClaims {
  oid?: string;
  sub?: string;
  preferred_username?: string;
  email?: string;
  name?: string;
}

export async function handleMicrosoftCallback(
  code: string,
  meta: SessionMetadata,
): Promise<{ status: 'authenticated'; sessionId: string } | { status: 'pending_approval' }> {
  const msalClient = getMsalClient();
  const tokenResponse = await msalClient.acquireTokenByCode({
    code,
    scopes: MICROSOFT_SCOPES,
    redirectUri: env.MICROSOFT_REDIRECT_URI,
  });

  const claims = (tokenResponse.idTokenClaims ?? {}) as MicrosoftTokenClaims;
  const account = tokenResponse.account;

  const microsoftId = claims.oid ?? claims.sub ?? account?.homeAccountId;
  const rawEmail = claims.email ?? claims.preferred_username ?? account?.username;
  const fullName = claims.name ?? account?.name ?? rawEmail ?? 'Usuario Microsoft';

  if (!microsoftId || !rawEmail) {
    throw new AppError(
      'No se pudo obtener el correo o identificador de Microsoft',
      400,
      'MICROSOFT_PROFILE_INCOMPLETE',
    );
  }

  const email = rawEmail.trim().toLowerCase();
  const isAdminEmail = env.adminEmails.has(email);

  let user = await prisma.user.findFirst({
    where: {
      OR: [{ microsoftId }, { email }],
    },
  });

  if (user) {
    const nextAuthProvider =
      user.authProvider === AuthProvider.LOCAL ? AuthProvider.BOTH : user.authProvider;

    user = await prisma.user.update({
      where: { id: user.id },
      data: {
        microsoftId: user.microsoftId ?? microsoftId,
        fullName: user.fullName || fullName,
        authProvider: nextAuthProvider,
        ...(isAdminEmail ? { role: Role.ADMIN, status: UserStatus.ACTIVE } : {}),
      },
    });
  } else {
    user = await prisma.user.create({
      data: {
        fullName,
        email,
        microsoftId,
        authProvider: AuthProvider.MICROSOFT,
        role: isAdminEmail ? Role.ADMIN : Role.USER,
        status: isAdminEmail ? UserStatus.ACTIVE : UserStatus.INACTIVE,
      },
    });
  }

  if (user.status !== UserStatus.ACTIVE) {
    return { status: 'pending_approval' };
  }

  const session = await createSession(user.id, meta);
  return { status: 'authenticated', sessionId: session.id };
}

export async function logout(sessionId?: string): Promise<void> {
  if (!sessionId) return;
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}
