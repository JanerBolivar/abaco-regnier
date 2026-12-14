import { Router } from 'express';
import { z } from 'zod';
import * as authController from '../controllers/auth.controller';
import { requireAuth } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const router = Router();

const loginSchema = z.object({
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(1, 'La contraseña es requerida'),
});

router.post('/login', validate({ body: loginSchema }), authController.loginLocal);
router.get('/microsoft', authController.microsoftRedirect);
router.get('/microsoft/callback', authController.microsoftCallback);
router.get('/me', requireAuth, authController.me);
router.post('/logout', authController.logout);

export default router;
