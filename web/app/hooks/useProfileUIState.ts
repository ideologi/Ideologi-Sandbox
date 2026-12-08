import { useReducer, useCallback } from 'react';
import { PublicUser } from '@/app/lib/data/auth';

// Types
export interface ProfileUIState {
  // Authentication states
  isLoggingOut: boolean;
  userDetails: PublicUser | null;

  // UI interaction states
  isCopied: boolean;

  // Error state
  error: string | null;
}

// Action types
export type ProfileUIAction =
  | { type: 'SET_LOGGING_OUT'; logging: boolean }
  | { type: 'SET_USER_DETAILS'; user: PublicUser | null }
  | { type: 'SET_COPIED'; copied: boolean }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'RESET_UI_STATE' }
  | { type: 'USER_FETCH_START' }
  | { type: 'USER_FETCH_SUCCESS'; user: PublicUser }
  | { type: 'USER_FETCH_ERROR'; error: string }
  | { type: 'LOGOUT_START' }
  | { type: 'LOGOUT_SUCCESS' }
  | { type: 'LOGOUT_ERROR'; error: string }
  | { type: 'COPY_SUCCESS' }
  | { type: 'COPY_RESET' };

// Initial state
const initialState: ProfileUIState = {
  isLoggingOut: false,
  userDetails: null,
  isCopied: false,
  error: null,
};

// Reducer function
function profileUIReducer(state: ProfileUIState, action: ProfileUIAction): ProfileUIState {
  switch (action.type) {
    case 'SET_LOGGING_OUT':
      return {
        ...state,
        isLoggingOut: action.logging,
        error: action.logging ? null : state.error, // Clear error when starting logout
      };

    case 'SET_USER_DETAILS':
      return {
        ...state,
        userDetails: action.user,
      };

    case 'SET_COPIED':
      return {
        ...state,
        isCopied: action.copied,
      };

    case 'SET_ERROR':
      return {
        ...state,
        error: action.error,
        isLoggingOut: false, // Stop loading states on error
      };

    case 'RESET_UI_STATE':
      return initialState;

    // Complex actions for multi-state operations
    case 'USER_FETCH_START':
      return {
        ...state,
        error: null,
      };

    case 'USER_FETCH_SUCCESS':
      return {
        ...state,
        userDetails: action.user,
        error: null,
      };

    case 'USER_FETCH_ERROR':
      return {
        ...state,
        error: action.error,
      };

    case 'LOGOUT_START':
      return {
        ...state,
        isLoggingOut: true,
        error: null,
      };

    case 'LOGOUT_SUCCESS':
      return {
        ...state,
        isLoggingOut: false,
        userDetails: null,
        error: null,
      };

    case 'LOGOUT_ERROR':
      return {
        ...state,
        isLoggingOut: false,
        error: action.error,
      };

    case 'COPY_SUCCESS':
      return {
        ...state,
        isCopied: true,
        error: null,
      };

    case 'COPY_RESET':
      return {
        ...state,
        isCopied: false,
      };

    default:
      return state;
  }
}

// Custom hook
export function useProfileUIState() {
  const [state, dispatch] = useReducer(profileUIReducer, initialState);

  // Action creators for better developer experience
  const actions = {
    setLoggingOut: useCallback((logging: boolean) => dispatch({ type: 'SET_LOGGING_OUT', logging }), []),
    setUserDetails: useCallback((user: PublicUser | null) => dispatch({ type: 'SET_USER_DETAILS', user }), []),
    setCopied: useCallback((copied: boolean) => dispatch({ type: 'SET_COPIED', copied }), []),
    setError: useCallback((error: string | null) => dispatch({ type: 'SET_ERROR', error }), []),
    resetUIState: useCallback(() => dispatch({ type: 'RESET_UI_STATE' }), []),

    // Complex action creators for multi-state operations
    startUserFetch: useCallback(() => dispatch({ type: 'USER_FETCH_START' }), []),
    successUserFetch: useCallback((user: PublicUser) => dispatch({ type: 'USER_FETCH_SUCCESS', user }), []),
    errorUserFetch: useCallback((error: string) => dispatch({ type: 'USER_FETCH_ERROR', error }), []),

    startLogout: useCallback(() => dispatch({ type: 'LOGOUT_START' }), []),
    successLogout: useCallback(() => dispatch({ type: 'LOGOUT_SUCCESS' }), []),
    errorLogout: useCallback((error: string) => dispatch({ type: 'LOGOUT_ERROR', error }), []),

    successCopy: useCallback(() => dispatch({ type: 'COPY_SUCCESS' }), []),
    resetCopy: useCallback(() => dispatch({ type: 'COPY_RESET' }), []),
  };

  return {
    state,
    dispatch,
    ...actions,
  };
}
