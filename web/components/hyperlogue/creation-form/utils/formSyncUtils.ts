/**
 * Form Synchronization Utilities
 * 
 * Safe utilities for form synchronization that prevent render loops
 * and provide efficient comparison operations.
 */

import { useRef, useCallback, useMemo } from 'react';

/**
 * Simple debounce implementation to avoid external dependencies
 */
const debounce = <T extends (...args: any[]) => any>(
  func: T,
  delay: number
): T => {
  let timeoutId: NodeJS.Timeout;
  
  return ((...args: Parameters<T>) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func(...args), delay);
  }) as T;
};

/**
 * Sync direction tracking to prevent bidirectional loops
 */
export type SyncDirection = 'form-to-store' | 'store-to-form' | 'idle';

/**
 * Safe shallow equality check for form values
 * More efficient than JSON.stringify and handles edge cases
 */
export const areFormValuesEqual = (a: any, b: any): boolean => {
  if (a === b) return true;
  
  if (!a || !b) return false;
  
  if (typeof a !== 'object' || typeof b !== 'object') {
    return a === b;
  }
  
  // Handle Date objects
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  
  if (a instanceof Date || b instanceof Date) {
    return false;
  }
  
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  
  if (keysA.length !== keysB.length) return false;
  
  for (const key of keysA) {
    if (!keysB.includes(key)) return false;
    
    const valueA = a[key];
    const valueB = b[key];
    
    // Recursive check for nested objects
    if (typeof valueA === 'object' && typeof valueB === 'object') {
      if (!areFormValuesEqual(valueA, valueB)) return false;
    } else if (valueA !== valueB) {
      return false;
    }
  }
  
  return true;
};

/**
 * Hook for managing sync direction to prevent loops
 */
export const useSyncDirection = () => {
  const syncDirection = useRef<SyncDirection>('idle');
  
  const setSyncDirection = useCallback((direction: SyncDirection) => {
    syncDirection.current = direction;
  }, []);
  
  const getSyncDirection = useCallback(() => {
    return syncDirection.current;
  }, []);
  
  const isSyncing = useCallback((direction: SyncDirection) => {
    return syncDirection.current === direction;
  }, []);
  
  const resetSync = useCallback(() => {
    // Use setTimeout to reset after current render cycle
    setTimeout(() => {
      syncDirection.current = 'idle';
    }, 0);
  }, []);
  
  return {
    setSyncDirection,
    getSyncDirection,
    isSyncing,
    resetSync,
  };
};

/**
 * Create a debounced function that maintains referential stability
 */
export const useDebouncedCallback = <T extends (...args: any[]) => any>(
  callback: T,
  delay: number,
  deps: React.DependencyList
): T => {
  return useMemo(
    () => debounce(callback, delay) as T,
    // eslint-disable-next-line react-hooks/exhaustive-deps
    deps
  );
};

/**
 * Create a stable reference that only updates when the value actually changes
 */
export const useStableValue = <T>(value: T): T => {
  const ref = useRef<T>(value);
  
  if (!areFormValuesEqual(ref.current, value)) {
    ref.current = value;
  }
  
  return ref.current;
};

/**
 * Hook for consolidated form watching
 * Reduces the number of watch subscriptions
 */
export const useFormWatcher = <T extends Record<string, any>>(
  form: any,
  fields: (keyof T)[]
) => {
  const watchedValues = useRef<Partial<T>>({});
  const listeners = useRef<Set<() => void>>(new Set());
  
  const subscribeToChanges = useCallback((callback: () => void) => {
    listeners.current.add(callback);
    
    return () => {
      listeners.current.delete(callback);
    };
  }, []);
  
  const getWatchedValue = useCallback(<K extends keyof T>(field: K): T[K] => {
    return watchedValues.current[field] as T[K];
  }, []);
  
  const getAllWatchedValues = useCallback((): Partial<T> => {
    return { ...watchedValues.current };
  }, []);
  
  // Single subscription for all watched fields
  useMemo(() => {
    const subscription = form.watch((values: T) => {
      let hasChanges = false;
      
      for (const field of fields) {
        const newValue = values[field];
        const oldValue = watchedValues.current[field];
        
        if (!areFormValuesEqual(oldValue, newValue)) {
          watchedValues.current[field] = newValue;
          hasChanges = true;
        }
      }
      
      if (hasChanges) {
        // Notify all listeners
        listeners.current.forEach(callback => {
          // Use requestAnimationFrame to batch updates
          requestAnimationFrame(callback);
        });
      }
    });
    
    return () => subscription.unsubscribe();
  }, [form, fields]);
  
  return {
    subscribeToChanges,
    getWatchedValue,
    getAllWatchedValues,
  };
};

/**
 * Validation trigger that batches multiple validation calls
 */
export const useValidationBatcher = (form: any) => {
  const pendingValidations = useRef<Set<string>>(new Set());
  const isValidationScheduled = useRef(false);
  
  const triggerValidation = useCallback((field?: string) => {
    if (field) {
      pendingValidations.current.add(field);
    }
    
    if (!isValidationScheduled.current) {
      isValidationScheduled.current = true;
      
      // Batch validations using requestAnimationFrame
      requestAnimationFrame(() => {
        if (pendingValidations.current.size === 0) {
          // Validate entire form if no specific fields
          form.trigger();
        } else {
          // Validate specific fields
          const fields = Array.from(pendingValidations.current);
          form.trigger(fields);
        }
        
        // Reset for next batch
        pendingValidations.current.clear();
        isValidationScheduled.current = false;
      });
    }
  }, [form]);
  
  const triggerFieldValidation = useCallback((field: string) => {
    triggerValidation(field);
  }, [triggerValidation]);
  
  const triggerFormValidation = useCallback(() => {
    triggerValidation();
  }, [triggerValidation]);
  
  return {
    triggerFieldValidation,
    triggerFormValidation,
  };
};