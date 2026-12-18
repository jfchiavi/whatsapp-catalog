import { beforeEach, describe, expect, it, vi } from 'vitest';
import { api } from './api';
import { fetchNotifications } from './notifications.api';

vi.mock('./api', () => ({
  api: { get: vi.fn() },
}));

const getMock = vi.mocked(api.get);

describe('notifications.api', () => {
  beforeEach(() => {
    getMock.mockReset();
  });

  it('sends pagination/type filters and preserves unread metadata', async () => {
    const notification = {
      id: 'n1',
      tenantId: 't1',
      userId: null,
      type: 'ORDER_CREATED',
      title: 'Nuevo pedido',
      message: 'Pedido #1',
      read: false,
      createdAt: new Date().toISOString(),
    };
    getMock.mockResolvedValue({
      data: [notification],
      meta: { page: 2, pageSize: 10, total: 25, unread: 4 },
    } as never);

    const result = await fetchNotifications({
      unreadOnly: true,
      type: 'ORDER_CREATED',
      page: 2,
      pageSize: 10,
    });

    expect(getMock).toHaveBeenCalledWith(
      '/notifications?unreadOnly=true&type=ORDER_CREATED&page=2&pageSize=10'
    );
    expect(result.notifications).toEqual([notification]);
    expect(result.meta).toEqual({ page: 2, pageSize: 10, total: 25, unread: 4 });
  });
});
