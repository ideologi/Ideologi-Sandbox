import axios, { AxiosError } from 'axios';
import { config } from '../config/config';
import { logger } from '../utils/logger';
import { ApiResponse } from '../types';

export class ApiService {
  private baseUrl: string;
  private headers: Record<string, string>;

  constructor() {
    this.baseUrl = config.apiBaseUrl;
    this.headers = {
      'Authorization': `Bearer ${config.apiKey}`,
      'Content-Type': 'application/json'
    };
  }

  async makeRequest(endpoint: string): Promise<ApiResponse> {
    try {
      const response = await axios.post(
        `${this.baseUrl}${endpoint}`,
        {},
        { headers: this.headers }
      );
      return { success: true, message: 'Success', data: response.data };
    } catch (error) {
      const axiosError = error as AxiosError;
      logger.error(`API request failed: ${endpoint}`, axiosError);
      return { success: false, message: axiosError?.message ?? 'Unknown error' };
    }
  }
}