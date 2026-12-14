import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { env } from './config/env';
import { errorHandler } from './middlewares/errorHandler';
import { requestLogger } from './middlewares/requestLogger';
import analyticsRoutes from './routes/analytics.routes';
import authRoutes from './routes/auth.routes';
import macroTrendRoutes from './routes/macroTrend.routes';
import publicEvaluationRoutes from './routes/publicEvaluation.routes';
import roundRoutes from './routes/round.routes';
import trendRoutes from './routes/trend.routes';
import userRoutes from './routes/user.routes';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
  }),
);
app.use(express.json());
app.use(cookieParser());
app.use(requestLogger);

app.get('/api/health', (_req, res) => {
  res.status(200).json({ status: 'ok', service: 'prisma-by-gema-backend' });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/macro-trends', macroTrendRoutes);
app.use('/api/trends', trendRoutes);
app.use('/api/rounds', roundRoutes);
app.use('/api/public/evaluate', publicEvaluationRoutes);
app.use('/api', analyticsRoutes);

app.use((_req, res) => {
  res.status(404).json({ message: 'Ruta no encontrada' });
});

app.use(errorHandler);

export default app;
