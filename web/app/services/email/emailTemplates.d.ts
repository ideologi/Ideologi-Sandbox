import { EmailNotificationPayload, EmailTemplate, NotificationType } from "./types";

/**
 * Generate email template for a hyperlogue notification
 * @param hyperlogue The hyperlogue notification payload
 * @param notificationType Optional custom notification type (overrides hyperlogue status)
 * @returns Email template with subject, HTML content and plain text content
 */
export function getEmailTemplate(
  hyperlogue: EmailNotificationPayload,
  notificationType?: NotificationType
): EmailTemplate;
