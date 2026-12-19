import { describe, expect, it, vi } from 'vitest';
import { exportElementToPdf } from './reportExport';

vi.mock('html2canvas', () => ({ default: vi.fn() }));
vi.mock('jspdf', () => ({ default: vi.fn() }));

describe('reportExport', () => {
  it('rejects clearly when the report content is missing', async () => {
    await expect(
      exportElementToPdf('missing-report-content', 'reporte.pdf')
    ).rejects.toThrow('No se encontró el contenido del reporte para exportar.');
  });
});
