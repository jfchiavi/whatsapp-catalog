import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NotificationBell } from './NotificationBell';
import { useNotifications } from '@/hooks/useNotifications';

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: vi.fn(),
  useMarkNotificationRead: () => ({ mutate: vi.fn(), isPending: false, variables: undefined }),
  useMarkAllNotificationsRead: () => ({ mutate: vi.fn(), isPending: false }),
}));

const useNotificationsMock = vi.mocked(useNotifications);

describe('NotificationBell', () => {
  beforeEach(() => {
    useNotificationsMock.mockReturnValue({
      data: {
        notifications: [],
        meta: { page: 1, pageSize: 20, total: 120, unread: 120 },
      },
    } as never);
  });

  it('shows the badge from the total unread count instead of the loaded page', () => {
    render(
      <MemoryRouter>
        <NotificationBell />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('button', { name: 'Notificaciones, 120 sin leer' })
    ).toBeInTheDocument();
    expect(screen.getByText('99+')).toBeInTheDocument();
  });
});
