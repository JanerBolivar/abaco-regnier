import { NextFunction, Request, Response } from 'express';
import * as trendService from '../services/trend.service';

export async function listTrends(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const macroTrendId = req.query.macroTrendId as string | undefined;
    const includeInactive = req.query.includeInactive !== 'false';
    const trends = await trendService.listTrends(macroTrendId, includeInactive);
    res.status(200).json({ trends });
  } catch (error) {
    next(error);
  }
}

export async function createTrend(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trend = await trendService.createTrend(req.body);
    res.status(201).json({ trend });
  } catch (error) {
    next(error);
  }
}

export async function updateTrend(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const trend = await trendService.updateTrend(String(req.params.id), req.body);
    res.status(200).json({ trend });
  } catch (error) {
    next(error);
  }
}

export async function reorderTrends(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const { orderedIds } = req.body as { orderedIds: string[] };
    const trends = await trendService.reorderTrends(orderedIds);
    res.status(200).json({ trends });
  } catch (error) {
    next(error);
  }
}
