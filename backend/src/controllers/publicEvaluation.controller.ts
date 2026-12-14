import { NextFunction, Request, Response } from 'express';
import * as publicEvalService from '../services/publicEvaluation.service';

export async function getPublicEvaluation(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const data = await publicEvalService.getPublicEvaluation(String(req.params.token));
    res.status(200).json(data);
  } catch (error) {
    next(error);
  }
}

export async function saveProgress(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await publicEvalService.saveProgress(
      String(req.params.token),
      req.body.responses,
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}

export async function submitEvaluation(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const result = await publicEvalService.submitEvaluation(
      String(req.params.token),
      req.body.responses,
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
