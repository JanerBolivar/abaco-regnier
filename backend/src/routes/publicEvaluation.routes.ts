import { Router } from 'express';
import { RegnierRating, ScaleLevel } from '@prisma/client';
import { z } from 'zod';
import * as publicEvalController from '../controllers/publicEvaluation.controller';
import { validate } from '../middlewares/validate';

const router = Router();

const tokenParam = z.object({
  token: z.string().min(10),
});

const responseItemSchema = z.object({
  roundTrendId: z.string().uuid(),
  rating: z.nativeEnum(RegnierRating),
  importance: z.nativeEnum(ScaleLevel),
  governability: z.nativeEnum(ScaleLevel),
});

const responsesBodySchema = z.object({
  responses: z.array(responseItemSchema),
});

router.get(
  '/:token',
  validate({ params: tokenParam }),
  publicEvalController.getPublicEvaluation,
);
router.put(
  '/:token/progress',
  validate({ params: tokenParam, body: responsesBodySchema }),
  publicEvalController.saveProgress,
);
router.post(
  '/:token/submit',
  validate({ params: tokenParam, body: responsesBodySchema }),
  publicEvalController.submitEvaluation,
);

export default router;
