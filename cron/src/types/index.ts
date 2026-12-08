export interface CronConfig {
  schedule: string;
  endpoint: string;
  timeout: number;
}

export interface CronJobsConfig {
  // updateStatus: CronConfig;
  // sendNotifications: CronConfig;
  updateHyperlogueStatus: CronConfig;
  postPayoutRoot: CronConfig;
  pairSubmissions: CronConfig;
  processRefunds: CronConfig;
}

export interface ApiResponse {
  success: boolean;
  message: string;
  data?: any;
}