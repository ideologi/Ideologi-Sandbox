import { HyperlogueStatus } from '../constants';

export type UserRole = 'participant' | 'initiator';

export type HyperloguePhase = 'active' | 'evaluating' | 'complete';

export interface PaginationParams {
  query: string;
  currentPage: number;
}

export interface HyperlogueFilters {
  status?: HyperlogueStatus | HyperlogueStatus[];
  role?: UserRole;
  phase?: HyperloguePhase;
  userId?: string;
  deadline?: {
    before?: string;
    after?: string;
  };
}

export interface HyperlogueQueryResult<T = any> {
  hyperlogues: T[];
  count: number;
}