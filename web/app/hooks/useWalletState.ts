import { useReducer, useCallback } from 'react';

// Types
export type TokenBalances = {
  [key: string]: string;
};

export interface WalletState {
  // Dialog and UI states
  isWalletDialogOpen: boolean;
  isDropdownOpen: boolean;
  
  // Loading states
  isWalletLoading: boolean;
  isWithdrawing: boolean;
  isCalculatingMax: boolean;
  
  // Wallet data
  tokenBalances: TokenBalances;
  ethBalance: string;
  tokens: any[];
  
  // Transaction form
  selectedToken: string;
  withdrawAmount: string;
  recipientAddress: string;
  
  // Error state
  error: string | null;
}

// Action types
export type WalletAction =
  | { type: 'OPEN_WALLET_DIALOG' }
  | { type: 'CLOSE_WALLET_DIALOG' }
  | { type: 'TOGGLE_DROPDOWN'; open?: boolean }
  | { type: 'SET_WALLET_LOADING'; loading: boolean }
  | { type: 'SET_WITHDRAWING'; withdrawing: boolean }
  | { type: 'SET_CALCULATING_MAX'; calculating: boolean }
  | { type: 'SET_TOKENS'; tokens: any[] }
  | { type: 'SET_ETH_BALANCE'; balance: string }
  | { type: 'SET_TOKEN_BALANCES'; balances: TokenBalances }
  | { type: 'UPDATE_TOKEN_BALANCE'; token: string; balance: string }
  | { type: 'SET_SELECTED_TOKEN'; token: string }
  | { type: 'SET_WITHDRAW_AMOUNT'; amount: string }
  | { type: 'SET_RECIPIENT_ADDRESS'; address: string }
  | { type: 'CLEAR_TRANSACTION_FORM' }
  | { type: 'SET_ERROR'; error: string | null }
  | { type: 'RESET_WALLET_STATE' }
  | { type: 'WALLET_DATA_FETCH_START' }
  | { type: 'WALLET_DATA_FETCH_SUCCESS'; payload: { ethBalance: string; tokenBalances: TokenBalances } }
  | { type: 'WALLET_DATA_FETCH_ERROR'; error: string }
  | { type: 'TRANSACTION_START'; token: string; amount: string; recipient: string }
  | { type: 'TRANSACTION_SUCCESS' }
  | { type: 'TRANSACTION_ERROR'; error: string };

// Initial state
const initialState: WalletState = {
  isWalletDialogOpen: false,
  isDropdownOpen: false,
  isWalletLoading: false,
  isWithdrawing: false,
  isCalculatingMax: false,
  tokenBalances: {},
  ethBalance: "0",
  tokens: [],
  selectedToken: "ETH",
  withdrawAmount: "",
  recipientAddress: "",
  error: null,
};

// Reducer function
function walletReducer(state: WalletState, action: WalletAction): WalletState {
  switch (action.type) {
    case 'OPEN_WALLET_DIALOG':
      return {
        ...state,
        isWalletDialogOpen: true,
        isDropdownOpen: false, // Close dropdown when opening dialog
        error: null,
      };

    case 'CLOSE_WALLET_DIALOG':
      return {
        ...state,
        isWalletDialogOpen: false,
      };

    case 'TOGGLE_DROPDOWN':
      return {
        ...state,
        isDropdownOpen: action.open !== undefined ? action.open : !state.isDropdownOpen,
      };

    case 'SET_WALLET_LOADING':
      return {
        ...state,
        isWalletLoading: action.loading,
        error: action.loading ? null : state.error, // Clear error when starting new operation
      };

    case 'SET_WITHDRAWING':
      return {
        ...state,
        isWithdrawing: action.withdrawing,
        error: action.withdrawing ? null : state.error,
      };

    case 'SET_CALCULATING_MAX':
      return {
        ...state,
        isCalculatingMax: action.calculating,
        error: action.calculating ? null : state.error,
      };

    case 'SET_TOKENS':
      return {
        ...state,
        tokens: action.tokens,
      };

    case 'SET_ETH_BALANCE':
      return {
        ...state,
        ethBalance: action.balance,
      };

    case 'SET_TOKEN_BALANCES':
      return {
        ...state,
        tokenBalances: action.balances,
      };

    case 'UPDATE_TOKEN_BALANCE':
      return {
        ...state,
        tokenBalances: {
          ...state.tokenBalances,
          [action.token]: action.balance,
        },
      };

    case 'SET_SELECTED_TOKEN':
      return {
        ...state,
        selectedToken: action.token,
        withdrawAmount: "", // Clear amount when changing token
        error: null,
      };

    case 'SET_WITHDRAW_AMOUNT':
      return {
        ...state,
        withdrawAmount: action.amount,
        error: null,
      };

    case 'SET_RECIPIENT_ADDRESS':
      return {
        ...state,
        recipientAddress: action.address,
        error: null,
      };

    case 'CLEAR_TRANSACTION_FORM':
      return {
        ...state,
        withdrawAmount: "",
        recipientAddress: "",
        selectedToken: "ETH",
        error: null,
      };

    case 'SET_ERROR':
      return {
        ...state,
        error: action.error,
        isWalletLoading: false,
        isWithdrawing: false,
        isCalculatingMax: false,
      };

    case 'RESET_WALLET_STATE':
      return initialState;

    // Complex actions that update multiple related states
    case 'WALLET_DATA_FETCH_START':
      return {
        ...state,
        isWalletLoading: true,
        error: null,
      };

    case 'WALLET_DATA_FETCH_SUCCESS':
      return {
        ...state,
        isWalletLoading: false,
        ethBalance: action.payload.ethBalance,
        tokenBalances: action.payload.tokenBalances,
        error: null,
      };

    case 'WALLET_DATA_FETCH_ERROR':
      return {
        ...state,
        isWalletLoading: false,
        error: action.error,
      };

    case 'TRANSACTION_START':
      return {
        ...state,
        isWithdrawing: true,
        selectedToken: action.token,
        withdrawAmount: action.amount,
        recipientAddress: action.recipient,
        error: null,
      };

    case 'TRANSACTION_SUCCESS':
      return {
        ...state,
        isWithdrawing: false,
        withdrawAmount: "",
        recipientAddress: "",
        error: null,
      };

    case 'TRANSACTION_ERROR':
      return {
        ...state,
        isWithdrawing: false,
        error: action.error,
      };

    default:
      return state;
  }
}

// Custom hook
export function useWalletState() {
  const [state, dispatch] = useReducer(walletReducer, initialState);

  // Action creators for better developer experience
  const actions = {
    openWalletDialog: useCallback(() => dispatch({ type: 'OPEN_WALLET_DIALOG' }), []),
    closeWalletDialog: useCallback(() => dispatch({ type: 'CLOSE_WALLET_DIALOG' }), []),
    toggleDropdown: useCallback((open?: boolean) => dispatch({ type: 'TOGGLE_DROPDOWN', open }), []),
    
    setWalletLoading: useCallback((loading: boolean) => dispatch({ type: 'SET_WALLET_LOADING', loading }), []),
    setWithdrawing: useCallback((withdrawing: boolean) => dispatch({ type: 'SET_WITHDRAWING', withdrawing }), []),
    setCalculatingMax: useCallback((calculating: boolean) => dispatch({ type: 'SET_CALCULATING_MAX', calculating }), []),
    
    setTokens: useCallback((tokens: any[]) => dispatch({ type: 'SET_TOKENS', tokens }), []),
    setEthBalance: useCallback((balance: string) => dispatch({ type: 'SET_ETH_BALANCE', balance }), []),
    setTokenBalances: useCallback((balances: TokenBalances) => dispatch({ type: 'SET_TOKEN_BALANCES', balances }), []),
    updateTokenBalance: useCallback((token: string, balance: string) => dispatch({ type: 'UPDATE_TOKEN_BALANCE', token, balance }), []),
    
    setSelectedToken: useCallback((token: string) => dispatch({ type: 'SET_SELECTED_TOKEN', token }), []),
    setWithdrawAmount: useCallback((amount: string) => dispatch({ type: 'SET_WITHDRAW_AMOUNT', amount }), []),
    setRecipientAddress: useCallback((address: string) => dispatch({ type: 'SET_RECIPIENT_ADDRESS', address }), []),
    
    clearTransactionForm: useCallback(() => dispatch({ type: 'CLEAR_TRANSACTION_FORM' }), []),
    setError: useCallback((error: string | null) => dispatch({ type: 'SET_ERROR', error }), []),
    resetWalletState: useCallback(() => dispatch({ type: 'RESET_WALLET_STATE' }), []),
    
    // Complex action creators for multi-state operations
    startWalletDataFetch: useCallback(() => dispatch({ type: 'WALLET_DATA_FETCH_START' }), []),
    successWalletDataFetch: useCallback((ethBalance: string, tokenBalances: TokenBalances) => 
      dispatch({ type: 'WALLET_DATA_FETCH_SUCCESS', payload: { ethBalance, tokenBalances } }), []),
    errorWalletDataFetch: useCallback((error: string) => dispatch({ type: 'WALLET_DATA_FETCH_ERROR', error }), []),
    
    startTransaction: useCallback((token: string, amount: string, recipient: string) => 
      dispatch({ type: 'TRANSACTION_START', token, amount, recipient }), []),
    successTransaction: useCallback(() => dispatch({ type: 'TRANSACTION_SUCCESS' }), []),
    errorTransaction: useCallback((error: string) => dispatch({ type: 'TRANSACTION_ERROR', error }), []),
  };

  return {
    state,
    dispatch,
    ...actions,
  };
}