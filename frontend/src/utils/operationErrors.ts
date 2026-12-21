import { getApiErrorCode, getApiErrorMessage } from './apiError';

const MESSAGES: Record<string, string> = {
  BRANCH_REQUIRED: 'Seleccioná una sucursal para continuar.',
  BRANCH_FORBIDDEN: 'No podés operar ventas de otra sucursal.',
  BRANCH_NOT_FOUND: 'La sucursal seleccionada no existe o está inactiva.',
  VARIANT_NOT_AVAILABLE: 'Uno de los productos está inactivo o ya no está disponible.',
  INSUFFICIENT_STOCK: 'No hay stock suficiente para completar la operación.',
  VALIDATION_ERROR: 'Revisá los datos ingresados e intentá nuevamente.',
  ORDER_NOT_CONFIRMED: 'El pedido debe estar confirmado antes de cerrarse.',
  ORDER_EDITABLE: 'El pedido ya no se puede editar.',
  ORDER_NOT_EDITABLE: 'El pedido ya no se puede editar en su estado actual.',
  ORDER_HAS_PAYMENTS: 'No se pueden editar los ítems después de registrar pagos completados.',
  ORDER_ALREADY_PAID: 'El pedido ya está completamente pagado.',
  ORDER_DELIVERED: 'El pedido ya fue entregado; registrá una devolución.',
  ORDER_CANCELLED: 'El pedido está cancelado.',
  ORDER_REFUNDED: 'El pedido está reembolsado y no admite nuevos pagos.',
  RETURN_QUANTITY_EXCEEDED: 'La cantidad a devolver supera lo pendiente de devolución.',
  PAYMENT_TOTAL_MISMATCH: 'Los pagos deben sumar exactamente el 100% del total.',
  PAYMENT_EXCEEDS_BALANCE: 'El pago supera el saldo pendiente del pedido.',
  PAYMENT_NOT_ALLOWED: 'Esta orden no admite pagos adicionales.',
  CREDIT_DELIVERY_NOT_AUTHORIZED: 'Autorizá la entrega con crédito antes de entregar el pedido.',
  CREDIT_DELIVERY_NOT_SUPPORTED: 'La entrega con crédito solo aplica a pedidos de WhatsApp.',
  NOTE_REQUIRED: 'Ingresá una nota para autorizar la entrega con crédito.',
  EMPTY_ORDER: 'Agregá al menos un ítem al pedido.',
  RESERVATION_NOT_FOUND: 'No se encontró la reserva de stock del pedido.',
  ORDER_ALREADY_PROCESSED: 'El pedido ya fue procesado. Actualizá la vista para ver el resultado.',
  ORDER_ALREADY_CONVERTED: 'El pedido de WhatsApp ya fue convertido en venta.',
  INVALID_STATUS_TRANSITION: 'El pedido no permite esa transición de estado.',
  FORBIDDEN: 'Tu rol no tiene permisos para realizar esta acción.',
  NOT_FOUND: 'No se encontró el recurso solicitado.',
  CONFLICT: 'Ya existe un registro con ese SKU.',
  TENANT_EXISTS: 'Ya existe un tenant con ese nombre o slug.',
  ADMIN_EMAIL_EXISTS: 'Ese email de administrador ya está registrado.',
  SLUG_TAKEN: 'Ese slug ya está siendo usado por otro tenant.',
  DOMAIN_TAKEN: 'Ese dominio ya está siendo usado por otro tenant.',
  TENANT_NOT_FOUND: 'No se encontró el tenant solicitado.',
  USER_EXISTS: 'Ya existe un usuario con ese email en este tenant.',
  EMAIL_EXISTS: 'Ese email ya está siendo usado por otro usuario.',
  BRANCH_REQUIRED_FOR_ROLE:
    'Los vendedores y encargados de sucursal deben tener una sucursal activa asignada.',
  ROLE_NOT_ASSIGNABLE: 'El rol Super admin está reservado para operadores de plataforma.',
  INVALID_RANGE: 'La fecha de fin debe ser posterior a la fecha de inicio.',
  INVALID_VALUE: 'El porcentaje no puede superar 100%.',
  VARIANT_NOT_FOUND: 'La variante seleccionada no existe en este tenant.',
  PRODUCT_NOT_FOUND: 'El producto seleccionado no existe en este tenant.',
  SCOPE_MISMATCH: 'La variante seleccionada no pertenece al producto indicado.',
  PRODUCT_HAS_VARIANTS:
    'El producto tiene variantes y no se puede eliminar. Desactivalo para ocultarlo del catálogo.',
  PRODUCT_HAS_DISCOUNTS:
    'El producto tiene descuentos asociados y no se puede eliminar.',
  VARIANT_IN_USE:
    'La variante tiene stock, ventas, pedidos o movimientos asociados. Desactivá el producto para dejar de venderlo.',
  BRANCH_HAS_STOCK:
    'La sucursal tiene stock disponible. Transferí o ajustá todo el stock antes de desactivarla.',
  BRANCH_HAS_PENDING_TRANSFERS:
    'La sucursal tiene transferencias pendientes. Recibí o cancelá las transferencias antes de desactivarla.',
  BRANCH_HAS_OPEN_ORDERS:
    'La sucursal tiene pedidos abiertos. Cerralos o cancelalos antes de desactivarla.',
  BRANCH_HAS_ACTIVE_USERS:
    'La sucursal tiene usuarios activos asignados. Reasignalos antes de desactivarla.',
  SAME_BRANCH: 'La sucursal de origen y destino deben ser distintas.',
  QUANTITY_EXCEEDED: 'La cantidad recibida supera la cantidad transferida.',
  INVALID_QUANTITY: 'La cantidad recibida no puede ser negativa.',
  UPLOAD_FILE_REQUIRED: 'Seleccioná una imagen para subir.',
  UPLOAD_UNSUPPORTED_TYPE: 'Formato no permitido. Usá JPG, PNG, WebP o SVG.',
  UPLOAD_TOO_LARGE: 'La imagen no puede superar los 5 MB.',
  UPLOAD_INVALID_IMAGE: 'El archivo no es una imagen válida.',
  UPLOAD_INVALID_FOLDER: 'El destino de la imagen no es válido.',
  STORAGE_NOT_CONFIGURED: 'El almacenamiento de imágenes no está configurado.',
  STORAGE_UPLOAD_FAILED: 'No se pudo guardar la imagen. Intentá nuevamente.',
  INVALID_URL: 'La URL de imagen no es válida.',
};

export function describeOperationError(error: unknown, fallback: string): string {
  const code = getApiErrorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  return getApiErrorMessage(error, fallback);
}
