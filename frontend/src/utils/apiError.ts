import { isAxiosError } from 'axios';

interface ApiErrorBody {
  message?: string;
  error?: {
    code?: string;
    message?: string;
  };
}

export function getApiErrorCode(error: unknown): string | undefined {
  if (!isAxiosError(error)) return undefined;
  return (error.response?.data as ApiErrorBody | undefined)?.error?.code;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const body = error.response?.data as ApiErrorBody | undefined;
    if (body?.error?.message) return body.error.message;
    if (body?.message) return body.message;
    if (!error.response) return 'No se pudo conectar con el servidor.';
  }
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
