type NotificationType = 'success' | 'error' | 'info' | 'warning';

interface Notification {
  id: string;
  type: NotificationType;
  message: string;
  duration?: number;
}

let notifications: Notification[] = [];
let listeners: ((notifications: Notification[]) => void)[] = [];

const notify = (subscribers: typeof listeners) => {
  subscribers.forEach(listener => listener(notifications));
};

export const addNotification = (
  message: string,
  type: NotificationType = 'info',
  duration: number = 5000,
  href?: string,
  status?: string,
  notificationType?: string,
) => {
  const notification: Notification = {
    id: Math.random().toString(36).substring(2),
    type,
    message,
    duration,
  };

  notifications.push(notification);
  notify(listeners);

  if (duration > 0) {
    setTimeout(() => {
      removeNotification(notification.id);
    }, duration);
  }

  return notification.id;
};

export const removeNotification = (id: string) => {
  notifications = notifications.filter(n => n.id !== id);
  notify(listeners);
};

export const subscribeToNotifications = (listener: (notifications: Notification[]) => void) => {
  listeners.push(listener);
  return () => {
    listeners = listeners.filter(l => l !== listener);
  };
};

export const getNotifications = () => notifications;
