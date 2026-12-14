import { NextFunction, Request, Response } from 'express';
import * as roundService from '../services/round.service';

export async function listRounds(_req: Request, res: Response, next: NextFunction) {
  try {
    const rounds = await roundService.listRounds();
    res.status(200).json({ rounds });
  } catch (error) {
    next(error);
  }
}

export async function createRound(req: Request, res: Response, next: NextFunction) {
  try {
    const round = await roundService.createRound({
      ...req.body,
      createdById: req.user!.id,
    });
    res.status(201).json({ round });
  } catch (error) {
    next(error);
  }
}

export async function getRoundById(req: Request, res: Response, next: NextFunction) {
  try {
    const round = await roundService.getRoundById(String(req.params.id));
    res.status(200).json({ round });
  } catch (error) {
    next(error);
  }
}

export async function updateRound(req: Request, res: Response, next: NextFunction) {
  try {
    const round = await roundService.updateRound(String(req.params.id), req.body);
    res.status(200).json({ round });
  } catch (error) {
    next(error);
  }
}

export async function deleteRound(req: Request, res: Response, next: NextFunction) {
  try {
    await roundService.deleteRound(String(req.params.id));
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function addRoundMacroTrend(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const macroTrend = await roundService.addRoundMacroTrend(
      String(req.params.id),
      req.body,
    );
    res.status(201).json({ macroTrend });
  } catch (error) {
    next(error);
  }
}

export async function updateRoundMacroTrend(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const macroTrend = await roundService.updateRoundMacroTrend(
      String(req.params.id),
      String(req.params.macroId),
      req.body,
    );
    res.status(200).json({ macroTrend });
  } catch (error) {
    next(error);
  }
}

export async function deleteRoundMacroTrend(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await roundService.deleteRoundMacroTrend(
      String(req.params.id),
      String(req.params.macroId),
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function addRoundTrend(req: Request, res: Response, next: NextFunction) {
  try {
    const trend = await roundService.addRoundTrend(
      String(req.params.id),
      String(req.params.macroId),
      req.body,
    );
    res.status(201).json({ trend });
  } catch (error) {
    next(error);
  }
}

export async function updateRoundTrend(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const trend = await roundService.updateRoundTrend(
      String(req.params.id),
      String(req.params.trendId),
      req.body,
    );
    res.status(200).json({ trend });
  } catch (error) {
    next(error);
  }
}

export async function deleteRoundTrend(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    await roundService.deleteRoundTrend(
      String(req.params.id),
      String(req.params.trendId),
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function addExperts(req: Request, res: Response, next: NextFunction) {
  try {
    const expertsPayload = Array.isArray(req.body.experts)
      ? req.body.experts
      : [req.body];
    const experts = await roundService.addExperts(
      String(req.params.id),
      expertsPayload,
    );
    res.status(201).json({ experts });
  } catch (error) {
    next(error);
  }
}

export async function updateExpert(req: Request, res: Response, next: NextFunction) {
  try {
    const expert = await roundService.updateExpert(
      String(req.params.id),
      String(req.params.expertId),
      req.body,
    );
    res.status(200).json({ expert });
  } catch (error) {
    next(error);
  }
}

export async function deleteExpert(req: Request, res: Response, next: NextFunction) {
  try {
    await roundService.deleteExpert(
      String(req.params.id),
      String(req.params.expertId),
    );
    res.status(204).send();
  } catch (error) {
    next(error);
  }
}

export async function sendInvitations(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const expertId = req.body?.expertId as string | undefined;
    const result = await roundService.sendInvitations(
      String(req.params.id),
      expertId,
    );
    res.status(200).json(result);
  } catch (error) {
    next(error);
  }
}
