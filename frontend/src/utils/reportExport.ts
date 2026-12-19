import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';

export async function exportElementToPdf(elementId: string, filename: string) {
  const element = document.getElementById(elementId);
  if (!element) {
    throw new Error('No se encontró el contenido del reporte para exportar.');
  }

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    backgroundColor: '#ffffff',
  });

  if (canvas.width === 0 || canvas.height === 0) {
    throw new Error('No se pudo renderizar el contenido del reporte.');
  }

  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF('p', 'mm', 'a4');
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const usableWidth = pageWidth - margin * 2;
  const usableHeight = pageHeight - margin * 2;
  const imageHeight = (canvas.height * usableWidth) / canvas.width;

  let heightLeft = imageHeight;
  let position = margin;
  pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imageHeight);
  heightLeft -= usableHeight;

  while (heightLeft > 0) {
    position = margin + heightLeft - imageHeight;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', margin, position, usableWidth, imageHeight);
    heightLeft -= usableHeight;
  }

  pdf.save(filename);
}
