import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

export async function listMacroTrends(includeInactive = true) {
  return prisma.macroTrend.findMany({
    where: includeInactive ? undefined : { isActive: true },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    include: {
      trends: {
        where: includeInactive ? undefined : { isActive: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });
}

export interface CreateMacroTrendInput {
  name: string;
  description?: string | null;
  order?: number;
  isActive?: boolean;
}

export async function createMacroTrend(input: CreateMacroTrendInput) {
  return prisma.macroTrend.create({
    data: {
      name: input.name.trim(),
      description: input.description?.trim() || null,
      order: input.order ?? 0,
      isActive: input.isActive ?? true,
    },
    include: { trends: true },
  });
}

export interface UpdateMacroTrendInput {
  name?: string;
  description?: string | null;
  order?: number;
  isActive?: boolean;
}

export async function updateMacroTrend(id: string, input: UpdateMacroTrendInput) {
  const existing = await prisma.macroTrend.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Macrotendencia no encontrada', 404, 'MACRO_TREND_NOT_FOUND');
  }

  return prisma.macroTrend.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
    include: {
      trends: {
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
      },
    },
  });
}

export async function reorderMacroTrends(orderedIds: string[]) {
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.macroTrend.update({
        where: { id },
        data: { order: index + 1 },
      }),
    ),
  );
  return listMacroTrends(true);
}
