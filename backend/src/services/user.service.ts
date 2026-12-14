import bcrypt from 'bcryptjs';
import { AuthProvider, Prisma, Role, UserStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

export interface ListUsersFilters {
  search?: string;
  role?: Role;
  status?: UserStatus;
}

const userSelect = {
  id: true,
  fullName: true,
  email: true,
  authProvider: true,
  role: true,
  status: true,
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.UserSelect;

export async function listUsers(filters: ListUsersFilters) {
  const where: Prisma.UserWhereInput = {};

  if (filters.search) {
    where.OR = [
      { fullName: { contains: filters.search, mode: 'insensitive' } },
      { email: { contains: filters.search, mode: 'insensitive' } },
    ];
  }

  if (filters.role) {
    where.role = filters.role;
  }

  if (filters.status) {
    where.status = filters.status;
  }

  return prisma.user.findMany({
    where,
    select: userSelect,
    orderBy: { createdAt: 'desc' },
  });
}

export interface CreateLocalUserInput {
  fullName: string;
  email: string;
  password: string;
  role: Role;
  status: UserStatus;
}

export async function createLocalUser(input: CreateLocalUserInput) {
  const email = input.email.trim().toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });

  if (existing) {
    throw new AppError('Ya existe un usuario con ese correo electrónico', 409, 'EMAIL_EXISTS');
  }

  const passwordHash = await bcrypt.hash(input.password, 12);

  return prisma.user.create({
    data: {
      fullName: input.fullName.trim(),
      email,
      passwordHash,
      authProvider: AuthProvider.LOCAL,
      role: input.role,
      status: input.status,
    },
    select: userSelect,
  });
}

export interface UpdateUserInput {
  fullName?: string;
  role?: Role;
  status?: UserStatus;
}

export async function updateUser(id: string, input: UpdateUserInput) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
  }

  const updated = await prisma.user.update({
    where: { id },
    data: {
      ...(input.fullName !== undefined ? { fullName: input.fullName.trim() } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
    select: userSelect,
  });

  if (input.status === UserStatus.INACTIVE) {
    await prisma.session.deleteMany({ where: { userId: id } });
  }

  return updated;
}

export async function resetUserPassword(id: string, newPassword: string) {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Usuario no encontrado', 404, 'USER_NOT_FOUND');
  }

  if (existing.authProvider === AuthProvider.MICROSOFT) {
    throw new AppError(
      'No se puede restablecer contraseña para cuentas exclusivas de Microsoft',
      400,
      'MICROSOFT_ONLY_ACCOUNT',
    );
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);

  return prisma.user.update({
    where: { id },
    data: { passwordHash },
    select: userSelect,
  });
}
