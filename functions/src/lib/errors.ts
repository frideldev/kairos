import { HttpsError, type FunctionsErrorCode } from 'firebase-functions/v2/https';
import type { ZodError } from 'zod';

export class AppError extends Error {
  readonly code: FunctionsErrorCode;
  readonly details?: unknown;

  constructor(code: FunctionsErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = 'AppError';
    this.code = code;
    this.details = details;
  }
}

export function zodErrorToHttpsError(error: ZodError): HttpsError {
  const summary = error.issues
    .map(issue => {
      const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
      return `${path}${issue.message}`;
    })
    .join('; ');
  return new HttpsError('invalid-argument', summary || 'Datos de entrada inválidos');
}

export function toHttpsError(error: unknown, fallbackMessage = 'Error interno del servidor'): HttpsError {
  if (error instanceof HttpsError) {
    return error;
  }
  if (error instanceof AppError) {
    return new HttpsError(error.code, error.message, error.details);
  }
  if (error instanceof Error) {
    return new HttpsError('internal', error.message || fallbackMessage);
  }
  return new HttpsError('internal', fallbackMessage);
}
