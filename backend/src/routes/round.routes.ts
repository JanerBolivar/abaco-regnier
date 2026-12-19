import { Router } from 'express';
import { ExpertSector, Role, RoundStatus } from '@prisma/client';
import { z } from 'zod';
import * as roundController from '../controllers/round.controller';
import { requireAuth, requireRole } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(requireAuth, requireRole(Role.ADMIN, Role.TEACHER));

const idParam = z.object({ id: z.string().uuid() });
const macroParams = z.object({ id: z.string().uuid(), macroId: z.string().uuid() });
const trendParams = z.object({ id: z.string().uuid(), trendId: z.string().uuid() });
const expertParams = z.object({ id: z.string().uuid(), expertId: z.string().uuid() });

const createRoundSchema = z.object({
  title: z.string().min(2, 'El título es requerido'),
  objective: z.string().nullable().optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date(),
  loadBaseCatalog: z.boolean().optional(),
});

const updateRoundSchema = z.object({
  title: z.string().min(2).optional(),
  objective: z.string().nullable().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  status: z.nativeEnum(RoundStatus).optional(),
});

const macroBodySchema = z.object({
  name: z.string().min(2, 'El nombre es requerido'),
  description: z.string().trim().min(1, 'La descripción es requerida'),
  order: z.number().int().min(0).optional(),
});

const trendBodySchema = z.object({
  name: z.string().min(2, 'El nombre es requerido'),
  shortName: z.string().trim().min(1, 'El nombre corto es requerido'),
  description: z.string().nullable().optional(),
  order: z.number().int().min(0).optional(),
});

const singleExpertSchema = z.object({
  fullName: z.string().min(2, 'El nombre completo es requerido'),
  email: z.string().email('Correo electrónico inválido'),
  sector: z.nativeEnum(ExpertSector),
  position: z.string().nullable().optional(),
  experience: z.string().nullable().optional(),
});

const addExpertsBodySchema = z.union([
  singleExpertSchema,
  z.object({ experts: z.array(singleExpertSchema).min(1) }),
]);

const updateExpertSchema = singleExpertSchema.partial();

const sendInvitationsSchema = z.object({
  expertId: z.string().uuid().optional(),
});

router.get('/', roundController.listRounds);
router.post('/', validate({ body: createRoundSchema }), roundController.createRound);
router.get('/:id', validate({ params: idParam }), roundController.getRoundById);
router.patch(
  '/:id',
  validate({ params: idParam, body: updateRoundSchema }),
  roundController.updateRound,
);
router.delete(
  '/:id',
  validate({ params: idParam }),
  roundController.deleteRound,
);

// Round instrument customization (DRAFT only)
router.post(
  '/:id/macro-trends',
  validate({ params: idParam, body: macroBodySchema }),
  roundController.addRoundMacroTrend,
);
router.patch(
  '/:id/macro-trends/:macroId',
  validate({ params: macroParams, body: macroBodySchema.partial() }),
  roundController.updateRoundMacroTrend,
);
router.delete(
  '/:id/macro-trends/:macroId',
  validate({ params: macroParams }),
  roundController.deleteRoundMacroTrend,
);

router.post(
  '/:id/macro-trends/:macroId/trends',
  validate({ params: macroParams, body: trendBodySchema }),
  roundController.addRoundTrend,
);
router.patch(
  '/:id/trends/:trendId',
  validate({ params: trendParams, body: trendBodySchema.partial() }),
  roundController.updateRoundTrend,
);
router.delete(
  '/:id/trends/:trendId',
  validate({ params: trendParams }),
  roundController.deleteRoundTrend,
);

// Experts & invitations
router.post(
  '/:id/experts',
  validate({ params: idParam, body: addExpertsBodySchema }),
  roundController.addExperts,
);
router.patch(
  '/:id/experts/:expertId',
  validate({ params: expertParams, body: updateExpertSchema }),
  roundController.updateExpert,
);
router.delete(
  '/:id/experts/:expertId',
  validate({ params: expertParams }),
  roundController.deleteExpert,
);
router.post(
  '/:id/experts/send-invitations',
  validate({ params: idParam, body: sendInvitationsSchema }),
  roundController.sendInvitations,
);

export default router;
