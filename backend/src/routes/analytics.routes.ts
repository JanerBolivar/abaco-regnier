import { Router } from 'express';
import { ExpertSector } from '@prisma/client';
import { z } from 'zod';
import * as analyticsController from '../controllers/analytics.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(requireAuth);

const idParam = z.object({ id: z.string().uuid() });
const sectorQuery = z.object({
  sector: z.nativeEnum(ExpertSector).optional(),
});

const historicalQuery = z.object({
  roundIds: z.string().min(1, 'roundIds es requerido'),
  sector: z.nativeEnum(ExpertSector).optional(),
});

const scatterSelectionBody = z.object({
  selectedIds: z.array(z.string().uuid()),
});

router.get(
  '/rounds/:id/analytics/overview',
  validate({ params: idParam, query: sectorQuery }),
  analyticsController.getRoundOverview,
);

router.get(
  '/rounds/:id/analytics/matrices',
  validate({ params: idParam, query: sectorQuery }),
  analyticsController.getRoundMatrices,
);

router.get(
  '/analytics/historical',
  validate({ query: historicalQuery }),
  analyticsController.getHistoricalAnalytics,
);

router.patch(
  '/rounds/:id/analytics/scatter-selection',
  validate({ params: idParam, body: scatterSelectionBody }),
  analyticsController.updateScatterSelection,
);

router.get(
  '/rounds/:id/analytics/report/pdf',
  validate({ params: idParam, query: sectorQuery }),
  analyticsController.downloadRoundPdf,
);

export default router;
