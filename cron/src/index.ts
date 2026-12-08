import { CronService } from './services/cron.service';
import { logger } from './utils/logger';
import { app } from './api/server';

const cronService = new CronService();

process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  cronService.stop();
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received. Shutting down gracefully...');
  cronService.stop();
  process.exit(0);
});

// Define the port for the server
const PORT = process.env.PORT || 3000;

try {
  // Start cron service
  cronService.start();
  logger.info('Cron service started successfully');

  // Start Express server
  app.listen(PORT, () => {
    logger.info(`Express server listening on port ${PORT}`);
  });
} catch (error) {
  logger.error('Failed to start services:', error);
  process.exit(1);
}
