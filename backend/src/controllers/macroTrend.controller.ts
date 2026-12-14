import { NextFunction, Request, Response } from 'express';
import * as macroTrendService from '../services/macroTrend.service';

export async function listMacroTrends(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const includeInactive = req.query.includeInactive !== 'false';
    const macroTrends = await macroTrendService.listMacroTrends(includeInactive);
    res.status(200).json({ macroTrends });
  } catch (error) {
    next(error);
  }
}

export async function createMacroTrend(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const macroTrend = await macroTrendService.createMacroTrend(req.body);
    res.status(201).json({ macroTrend });
  } catch (error) {
    next(error);
  }
}

export async function updateMacroTrend(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const macroTrend = await macroTrendService.updateMacroTrend(String(req.params.id), req.body);
    res.status(200).json({ macroTrend });
  } catch (error) {
    next(error);
  }
}

export async function reorderMacroTrends(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { orderedIds } = req.body as { orderedIds: string[] };
    const macroTrends = await macroTrendService.reorderMacroTrends(orderedIds);
    res.status(200).json({ macroTrends });
  } catch (error) {
    next(error);
  }
}
