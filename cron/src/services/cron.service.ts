import cron from 'node-cron';
import { config } from '../config/config';
import { ApiService } from './api.service';
import { logger } from '../utils/logger';
import { CronConfig } from '../types';

export class CronService {
  private apiService: ApiService;
  private jobs: Map<string, cron.ScheduledTask>;

  constructor() {
    this.apiService = new ApiService();
    this.jobs = new Map();
  }

  start() {
    Object.entries(config.cronJobs).forEach(([jobName, jobConfig]) => {
      this.scheduleJob(jobName, jobConfig);
    });
    logger.info('All cron jobs scheduled');
  }

  private scheduleJob(jobName: string, jobConfig: CronConfig) {
    const task = cron.schedule(jobConfig.schedule, async () => {
      logger.info(`Running cron job: ${jobName}`);
      try {
        const result = await this.apiService.makeRequest(jobConfig.endpoint);
        if (result.success) {
          logger.info(`Cron job ${jobName} completed successfully`);
        } else {
          logger.error(`Cron job ${jobName} failed: ${result.message}`);
        }
      } catch (error) {
        logger.error(`Error in cron job ${jobName}:`, error);
      }
    });

    this.jobs.set(jobName, task);
    logger.info(`Scheduled cron job: ${jobName}`);
  }

  stop() {
    this.jobs.forEach((job, jobName) => {
      job.stop();
      logger.info(`Stopped cron job: ${jobName}`);
    });
    this.jobs.clear();
  }
}