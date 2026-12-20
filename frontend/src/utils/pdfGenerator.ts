import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { OrderData } from '@/services/cart.api';
import { formatMoney } from './money';

export const generateOrderReceiptPDF = async (order: OrderData): Promise<Blob> => {
  const money = { currencyCode: order.currencyCode ?? 'BOB' };
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  let page = pdfDoc.addPage([600, 800]);
  let y = 760;
  const ensureSpace = () => { if (y < 80) { page = pdfDoc.addPage([600, 800]); y = 760; } };
  page.drawText('Comprobante de Venta', { x: 50, y, size: 18, font }); y -= 32;
  page.drawText(`Orden: ${order.id}`, { x: 50, y, size: 10, font }); y -= 18;
  page.drawText(`Canal: ${order.channel}`, { x: 50, y, size: 10, font }); y -= 18;
  page.drawText(`Fecha: ${new Date(order.createdAt).toLocaleString('es-BO')}`, { x: 50, y, size: 10, font }); y -= 18;
  page.drawText(`Sucursal: ${order.branch.name}`, { x: 50, y, size: 10, font }); y -= 28;
  for (const item of order.items) {
    ensureSpace();
    const name = item.productNameSnapshot ?? item.variant.product.name;
    const lineTotal = item.unitPriceSnapshot * item.quantity;
    const line = `${name} (${item.skuSnapshot}) x${item.quantity} - ${formatMoney(item.unitPriceSnapshot, money)} = ${formatMoney(lineTotal, money)}`;
    page.drawText(line.length > 88 ? `${line.slice(0, 85)}...` : line, { x: 50, y, size: 10, font }); y -= 18;
  }
  y -= 10;
  for (const payment of order.payments) {
    ensureSpace();
    page.drawText(`Pago ${payment.method} ${payment.status}: ${formatMoney(payment.amount, money)}`, { x: 50, y, size: 10, font }); y -= 18;
  }
  y -= 8; ensureSpace();
  page.drawText(`Total: ${formatMoney(order.totalSnapshot, money)}`, { x: 50, y, size: 13, font });
  const bytes = await pdfDoc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
};

export const openOrderReceipt = async (order: OrderData) => {
  const pdf = await generateOrderReceiptPDF(order);
  const url = URL.createObjectURL(pdf);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
