import crypto from 'crypto';
import { ExpertSector, InvitationStatus, RoundStatus } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';
import { sendInvitationEmail } from './email.service';

export async function listRounds() {
  const rounds = await prisma.evaluationRound.findMany({
    orderBy: { createdAt: 'desc' },
    include: {
      createdBy: { select: { id: true, fullName: true } },
      roundMacroTrends: {
        select: {
          id: true,
          _count: { select: { roundTrends: true } },
        },
      },
      invitations: {
        select: { id: true, status: true },
      },
    },
  });

  return rounds.map((round) => {
    const macroTrendCount = round.roundMacroTrends.length;
    const trendCount = round.roundMacroTrends.reduce(
      (sum, m) => sum + m._count.roundTrends,
      0,
    );
    const totalExperts = round.invitations.length;
    const completedExperts = round.invitations.filter(
      (i) => i.status === InvitationStatus.COMPLETED,
    ).length;

    return {
      id: round.id,
      title: round.title,
      objective: round.objective,
      startDate: round.startDate,
      endDate: round.endDate,
      status: round.status,
      createdBy: round.createdBy,
      createdAt: round.createdAt,
      updatedAt: round.updatedAt,
      counts: {
        macroTrends: macroTrendCount,
        trends: trendCount,
        totalExperts,
        completedExperts,
      },
    };
  });
}

export interface CreateRoundInput {
  title: string;
  objective?: string | null;
  startDate: Date;
  endDate: Date;
  loadBaseCatalog?: boolean;
  createdById: string;
}

export async function createRound(input: CreateRoundInput) {
  if (input.endDate <= input.startDate) {
    throw new AppError(
      'La fecha de fin debe ser posterior a la fecha de inicio',
      400,
      'INVALID_DATE_RANGE',
    );
  }

  const loadBase = input.loadBaseCatalog ?? true;

  return prisma.$transaction(async (tx) => {
    const round = await tx.evaluationRound.create({
      data: {
        title: input.title.trim(),
        objective: input.objective?.trim() || null,
        startDate: input.startDate,
        endDate: input.endDate,
        status: RoundStatus.DRAFT,
        createdById: input.createdById,
      },
    });

    if (loadBase) {
      const baseMacros = await tx.macroTrend.findMany({
        where: { isActive: true },
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        include: {
          trends: {
            where: { isActive: true },
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          },
        },
      });

      for (const macro of baseMacros) {
        const roundMacro = await tx.roundMacroTrend.create({
          data: {
            roundId: round.id,
            sourceMacroTrendId: macro.id,
            name: macro.name,
            description: macro.description,
            order: macro.order,
          },
        });

        if (macro.trends.length > 0) {
          await tx.roundTrend.createMany({
            data: macro.trends.map((trend) => ({
              roundMacroTrendId: roundMacro.id,
              sourceTrendId: trend.id,
              name: trend.name,
              shortName: trend.shortName,
              description: trend.description,
              order: trend.order,
            })),
          });
        }
      }
    }

    return round;
  });
}

export async function getRoundById(id: string) {
  const round = await prisma.evaluationRound.findUnique({
    where: { id },
    include: {
      createdBy: { select: { id: true, fullName: true, email: true } },
      roundMacroTrends: {
        orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
        include: {
          roundTrends: {
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
          },
        },
      },
      invitations: {
        orderBy: [{ sector: 'asc' }, { createdAt: 'desc' }],
      },
    },
  });

  if (!round) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }

  return round;
}

export interface UpdateRoundInput {
  title?: string;
  objective?: string | null;
  startDate?: Date;
  endDate?: Date;
  status?: RoundStatus;
}

export async function updateRound(id: string, input: UpdateRoundInput) {
  const existing = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }

  const isReopening =
    existing.status === RoundStatus.CLOSED &&
    input.status !== undefined &&
    input.status !== RoundStatus.CLOSED;

  if (existing.status === RoundStatus.CLOSED && !isReopening) {
    throw new AppError(
      'No se puede editar una ronda cerrada. Debes reabrirla primero.',
      400,
      'ROUND_CLOSED',
    );
  }

  const nextStart = input.startDate ?? existing.startDate;
  const nextEnd = input.endDate ?? existing.endDate;
  if (nextEnd <= nextStart) {
    throw new AppError(
      'La fecha de fin debe ser posterior a la fecha de inicio',
      400,
      'INVALID_DATE_RANGE',
    );
  }

  return prisma.evaluationRound.update({
    where: { id },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.objective !== undefined
        ? { objective: input.objective?.trim() || null }
        : {}),
      ...(input.startDate !== undefined ? { startDate: input.startDate } : {}),
      ...(input.endDate !== undefined ? { endDate: input.endDate } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteRound(id: string) {
  const existing = await prisma.evaluationRound.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }

  await prisma.evaluationRound.delete({ where: { id } });
}

async function assertRoundDraft(roundId: string) {
  const round = await prisma.evaluationRound.findUnique({ where: { id: roundId } });
  if (!round) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }
  if (round.status !== RoundStatus.DRAFT) {
    throw new AppError(
      'Solo se puede modificar el instrumento mientras la ronda está en Borrador (DRAFT)',
      400,
      'ROUND_NOT_DRAFT',
    );
  }
  return round;
}

export async function addRoundMacroTrend(
  roundId: string,
  data: { name: string; description?: string | null; order?: number },
) {
  await assertRoundDraft(roundId);
  return prisma.roundMacroTrend.create({
    data: {
      roundId,
      name: data.name.trim(),
      description: data.description?.trim() || null,
      order: data.order ?? 0,
    },
    include: { roundTrends: true },
  });
}

export async function updateRoundMacroTrend(
  roundId: string,
  macroId: string,
  data: { name?: string; description?: string | null; order?: number },
) {
  await assertRoundDraft(roundId);
  const existing = await prisma.roundMacroTrend.findFirst({
    where: { id: macroId, roundId },
  });
  if (!existing) {
    throw new AppError('Macrotendencia de ronda no encontrada', 404);
  }
  return prisma.roundMacroTrend.update({
    where: { id: macroId },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.description !== undefined
        ? { description: data.description?.trim() || null }
        : {}),
      ...(data.order !== undefined ? { order: data.order } : {}),
    },
  });
}

export async function deleteRoundMacroTrend(roundId: string, macroId: string) {
  await assertRoundDraft(roundId);
  const existing = await prisma.roundMacroTrend.findFirst({
    where: { id: macroId, roundId },
  });
  if (!existing) {
    throw new AppError('Macrotendencia de ronda no encontrada', 404);
  }
  await prisma.roundMacroTrend.delete({ where: { id: macroId } });
}

export async function addRoundTrend(
  roundId: string,
  macroId: string,
  data: {
    name: string;
    shortName?: string | null;
    description?: string | null;
    order?: number;
  },
) {
  await assertRoundDraft(roundId);
  const macro = await prisma.roundMacroTrend.findFirst({
    where: { id: macroId, roundId },
  });
  if (!macro) {
    throw new AppError('Macrotendencia de ronda no encontrada', 404);
  }
  return prisma.roundTrend.create({
    data: {
      roundMacroTrendId: macroId,
      name: data.name.trim(),
      shortName: data.shortName?.trim() || null,
      description: data.description?.trim() || null,
      order: data.order ?? 0,
    },
  });
}

export async function updateRoundTrend(
  roundId: string,
  trendId: string,
  data: {
    name?: string;
    shortName?: string | null;
    description?: string | null;
    order?: number;
  },
) {
  await assertRoundDraft(roundId);
  const existing = await prisma.roundTrend.findFirst({
    where: { id: trendId, roundMacroTrend: { roundId } },
  });
  if (!existing) {
    throw new AppError('Tendencia de ronda no encontrada', 404);
  }
  return prisma.roundTrend.update({
    where: { id: trendId },
    data: {
      ...(data.name !== undefined ? { name: data.name.trim() } : {}),
      ...(data.shortName !== undefined
        ? { shortName: data.shortName?.trim() || null }
        : {}),
      ...(data.description !== undefined
        ? { description: data.description?.trim() || null }
        : {}),
      ...(data.order !== undefined ? { order: data.order } : {}),
    },
  });
}

export async function deleteRoundTrend(roundId: string, trendId: string) {
  await assertRoundDraft(roundId);
  const existing = await prisma.roundTrend.findFirst({
    where: { id: trendId, roundMacroTrend: { roundId } },
  });
  if (!existing) {
    throw new AppError('Tendencia de ronda no encontrada', 404);
  }
  await prisma.roundTrend.delete({ where: { id: trendId } });
}

export interface ExpertInput {
  fullName: string;
  email: string;
  sector: ExpertSector;
  position?: string | null;
  experience?: string | null;
}

export async function addExperts(roundId: string, experts: ExpertInput[]) {
  const round = await prisma.evaluationRound.findUnique({ where: { id: roundId } });
  if (!round) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }

  const created = [];
  for (const exp of experts) {
    const token = crypto.randomBytes(32).toString('hex');
    const invitation = await prisma.expertInvitation.create({
      data: {
        roundId,
        fullName: exp.fullName.trim(),
        email: exp.email.trim().toLowerCase(),
        sector: exp.sector,
        position: exp.position?.trim() || null,
        experience: exp.experience?.trim() || null,
        token,
      },
    });
    created.push(invitation);
  }

  return created;
}

export async function updateExpert(
  roundId: string,
  expertId: string,
  data: Partial<ExpertInput>,
) {
  const existing = await prisma.expertInvitation.findFirst({
    where: { id: expertId, roundId },
  });
  if (!existing) {
    throw new AppError('Invitación de experto no encontrada', 404);
  }
  if (existing.status === InvitationStatus.COMPLETED) {
    throw new AppError(
      'No se puede editar un experto que ya completó su evaluación',
      400,
    );
  }

  return prisma.expertInvitation.update({
    where: { id: expertId },
    data: {
      ...(data.fullName !== undefined ? { fullName: data.fullName.trim() } : {}),
      ...(data.email !== undefined ? { email: data.email.trim().toLowerCase() } : {}),
      ...(data.sector !== undefined ? { sector: data.sector } : {}),
      ...(data.position !== undefined ? { position: data.position?.trim() || null } : {}),
      ...(data.experience !== undefined
        ? { experience: data.experience?.trim() || null }
        : {}),
    },
  });
}

export async function deleteExpert(roundId: string, expertId: string) {
  const existing = await prisma.expertInvitation.findFirst({
    where: { id: expertId, roundId },
  });
  if (!existing) {
    throw new AppError('Invitación de experto no encontrada', 404);
  }
  if (existing.status === InvitationStatus.COMPLETED) {
    throw new AppError(
      'No se puede eliminar un experto que ya completó su evaluación',
      400,
    );
  }
  await prisma.expertInvitation.delete({ where: { id: expertId } });
}

export async function sendInvitations(roundId: string, expertId?: string) {
  const round = await prisma.evaluationRound.findUnique({ where: { id: roundId } });
  if (!round) {
    throw new AppError('Ronda de evaluación no encontrada', 404, 'ROUND_NOT_FOUND');
  }

  const invitations = await prisma.expertInvitation.findMany({
    where: {
      roundId,
      ...(expertId
        ? { id: expertId }
        : {
            emailSentAt: null,
            status: { in: [InvitationStatus.PENDING, InvitationStatus.IN_PROGRESS] },
          }),
    },
  });

  if (invitations.length === 0) {
    return { sentCount: 0, simulated: false };
  }

  let anySimulated = false;
  for (const inv of invitations) {
    const evaluationUrl = `${env.FRONTEND_URL}/evaluate/${inv.token}`;
    const result = await sendInvitationEmail({
      to: inv.email,
      expertName: inv.fullName,
      roundTitle: round.title,
      roundObjective: round.objective,
      endDate: round.endDate,
      evaluationUrl,
    });
    if (result.simulated) {
      anySimulated = true;
    }

    await prisma.expertInvitation.update({
      where: { id: inv.id },
      data: { emailSentAt: new Date() },
    });
  }

  return {
    sentCount: invitations.length,
    simulated: anySimulated,
  };
}
