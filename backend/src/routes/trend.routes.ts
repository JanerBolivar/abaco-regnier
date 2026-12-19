import { Router } from 'express';
import { Role } from '@prisma/client';
import { z } from 'zod';
import * as trendController from '../controllers/trend.controller';
import { requireAuth, requireRole } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(requireAuth);

const createSchema = z.object({
  macroTrendId: z.string().uuid('ID de macrotendencia inválido'),
  name: z.string().min(2, 'El nombre es requerido'),
  shortName: z.string().trim().min(1, 'El nombre corto es requerido'),
  description: z.string().nullable().optional(),
  order: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const updateSchema = z.object({
  macroTrendId: z.string().uuid().optional(),
  name: z.string().min(2).optional(),
  shortName: z.string().trim().min(1, 'El nombre corto es requerido').optional(),
  description: z.string().nullable().optional(),
  order: z.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const reorderSchema = z.object({
  orderedIds: z.array(z.string().uuid()).min(1),
});

const idParamSchema = z.object({
  id: z.string().uuid('ID inválido'),
});

router.get('/', trendController.listTrends);
router.post(
  '/',
  requireRole(Role.ADMIN, Role.TEACHER),
  validate({ body: createSchema }),
  trendController.createTrend,
);
router.patch(
  '/reorder',
  requireRole(Role.ADMIN, Role.TEACHER),
  validate({ body: reorderSchema }),
  trendController.reorderTrends,
);
router.patch(
  '/:id',
  requireRole(Role.ADMIN, Role.TEACHER),
  validate({ params: idParamSchema, body: updateSchema }),
  trendController.updateTrend,
);

export default router;
