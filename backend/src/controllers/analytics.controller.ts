import { NextFunction, Request, Response } from 'express';
import { ExpertSector } from '@prisma/client';
import * as analyticsService from '../services/analytics.service';
import { generateRoundPdfReport } from '../services/pdfReport.service';

export async function getRoundOverview(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const sector = req.query.sector as ExpertSector | undefined;
    const data = await analyticsService.getRoundOverview(
      String(req.params.id),
      sector,
    );
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function getRoundMatrices(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const sector = req.query.sector as ExpertSector | undefined;
    const data = await analyticsService.getRoundMatrices(
      String(req.params.id),
      sector,
    );
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function getHistoricalAnalytics(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const rawIds = String(req.query.roundIds ?? '');
    const roundIds = rawIds
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const sector = req.query.sector as ExpertSector | undefined;

    const data = await analyticsService.getHistoricalAnalytics(roundIds, sector);
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function updateScatterSelection(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const selectedIds = await analyticsService.updateScatterSelection(
      String(req.params.id),
      req.body.selectedIds,
    );
    res.status(200).json({ selectedScatterIds: selectedIds });
  } catch (error) {
    next(error);
  }
}

export async function downloadRoundPdf(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const sector = req.query.sector as ExpertSector | undefined;
    const { buffer, filename } = await generateRoundPdfReport(
      String(req.params.id),
      sector,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(buffer);
  } catch (error) {
    next(error);
  }
}
