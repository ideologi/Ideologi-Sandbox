"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { NotificationType, NotificationMessage, NotificationState } from "@/app/lib/types/notifications";
import type { NotificationContext } from "@/app/lib/types/notifications";
import { NOTIFICATION_MESSAGES } from "./messages";

const STORAGE_KEY = "ideologi_notifications";

interface NotificationContextType {
  dismissNotification: (type: NotificationType, context?: NotificationContext) => void;
  markNotificationShown: (type: NotificationType) => void;
  shouldShowNotification: (type: NotificationType, context: NotificationContext) => boolean;
  getNotificationToShow: (context: NotificationContext) => NotificationMessage | null;
  resetNotificationState: (type?: NotificationType) => void;
  getNotificationState: () => NotificationState;
}

const NotificationManagerContext = createContext<NotificationContextType | undefined>(undefined);

export function useNotificationManager() {
  const context = useContext(NotificationManagerContext);
  if (context === undefined) {
    throw new Error('useNotificationManager must be used within a NotificationProvider');
  }
  return context;
}

interface NotificationProviderProps {
  children: React.ReactNode;
}

export function NotificationProvider({ children }: NotificationProviderProps) {
  const [state, setState] = useState<NotificationState>({});

  // Load state from localStorage on mount and listen for cross-tab changes
  useEffect(() => {
    if (typeof window === "undefined") return;

    // Load initial state
    const loadState = () => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored) {
          setState(JSON.parse(stored));
        }
      } catch (error) {
        console.error("Failed to load notification state:", error);
        setState({});
      }
    };

    loadState();

    // Listen for changes in other tabs
    const handleStorageChange = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY && event.newValue) {
        try {
          setState(JSON.parse(event.newValue));
        } catch (error) {
          console.error("Failed to sync notification state from storage event:", error);
        }
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // Save state to localStorage whenever it changes
  const saveState = useCallback((newState: NotificationState) => {
    if (typeof window === "undefined") return;

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newState));
    } catch (error) {
      console.error("Failed to save notification state:", error);
    }
  }, []);

  const dismissNotification = useCallback((type: NotificationType, context?: NotificationContext) => {
    setState(currentState => {
      const key = type.toString();
      const current = currentState[key] || { dismissed: false, lastShown: 0, showCount: 0 };

      const newState = {
        ...currentState,
        [key]: {
          ...current,
          dismissed: true,
          dismissedAt: Date.now(),
        }
      };

      saveState(newState);
      return newState;
    });
  }, [saveState]);

  const markNotificationShown = useCallback((type: NotificationType) => {
    setState(currentState => {
      const key = type.toString();
      const current = currentState[key] || { dismissed: false, lastShown: 0, showCount: 0 };

      const newState = {
        ...currentState,
        [key]: {
          ...current,
          lastShown: Date.now(),
          showCount: current.showCount + 1,
        }
      };

      saveState(newState);
      return newState;
    });
  }, [saveState]);

  const checkTriggerConditions = useCallback((conditions: any, context: NotificationContext): boolean => {
    // Check if user is new (this would need to be passed in context)
    if (conditions.isNewUser !== undefined) {
      const contextIsNewUser = (context as any).isNewUser;
      return conditions.isNewUser === Boolean(contextIsNewUser);
    }

    // Check if user recently published
    if (conditions.hasRecentlyPublished !== undefined) {
      const contextHasRecentlyPublished = (context as any).hasRecentlyPublished;
      return conditions.hasRecentlyPublished === Boolean(contextHasRecentlyPublished);
    }

    // Check if user recently submitted
    if (conditions.hasRecentlySubmitted !== undefined) {
      const contextHasRecentlySubmitted = (context as any).hasRecentlySubmitted;
      return conditions.hasRecentlySubmitted === Boolean(contextHasRecentlySubmitted);
    }

    // Check if user completed evaluations
    if (conditions.hasCompletedEvaluations !== undefined) {
      const contextHasCompletedEvaluations = (context as any).hasCompletedEvaluations;
      return conditions.hasCompletedEvaluations === Boolean(contextHasCompletedEvaluations);
    }

    // Check if user visited specific page
    if (conditions.visitedPage !== undefined) {
      return context.currentPage.includes(conditions.visitedPage) ||
             Boolean(context.recentActions?.includes(`visited:${conditions.visitedPage}`));
    }

    return true;
  }, []);

  const isOnTargetRoute = useCallback((target: string, current: string): boolean => {
    if (!target || !target.startsWith('/')) return false;
    return current === target;
  }, []);

  const shouldShowNotification = useCallback((type: NotificationType, context: NotificationContext): boolean => {
    // Check if notification has been dismissed
    const key = type.toString();
    const notificationState = state[key];
    if (notificationState?.dismissed) {
      return false;
    }

    // Get the notification message config
    const message = NOTIFICATION_MESSAGES[type];
    if (!message) {
      return false;
    }

    // Check if current page matches allowed pages
    const currentPath = context.currentPage;
    const pageMatches = message.showOnPages.some(allowedPage => {
      // Handle dynamic routes like [id]
      if (allowedPage.includes('[id]')) {
        const pattern = allowedPage.replace('[id]', '[^/]+');
        const regex = new RegExp(`^${pattern}$`);
        return regex.test(currentPath);
      }
      return currentPath === allowedPage || currentPath.startsWith(allowedPage);
    });

    if (!pageMatches) {
      return false;
    }

    // Check user role
    if (message.userRole !== "any" && message.userRole !== context.userRole) {
      return false;
    }

    // Check trigger conditions
    if (message.triggerConditions) {
      const conditionsMet = checkTriggerConditions(message.triggerConditions, context);
      if (!conditionsMet) {
        return false;
      }
    }

    if (message.ctaAction && message.ctaAction.startsWith('/')) {
      if (isOnTargetRoute(message.ctaAction, context.currentPage)) {
        return false;
      }
    }

    return true;
  }, [state, checkTriggerConditions, isOnTargetRoute]);

  const getNotificationToShow = useCallback((context: NotificationContext): NotificationMessage | null => {
    // Priority order for notifications
    const priorityOrder = [
      NotificationType.INITIATOR_HL_PUBLISHED,
      NotificationType.PARTICIPANT_WELCOME,
      NotificationType.PARTICIPANT_INSIGHT_SUBMITTED,
      NotificationType.PARTICIPANT_EVALUATIONS_COMPLETE,
      NotificationType.PARTICIPANT_INSIGHT_MATCHES_VIEW,
      NotificationType.PARTICIPANT_ACTIVITY_START_VISIT,
      NotificationType.PARTICIPANT_IN_PROGRESS_VISIT,
      NotificationType.USER_INSIGHT_MATCHES_VIEW,
      NotificationType.USER_FINAL_RESULTS_VISIT,
      NotificationType.USER_IN_PROGRESS_VISIT,
      NotificationType.USER_HL_OPEN_VISIT,
    ];

    for (const type of priorityOrder) {
      if (shouldShowNotification(type, context)) {
        const message = NOTIFICATION_MESSAGES[type];
        markNotificationShown(type);
        return message;
      }
    }

    return null;
  }, [shouldShowNotification, markNotificationShown]);

  const resetNotificationState = useCallback((type?: NotificationType) => {
    setState(currentState => {
      let newState;
      if (type) {
        newState = { ...currentState };
        delete newState[type.toString()];
      } else {
        newState = {};
      }
      saveState(newState);
      return newState;
    });
  }, [saveState]);

  const getNotificationState = useCallback((): NotificationState => {
    return { ...state };
  }, [state]);

  const value: NotificationContextType = {
    dismissNotification,
    markNotificationShown,
    shouldShowNotification,
    getNotificationToShow,
    resetNotificationState,
    getNotificationState,
  };

  return (
    <NotificationManagerContext.Provider value={value}>
      {children}
    </NotificationManagerContext.Provider>
  );
}
