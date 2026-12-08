import { Resend } from 'resend';
import Bottleneck from 'bottleneck';
import { logger } from '../utils/logger';
import Redis from "ioredis"

export class EmailService {
  private resend: Resend;
  private limiter!: Bottleneck; // definite assignment: set in constructor or process exits

  constructor(apiKey: string) {
    this.resend = new Resend(apiKey);

    // Determine whether to use Redis-backed limiter
    const useRedis = Boolean(process.env.REDIS_URL || process.env.REDIS_HOST);

    if (!useRedis) {
      throw new Error('Redis configuration is required: set REDIS_URL or REDIS_HOST');
    }

    if (useRedis) {
      const redisClient = process.env.REDIS_URL
        ? new Redis(process.env.REDIS_URL)
        : new Redis({
            host: process.env.REDIS_HOST,
            port: Number(process.env.REDIS_PORT) || 6379,
            password: process.env.REDIS_PASSWORD,
            db: Number(process.env.REDIS_DB) || 0,
            username: process.env.REDIS_USERNAME,
          });

      redisClient.on('error', (err: any) => {
        logger.error('Redis connection error:', err);
      });

      // Use Redis-backed Bottleneck for clustering across instances
      const connection = new (Bottleneck as any).IORedisConnection({ client: redisClient });

      // Configure rate limiter - adjust these values based on Resend's rate limits
      this.limiter = new Bottleneck({
        id: process.env.BOTTLENECK_ID || 'email-service',
        connection, // share Redis connection
        maxConcurrent: 1, // Maximum number of jobs running at the same time
        minTime: 700, // Minimum time between jobs in ms
        highWater: null,
      });

      logger.info('EmailService rate limiter: using Redis-backed connection');
    }

    // Add limiter events for monitoring
    this.limiter.on('error', (error: any) => {
      logger.error('Rate limiter error:', error);
    });

    this.limiter.on('dropped', (dropped: any) => {
      logger.warn('Email request dropped due to queue overflow:', dropped);
    });
  }

  /**
   * Send an email through Resend with rate limiting
   */
  async sendEmail(params: {
    from: string;
    to: string | string[];
    subject: string;
    html?: string;
    text: string;
    replyTo?: string;
    cc?: string | string[];
    bcc?: string | string[];
  }) {
    try {
      // Schedule the email sending through the rate limiter
      return await this.limiter.schedule(() => {
        logger.info(`Sending email to ${params.to}`);
        return this.resend.emails.send(params);
      });
    } catch (error) {
      logger.error('Failed to send email:', error);
      throw error;
    }
  }
}
