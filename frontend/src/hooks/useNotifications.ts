import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  fetchNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  type NotificationType,
} from '@/services/notifications.api';

export const useNotifications = (
  options: {
    unreadOnly?: boolean;
    type?: NotificationType;
    page?: number;
    pageSize?: number;
  } = {}
) => {
  const query = {
    page: options.page ?? 1,
    pageSize: options.pageSize ?? 20,
    ...(options.unreadOnly ? { unreadOnly: true } : {}),
    ...(options.type ? { type: options.type } : {}),
  };

  return useQuery({
    queryKey: ['notifications', query],
    queryFn: () => fetchNotifications(query),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
};

export const useMarkNotificationRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markNotificationAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
};

export const useMarkAllNotificationsRead = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: markAllNotificationsAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
};
