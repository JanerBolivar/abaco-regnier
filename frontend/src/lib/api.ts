/**
 * Cliente HTTP configurado con Axios y credenciales por cookie para comunicarse con la API.
 * Capa: Utilidad / Servicio HTTP (Frontend).
 */
import axios from 'axios';

export const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

/**
 * Extrae un mensaje de error legible desde una excepción de Axios o Error estándar.
 *
 * @param error - Excepción capturada en una petición HTTP.
 * @param fallback - Mensaje por defecto si no se encuentra detalle en la respuesta.
 * @returns Mensaje de error formateado para mostrar al usuario.
 */
export function getErrorMessage(error: unknown, fallback = 'Ocurrió un error inesperado'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message) return data.message;
  }
  if (error instanceof Error) return error.message;
  return fallback;
}
