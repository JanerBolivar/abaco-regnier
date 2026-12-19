import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import * as macroTrendController from '../controllers/macroTrend.controller';
import { requireAuth, requireRole } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(requireAuth);

const createSchema = z.object({
  name: z.string().min(2, 'El nombre es requerido'),
  description: z.string().trim().min(1, 'La descripción es requerida'),
  order: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const updateSchema = z.object({
  name: z.string().min(2).optional(),
  description: z.string().trim().min(1, 'La descripción es requerida').optional(),
  order: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const reorderSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
});

const idParamSchema = z.object({
  id: z.string().uuid('ID inválido'),
});

router.get('/', macroTrendController.listMacroTrends);
router.post(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  validate({ body: createSchema }),
  macroTrendController.createMacroTrend,
);
router.patch(
  '/reorder',
  requireRole(Role.ADMIN, Role.TEACHER),
  validate({ body: reorderSchema }),
  macroTrendController.reorderMacroTrends,
);
router.patch(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  validate({ params: idParamSchema, body: updateSchema }),
  macroTrendController.updateMacroTrend,
);

export default router;
