import {
  InvitationStatus,
  RegnierRating,
  RoundStatus,
  ScaleLevel,
} from '@prisma/client';
import { prisma } from '../config/prisma';
import { AppError } from '../utils/appError';

async function loadInvitationAndValidate(token: string) {
  const invitation = await prisma.expertInvitation.findUnique({
    where: { token },
    include: {
      round: {
        include: {
          roundMacroTrends: {
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
            include: {
              roundTrends: {
                orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
              },
            },
          },
        },
      },
      responses: true,
    },
  });

  if (!invitation) {
    throw new AppError('Enlace de evaluación inválido', 404, 'INVALID_TOKEN');
  }

  const now = new Date();
  const { round } = invitation;

  if (round.status === RoundStatus.CLOSED || now > round.endDate) {
    throw new AppError(
      'Esta ronda de evaluación ya se encuentra cerrada.',
      403,
      'ROUND_CLOSED',
    );
  }

  if (round.status !== RoundStatus.ACTIVE || now < round.startDate) {
    throw new AppError(
      'Esta ronda de evaluación aún no está disponible.',
      403,
      'ROUND_NOT_STARTED',
    );
  }

  if (invitation.status === InvitationStatus.COMPLETED) {
    throw new AppError(
      'Ya has completado y enviado tu evaluación para esta ronda.',
      409,
      'ALREADY_COMPLETED',
    );
  }

  return invitation;
}

export async function getPublicEvaluation(token: string) {
  const invitation = await loadInvitationAndValidate(token);

  return {
    expert: {
      fullName: invitation.fullName,
      sector: invitation.sector,
      status: invitation.status,
    },
    round: {
      id: invitation.round.id,
      title: invitation.round.title,
      objective: invitation.round.objective,
      startDate: invitation.round.startDate,
      endDate: invitation.round.endDate,
      macroTrends: invitation.round.roundMacroTrends,
    },
    responses: invitation.responses,
  };
}

export interface EvaluationResponseItem {
  roundTrendId: string;
  rating: RegnierRating;
  importance: ScaleLevel;
  governability: ScaleLevel;
}

export async function saveProgress(token: string, items: EvaluationResponseItem[]) {
  const invitation = await loadInvitationAndValidate(token);

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.evaluationResponse.upsert({
        where: {
          invitationId_roundTrendId: {
            invitationId: invitation.id,
            roundTrendId: item.roundTrendId,
          },
        },
        update: {
          rating: item.rating,
          importance: item.importance,
          governability: item.governability,
        },
        create: {
          invitationId: invitation.id,
          roundTrendId: item.roundTrendId,
          rating: item.rating,
          importance: item.importance,
          governability: item.governability,
        },
      });
    }

    if (invitation.status === InvitationStatus.PENDING) {
      await tx.expertInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.IN_PROGRESS },
      });
    }
  });

  return { message: 'Progreso guardado correctamente' };
}

export async function submitEvaluation(
  token: string,
  items: EvaluationResponseItem[],
) {
  const invitation = await loadInvitationAndValidate(token);

  const allTrendIds = invitation.round.roundMacroTrends.flatMap((m) =>
    m.roundTrends.map((t) => t.id),
  );

  const itemMap = new Map(items.map((i) => [i.roundTrendId, i]));
  const missing = allTrendIds.filter((id) => !itemMap.has(id));

  if (missing.length > 0) {
    throw new AppError(
      `Faltan ${missing.length} tendencias por calificar antes de enviar la evaluación final.`,
      400,
      'INCOMPLETE_EVALUATION',
    );
  }

  await prisma.$transaction(async (tx) => {
    for (const item of items) {
      await tx.evaluationResponse.upsert({
        where: {
          invitationId_roundTrendId: {
            invitationId: invitation.id,
            roundTrendId: item.roundTrendId,
          },
        },
        update: {
          rating: item.rating,
          importance: item.importance,
          governability: item.governability,
        },
        create: {
          invitationId: invitation.id,
          roundTrendId: item.roundTrendId,
          rating: item.rating,
          importance: item.importance,
          governability: item.governability,
        },
      });
    }

    await tx.expertInvitation.update({
      where: { id: invitation.id },
      data: {
        status: InvitationStatus.COMPLETED,
        completedAt: new Date(),
      },
    });
  });

  return { message: 'Evaluación enviada exitosamente' };
}
