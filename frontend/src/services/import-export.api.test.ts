import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import {
  importProductsCsv,
  importStockCsv,
  previewProductsImportCsv,
  previewStockImportCsv,
} from './import-export.api';

vi.mock('./api', () => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const postMock = vi.mocked(api.post);

describe('import-export.api', () => {
  beforeEach(() => {
    postMock.mockReset();
    postMock.mockResolvedValue({ data: {} } as never);
  });

  it('uses distinct preview and commit endpoints for products and stock', async () => {
    await previewProductsImportCsv('name,sku,price,cost\nA,A1,10,5');
    await importProductsCsv('name,sku,price,cost\nA,A1,10,5');
    await previewStockImportCsv('sku,branchId,quantity\nA1,b1,2');
    await importStockCsv('sku,branchId,quantity\nA1,b1,2');

    expect(postMock).toHaveBeenNthCalledWith(1, '/import/products/preview', {
      csv: 'name,sku,price,cost\nA,A1,10,5',
    });
    expect(postMock).toHaveBeenNthCalledWith(2, '/import/products', {
      csv: 'name,sku,price,cost\nA,A1,10,5',
    });
    expect(postMock).toHaveBeenNthCalledWith(3, '/import/stock/preview', {
      csv: 'sku,branchId,quantity\nA1,b1,2',
    });
    expect(postMock).toHaveBeenNthCalledWith(4, '/import/stock', {
      csv: 'sku,branchId,quantity\nA1,b1,2',
    });
  });
});
