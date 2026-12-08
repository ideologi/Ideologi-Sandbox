"use client";

type EventCallback = () => void;

class EventEmitter {
  private events: { [key: string]: EventCallback[] } = {};

  on(event: string, callback: EventCallback) {
    if (!this.events[event]) {
      this.events[event] = [];
    }
    this.events[event].push(callback);
  }

  off(event: string, callback: EventCallback) {
    if (!this.events[event]) return;
    this.events[event] = this.events[event].filter(cb => cb !== callback);
  }

  emit(event: string) {
    if (!this.events[event]) return;
    this.events[event].forEach(callback => callback());
  }
}

export const activityEvents = new EventEmitter();

// Event types
export const ACTIVITY_EVENTS = {
  REFRESH_TIMER: 'refresh_timer',
  HYPERLOGUE_JOINED: 'hyperlogue_joined',
  HYPERLOGUE_CREATED: 'hyperlogue_created',
  EVALUATION_COMPLETED: 'evaluation_completed'
} as const;