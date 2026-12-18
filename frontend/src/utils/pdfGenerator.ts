import { PDFDocument, StandardFonts } from 'pdf-lib';
import type { Sale } from '../types/sales';
import { formatMoney } from './money';

export const generateSalePDF = async (sale: Sale): Promise<Blob> => {
  const money = { currencyCode: sale.currencyCode ?? 'BOB' };
  const pdfDoc = await PDFDocument.create();
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  let page = pdfDoc.addPage([600, 800]);
  let y = 760;

  const ensureSpace = () => {
    if (y < 80) {
      page = pdfDoc.addPage([600, 800]);
      y = 760;
    }
  };

  page.drawText('Comprobante de Venta', { x: 50, y, size: 18, font });
  y -= 32;
  page.drawText(`Venta ID: ${sale.id}`, { x: 50, y, size: 10, font });
  y -= 18;
  page.drawText(`Fecha: ${new Date(sale.createdAt).toLocaleString('es-BO')}`, {
    x: 50,
    y,
    size: 10,
    font,
  });
  y -= 18;
  page.drawText(`Sucursal: ${sale.branch?.name ?? sale.branchId ?? '—'}`, {
    x: 50,
    y,
    size: 10,
    font,
  });
  y -= 18;
  page.drawText(`Vendedor: ${sale.user?.name ?? 'Sistema'}`, { x: 50, y, size: 10, font });
  y -= 30;

  for (const item of sale.items) {
    ensureSpace();
    const name = item.variant?.product.name ?? 'Producto';
    const sku = item.variant?.sku ?? item.variantId.slice(0, 8);
    const lineTotal = item.price * item.quantity;
    const line = `${name} (${sku}) x${item.quantity} - ${formatMoney(item.price, money)} = ${formatMoney(lineTotal, money)}`;
    const clipped = line.length > 88 ? `${line.slice(0, 85)}...` : line;
    page.drawText(clipped, { x: 50, y, size: 10, font });
    y -= 18;
  }

  y -= 16;
  ensureSpace();
  page.drawText(`Total: ${formatMoney(sale.total, money)}`, { x: 50, y, size: 13, font });

  const bytes = await pdfDoc.save();
  return new Blob([bytes as BlobPart], { type: 'application/pdf' });
};

export const openSaleReceipt = async (sale: Sale) => {
  const pdf = await generateSalePDF(sale);
  const url = URL.createObjectURL(pdf);
  window.open(url, '_blank', 'noopener,noreferrer');
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
