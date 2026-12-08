import dotenv from 'dotenv';
import { CronJobsConfig } from '../types';

dotenv.config();

export const config = {
  apiBaseUrl: process.env.API_BASE_URL || 'http://localhost:3000',
  apiKey: process.env.API_KEY,
  cronJobs: {
    pairSubmissions: {
      schedule: '*/2 * * * *', // Every 5 minutes
      endpoint: '/api/cron/pair',
      timeout: 0.3 * 60 * 1000 // 2 minutes
    },
    processRefunds: {
      schedule: '*/5 * * * *', // Every 5 minutes
      endpoint: '/api/cron/refund',
      timeout: 0.3 // 15 minutes
    },
    updateHyperlogueStatus: {
      schedule: '*/2 * * * *', // Every 5 minutes
      endpoint: '/api/cron/update-hyperlogue-status',
      timeout: 0.3 * 60 * 1000 // 2 minutes
    },
    postPayoutRoot: {
      schedule: '*/2 * * * *', // Every 5 minutes
      endpoint: '/api/cron/post-payout-root',
      timeout: 0.3 * 60 * 1000 // 2 minutes
    }
  } as CronJobsConfig
};