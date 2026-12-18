import { getApiErrorCode, getApiErrorMessage } from './apiError';

const MESSAGES: Record<string, string> = {
  BRANCH_REQUIRED: 'Seleccioná una sucursal para continuar.',
  BRANCH_FORBIDDEN: 'No podés operar ventas de otra sucursal.',
  BRANCH_NOT_FOUND: 'La sucursal seleccionada no existe o está inactiva.',
  VARIANT_NOT_AVAILABLE: 'Uno de los productos está inactivo o ya no está disponible.',
  INSUFFICIENT_STOCK: 'No hay stock suficiente para completar la operación.',
  VALIDATION_ERROR: 'Revisá los datos ingresados e intentá nuevamente.',
  ORDER_NOT_CONFIRMED: 'El pedido debe estar confirmado antes de cerrarse.',
  ORDER_ALREADY_PROCESSED: 'El pedido ya fue procesado. Actualizá la vista para ver el resultado.',
  ORDER_ALREADY_CONVERTED: 'El pedido de WhatsApp ya fue convertido en venta.',
  INVALID_STATUS_TRANSITION: 'El pedido no permite esa transición de estado.',
  FORBIDDEN: 'Tu rol no tiene permisos para realizar esta acción.',
  NOT_FOUND: 'No se encontró el recurso solicitado.',
};

export function describeOperationError(error: unknown, fallback: string): string {
  const code = getApiErrorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  return getApiErrorMessage(error, fallback);
}
