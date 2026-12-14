import { NextFunction, Request, Response } from 'express';
import { Role, UserStatus } from '@prisma/client';
import * as userService from '../services/user.service';

export async function listUsers(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { search, role, status } = req.query as {
      search?: string;
      role?: Role;
      status?: UserStatus;
    };

    const users = await userService.listUsers({ search, role, status });
    res.status(200).json({ users });
  } catch (error) {
    next(error);
  }
}

export async function createUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await userService.createLocalUser(req.body);
    res.status(201).json({ user });
  } catch (error) {
    next(error);
  }
}

export async function updateUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const user = await userService.updateUser(String(req.params.id), req.body);
    res.status(200).json({ user });
  } catch (error) {
    next(error);
  }
}

export async function resetPassword(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { password } = req.body as { password: string };
    const user = await userService.resetUserPassword(String(req.params.id), password);
    res.status(200).json({ user, message: 'Contraseña actualizada correctamente' });
  } catch (error) {
    next(error);
  }
}
