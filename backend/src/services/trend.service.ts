import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

export async function listTrends(macroTrendId?: string, includeInactive = true) {
  return prisma.trend.findMany({
    where: {
      ...(macroTrendId ? { macroTrendId } : {}),
      ...(includeInactive ? {} : { isActive: true }),
    },
    orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    include: {
      macroTrend: {
        select: { id: true, name: true },
      },
    },
  });
}

export interface CreateTrendInput {
  macroTrendId: string;
  name: string;
  shortName?: string | null;
  description?: string | null;
  order?: number;
  isActive?: boolean;
}

export async function createTrend(input: CreateTrendInput) {
  const macroTrend = await prisma.macroTrend.findUnique({
    where: { id: input.macroTrendId },
  });
  if (!macroTrend) {
    throw new AppError('Macrotendencia no encontrada', 404, 'MACRO_TREND_NOT_FOUND');
  }

  return prisma.trend.create({
    data: {
      macroTrendId: input.macroTrendId,
      name: input.name.trim(),
      shortName: input.shortName?.trim() || null,
      description: input.description?.trim() || null,
      order: input.order ?? 0,
      isActive: input.isActive ?? true,
    },
  });
}

export interface UpdateTrendInput {
  macroTrendId?: string;
  name?: string;
  shortName?: string | null;
  description?: string | null;
  order?: number;
  isActive?: boolean;
}

export async function updateTrend(id: string, input: UpdateTrendInput) {
  const existing = await prisma.trend.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Tendencia no encontrada', 404, 'TREND_NOT_FOUND');
  }

  return prisma.trend.update({
    where: { id },
    data: {
      ...(input.macroTrendId !== undefined ? { macroTrendId: input.macroTrendId } : {}),
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.shortName !== undefined
        ? { shortName: input.shortName?.trim() || null }
        : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.order !== undefined ? { order: input.order } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
    },
  });
}

export async function reorderTrends(orderedIds: string[]) {
  await prisma.$transaction(
    orderedIds.map((id, index) =>
      prisma.trend.update({
        where: { id },
        data: { order: index + 1 },
      }),
    ),
  );
  return listTrends(undefined, true);
}
