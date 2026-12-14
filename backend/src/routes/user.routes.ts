import { Router } from 'express';
import { Role, UserStatus } from '@prisma/client';
import { z } from 'zod';
import * as userController from '../controllers/user.controller';
import { requireAuth, requireRole } from '../middlewares/auth';
import { validate } from '../middlewares/validate';

const router = Router();

router.use(requireAuth, requireRole(Role.ADMIN));

const listQuerySchema = z.object({
  search: z.string().optional(),
  role: z.nativeEnum(Role).optional(),
  status: z.nativeEnum(UserStatus).optional(),
});

const createUserSchema = z.object({
  fullName: z.string().min(2, 'El nombre completo es requerido'),
  email: z.string().email('Correo electrónico inválido'),
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
  role: z.nativeEnum(Role).default(Role.USER),
  status: z.nativeEnum(UserStatus).default(UserStatus.ACTIVE),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).optional(),
  role: z.nativeEnum(Role).optional(),
  status: z.nativeEnum(UserStatus).optional(),
});

const resetPasswordSchema = z.object({
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres'),
});

const idParamSchema = z.object({
  id: z.string().uuid('ID de usuario inválido'),
});

router.get('/', validate({ query: listQuerySchema }), userController.listUsers);
router.post('/', validate({ body: createUserSchema }), userController.createUser);
router.patch(
  '/:id',
  validate({ params: idParamSchema, body: updateUserSchema }),
  userController.updateUser,
);
router.patch(
  '/:id/password',
  validate({ params: idParamSchema, body: resetPasswordSchema }),
  userController.resetPassword,
);

export default router;
