import { api } from './api';

export type NotificationType = 'LOW_STOCK' | 'ORDER_CREATED' | 'ORDER_UPDATED' | 'SYSTEM';

export interface NotificationData {
  id: string;
  tenantId: string;
  userId: string | null;
  type: NotificationType;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationsMeta {
  page: number;
  pageSize: number;
  total: number;
  unread: number;
}

export interface NotificationsPage {
  notifications: NotificationData[];
  meta: NotificationsMeta;
}

export interface NotificationQuery {
  unreadOnly?: boolean;
  type?: NotificationType;
  page?: number;
  pageSize?: number;
}

export const fetchNotifications = async (
  options: NotificationQuery = {}
): Promise<NotificationsPage> => {
  const page = options.page ?? 1;
  const pageSize = options.pageSize ?? 20;
  const params = new URLSearchParams();
  if (options.unreadOnly) params.append('unreadOnly', 'true');
  if (options.type) params.append('type', options.type);
  params.append('page', String(page));
  params.append('pageSize', String(pageSize));

  const response = await api.get(`/notifications?${params.toString()}`);
  const withMeta = response as unknown as {
    data: NotificationData[];
    meta?: NotificationsMeta;
  };

  return {
    notifications: withMeta.data ?? [],
    meta: withMeta.meta ?? { page, pageSize, total: 0, unread: 0 },
  };
};

export const markNotificationAsRead = async (id: string): Promise<NotificationData> => {
  const { data } = await api.patch(`/notifications/${id}/read`);
  return data;
};

export const markAllNotificationsAsRead = async (): Promise<{ updated: number }> => {
  const { data } = await api.patch('/notifications/read-all');
  return data;
};
