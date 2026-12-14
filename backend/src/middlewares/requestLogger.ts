/**
 * Middleware de registro (logging) de peticiones HTTP para monitoreo y auditoría.
 * Capa: Middleware (Backend MVC).
 */
import { NextFunction, Request, Response } from 'express';

/**
 * Registra en la salida estándar cada petición HTTP procesada, incluyendo
 * método, ruta, código de estado, duración en milisegundos e IP/usuario.
 *
 * @param req - Solicitud HTTP entrante.
 * @param res - Respuesta HTTP.
 * @param next - Función de continuación de Express.
 */
export function requestLogger(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const start = Date.now();

  res.on('finish', () => {
    const durationMs = Date.now() - start;
    const timestamp = new Date().toISOString();
    const userLabel = req.user?.email ?? 'anonimo';
    const ip = req.ip ?? req.socket.remoteAddress ?? '-';

    console.log(
      `[${timestamp}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${durationMs}ms) | user=${userLabel} | ip=${ip}`,
    );
  });

  next();
}
