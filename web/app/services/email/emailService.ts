import { CreateEmailOptions, Resend } from "resend";
import { and, eq, isNotNull, inArray } from "drizzle-orm";
import { db } from "@/db";
import {
  hyperlogues,
  userRelationships,
  users,
  notifications,
  submissions
} from "@/db/schema";
import { env } from "@/env";
import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { EmailNotificationPayload, UserNotification, NotificationType, UserPIIForNotification, HyperlogueNotificationData } from "./types";
import { validatePIIAccess, validateServerContext } from "@/app/lib/server/utils";
import { decrypt } from "@/app/lib/utils/encryption";

// Initialize Resend for fallback
const resend = new Resend(env.RESEND_API_KEY);

// Import the getEmailTemplate function type directly
// This avoids the module resolution issue
import {
  getWelcomeEmailTemplate,
  getProfileUpdateEmailTemplate,
  getHyperlogueCancellationEmailTemplate,
  getHyperlogueApprovedEmailTemplate,
  getHyperlogueRejectedEmailTemplate,
  getHyperlogueCompletionEmailTemplate,
  getHyperlogueUnderValidationEmailTemplate,
  getHyperlogueRedemptionStartedEmailTemplate,
  getHyperlogueIncompleteEvaluationEmailTemplate,
  getHyperlogueCreatedEmailTemplate,
  getHyperlogueJoinedEmailTemplate,
  getHyperlogueEvaluationEmailTemplate,
  getUserFollowingCreatedEmailTemplate,
  getUserFollowingJoinedEmailTemplate,
  getFlaggedContentEmailTemplate,
  getContentFlagRecordEmailTemplate,
  getZeroDevLowGasAlertEmailTemplate,
  type ProfileUpdateField
} from "./emailTemplates";
import { addNotificationWithUserId } from "@/app/lib/server/notifications";
import { redactContent, redactText } from "@/app/lib/server/redaction";

const SENDER_EMAIL = env.SENDER_EMAIL;
const MODERATION_EMAILS = env.MODERATION_EMAILS;
const BOTTLENECK_API_URL = env.BOTTLENECK_API_URL;

/**
 * The handle shown as "@handle" in emails. Usernames are nullable, so this
 * falls back to the display name before giving up on a neutral word.
 */
function resolveHandle(user: {
  username?: string | null;
  displayName?: string | null;
}): string {
  return user.username || user.displayName || "member";
}

/** Look up a member's handle without pulling the rest of their PII. */
async function getHandleById(privyId: string): Promise<string> {
  const rows = await db
    .select({ username: users.username, displayName: users.displayName })
    .from(users)
    .where(eq(users.privyId, privyId))
    .limit(1);

  return rows.length ? resolveHandle(rows[0]) : "member";
}

/** Render a date for email copy, or a neutral phrase when it is missing. */
function formatDeadline(deadline: Date | string | null): string {
  if (!deadline) {
    return "no deadline set";
  }

  const parsed = new Date(deadline);
  if (Number.isNaN(parsed.getTime())) {
    return "no deadline set";
  }

  return parsed.toLocaleString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short",
  });
}

/**
 * Send email directly via Resend API (fallback method)
 */
async function sendEmailDirectly(to: string, subject: string, htmlContent: string, textContent: string) {
  try {
    const emailData: CreateEmailOptions = {
      from: SENDER_EMAIL,
      to,
      subject,
      html: htmlContent,
      text: textContent,
    };

    const response = await resend.emails.send(emailData);
    console.log("Successfully sent email directly via Resend");
    return response;
  } catch (error) {
    console.error("Error sending email directly:", error);
    throw error;
  }
}

/**
 * Send email with retry logic and fallback to direct Resend
 */
async function sendEmailWithRetry(to: string, subject: string, htmlContent: string, textContent: string, maxRetries: number = 3) {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await sendEmailToBottleneck(to, subject, htmlContent, textContent);
    } catch (error) {
      console.warn(`Email attempt ${attempt} failed for ${to}:`, error instanceof Error ? error.message : "Unknown error");

      if (attempt === maxRetries) {
        console.log(`All bottleneck attempts failed for ${to}, trying direct Resend...`);
        try {
          return await sendEmailDirectly(to, subject, htmlContent, textContent);
        } catch (fallbackError) {
          console.error(`Both bottleneck and direct email failed for ${to}:`, fallbackError);
          throw fallbackError;
        }
      }

      // Exponential backoff: wait 1s, 2s, 4s between retries
      const delay = 1000 * Math.pow(2, attempt - 1);
      await new Promise(resolve => setTimeout(resolve, delay));
    }
  }
}

/**
 * Send a copy of an email to every moderation inbox in MODERATION_EMAILS. Never
 * throws, so a failed copy can't stop the email it mirrors. Sends nothing when no
 * inboxes are configured.
 * @returns true when every configured inbox received the copy
 */
async function sendModerationCopies(subject: string, htmlContent: string, textContent: string): Promise<boolean> {
  const results = await Promise.allSettled(
    MODERATION_EMAILS.map((address) => sendEmailWithRetry(address, subject, htmlContent, textContent))
  );

  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error(`Failed to send "${subject}" to ${MODERATION_EMAILS[index]}:`, result.reason);
    }
  });

  return results.every((result) => result.status === "fulfilled");
}

/**
 * Send emails to multiple users in batches with proper rate limiting
 */
async function sendBatchEmails<T extends { id: string; email: string | null }>(
  users: T[],
  getEmailContent: (user: T) => { subject: string; htmlContent: string; textContent: string },
  batchSize: number = 10,
  delayBetweenBatches: number = 2000
): Promise<{ success: number; failed: number; errors: Array<{ userId: string; error: string }> }> {
  const results = {
    success: 0,
    failed: 0,
    errors: [] as Array<{ userId: string; error: string }>
  };

  console.log(`Starting batch email send to ${users.length} users in batches of ${batchSize}`);

  for (let i = 0; i < users.length; i += batchSize) {
    const batch = users.slice(i, i + batchSize);
    console.log(`Processing batch ${Math.floor(i / batchSize) + 1}/${Math.ceil(users.length / batchSize)} (${batch.length} emails)`);

    const batchPromises = batch.map(async (user) => {
      try {
        if (!user.email) {
          return { success: false, userId: user.id, error: "No email address" };
        }
        const { subject, htmlContent, textContent } = getEmailContent(user);
        await sendEmailWithRetry(user.email, subject, htmlContent, textContent);
        console.log(`Successfully sent email to user ${user.id}`);
        return { success: true, userId: user.id };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : "Unknown error";
        console.error(`Failed to send email to user ${user.id}:`, errorMessage);
        return { success: false, userId: user.id, error: errorMessage };
      }
    });

    const batchResults = await Promise.all(batchPromises);

    // Collect results
    batchResults.forEach(result => {
      if (result.success) {
        results.success++;
      } else {
        results.failed++;
        results.errors.push({ userId: result.userId, error: result.error || "Unknown error" });
      }
    });

    // Add delay between batches to avoid overwhelming services
    if (i + batchSize < users.length) {
      console.log(`Waiting ${delayBetweenBatches}ms before next batch...`);
      await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
    }
  }

  console.log(`Batch email completed: ${results.success} successful, ${results.failed} failed`);
  if (results.errors.length > 0) {
    console.error("Failed email details:", results.errors);
  }

  return results;
}

async function sendEmailToBottleneck(to: string, subject: string, htmlContent: string, textContent: string) {
  try {
    const response = await fetch(`${BOTTLENECK_API_URL!}/api/email`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: SENDER_EMAIL,
        to,
        subject,
        html: htmlContent,
        text: textContent,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Failed to send email to bottleneck. Status: ${response.status}, Error: ${errorText}`);
      throw new Error(`Email service responded with status ${response.status}: ${errorText}`);
    }

    const responseData = await response.json();
    console.log("Successfully sent email to bottleneck");
    return response;
  } catch (error) {
    console.error("Error sending email to bottleneck:", error);
    throw error;
  }
}

/**
 * Send a welcome email to a newly registered user
 * SECURITY: This function accesses PII and must only be called from server context
 * @param userId - The ID of the user
 * @returns Boolean indicating success
 * @throws Error if called from invalid context
 */
export async function sendWelcomeEmail(userId: string): Promise<boolean> {
  // SECURITY CHECK: Ensure server-only execution
  try {
    await validatePIIAccess();
  } catch (error) {
    console.error('SECURITY_AUDIT: sendWelcomeEmail called from invalid context');
    throw error;
  }

  // Get user data
  const user = await getUserForNotification(userId);
  if (!user) {
    console.log(`User ${userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getWelcomeEmailTemplate(resolveHandle(user));

    // Send email
    await sendEmailWithRetry(user.email!, subject, htmlContent, textContent);

    await addNotificationWithUserId(userId, `Welcome to Ideologi. Change your user settings in your profile.`, `/profile/settings`, "alert")
      .catch(error => console.error(`Error adding notification for sendWelcomeEmail`, error));

    console.log(`Sent welcome email to user ${userId}`);
    return true;
  } catch (error) {
    console.error(`Error sending welcome email to user ${userId}:`, error);
    return false;
  }
}

/**
 * Send a profile update notification email when a username or display name changes
 * SECURITY: This function accesses PII and must only be called from server context
 * @param userId - The ID of the user
 * @param updatedField - Which field the member changed
 * @returns Boolean indicating success
 * @throws Error if called from invalid context
 */
export async function sendProfileUpdateEmail(
  userId: string,
  updatedField: ProfileUpdateField,
): Promise<boolean> {
  // SECURITY CHECK: Ensure server-only execution
  try {
    await validatePIIAccess();
  } catch (error) {
    console.error('SECURITY_AUDIT: sendProfileUpdateEmail called from invalid context');
    throw error;
  }

  // Get user data
  const user = await getUserForNotification(userId);
  if (!user) {
    console.log(`User ${userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getProfileUpdateEmailTemplate(
      resolveHandle(user),
      updatedField,
    );

    // Send email
    await sendEmailWithRetry(user.email!, subject, htmlContent, textContent);

    await addNotificationWithUserId(userId, `Your profile has been updated.`, `/profile/settings`, "alert")
      .catch(error => console.error(`Error adding notification for sendProfileUpdateEmail`, error));

    console.log(`Sent profile update email to user ${userId}`);
    return true;
  } catch (error) {
    console.error(`Error sending profile update email to user ${userId}:`, error);
    return false;
  }
}

/**
 * INTERNAL FUNCTION - FOR EMAIL SERVICE USE ONLY
 *
 * This function retrieves sensitive user data (email, firstName, lastName, username)
 * specifically for email notification purposes. It should NEVER be used in
 * public-facing API endpoints or client-side code.
 *
 * Security Notes:
 * - Returns PII including email address
 * - No authorization checks performed - assumes server-side usage only
 * - Must only be called from within this email service module
 *
 * @param userId - The user's Privy ID
 * @returns User data for email notifications or null if not found
 */
/**
 * SECURITY CRITICAL: CONTAINS PII ACCESS
 * This function returns sensitive Personally Identifiable Information:
 * - email address
 * - firstName
 * - lastName
 * - username
 *
 * SECURITY REQUIREMENTS:
 * 1. MUST NEVER be exported from this module
 * 2. MUST ONLY be called from authenticated server contexts
 * 3. MUST ONLY be used for legitimate email notification purposes
 * 4. Accidental export could lead to PII leakage vulnerability
 *
 * IMPLEMENTED SECURITY MEASURES:
 * 1. Runtime server environment validation (prevents client-side execution)
 * 2. Authentication token validation (ensures legitimate access)
 * 3. Input sanitization (prevents injection attacks)
 * 4. Comprehensive error handling (prevents information leakage)
 * 5. Type safety (UserPIIForNotification interface)
 *
 * @param userId - The user's Privy ID to fetch notification data for
 * @returns User PII data for email notifications or null if not found
 * @throws Error if called from invalid context, without proper authentication, or with invalid input
 */
async function getUserForNotification(userId: string): Promise<UserPIIForNotification | null> {
  try {
    // SECURITY CHECK: Comprehensive validation for PII access
    // This validates both server context and authentication
    await validatePIIAccess();

    // SECURITY CHECK: Enhanced input validation to prevent injection attacks
    if (!userId || typeof userId !== 'string') {
      throw new Error('Invalid userId: must be a non-empty string');
    }

    // Trim and validate the userId format (basic sanitization)
    const sanitizedUserId = userId.trim();
    if (sanitizedUserId.length === 0) {
      throw new Error('Invalid userId: cannot be empty');
    }

    // Additional validation: check for suspicious patterns that might indicate injection attempts
    if (sanitizedUserId.includes('\x00') || sanitizedUserId.includes(';') || sanitizedUserId.includes('--')) {
      throw new Error('Invalid userId: contains prohibited characters');
    }
    const userData = await db
      .select({
        id: users.privyId,
        email: users.email,
        username: users.username,
        firstName: users.firstName,
        lastName: users.lastName,
        displayName: users.displayName,
      })
      .from(users)
      .where(eq(users.privyId, sanitizedUserId))
      .limit(1);

    if (userData.length === 0 || !userData[0].email) {
      return null;
    }

    // Decrypt email before returning
    const user = userData[0];
    const decryptedEmail = user.email ? decrypt(user.email) : null;
    
    if (!decryptedEmail) {
      return null;
    }

    // Type assertion is safe here because we know the structure matches UserPIIForNotification
    return {
      ...user,
      email: decryptedEmail
    } as UserPIIForNotification;
  } catch (error) {

    // Re-throw with generic message to prevent information leakage
    if (error instanceof Error && error.message.includes('SECURITY VIOLATION')) {
      throw error; // Re-throw security violations as-is
    }

    throw new Error('Failed to retrieve user data for notification');
  }
}


/**
 * SECURITY CRITICAL: CONTAINS BULK PII ACCESS
 * 
 * This function returns sensitive Personally Identifiable Information for ALL participants:
 * - email addresses for all hyperlogue participants
 * - firstName, lastName, username for all participants
 * - hyperlogue metadata
 * 
 * SECURITY REQUIREMENTS:
 * 1. MUST NEVER be exported from this module
 * 2. MUST ONLY be called from authenticated server contexts
 * 3. MUST ONLY be used for legitimate email notification purposes
 * 4. Accidental export could lead to BULK PII leakage vulnerability
 * 
 * IMPLEMENTED SECURITY MEASURES:
 * 1. Runtime server environment validation (prevents client-side execution)
 * 2. Authentication token validation (ensures legitimate access)
 * 3. Input sanitization (prevents injection attacks)
 * 4. Comprehensive error handling (prevents information leakage)
 * 6. Type safety (HyperlogueNotificationData interface)
 * 
 * @param hyperlogueId - The hyperlogue ID to fetch participant data for
 * @returns Hyperlogue participants PII data for email notifications
 * @throws Error if called from invalid context, without proper authentication, or with invalid input
 */
async function getUsersFromHyperlogueForNotification(hyperlogueId: string): Promise<HyperlogueNotificationData> {
  try {
    // SECURITY CHECK: Comprehensive validation for bulk PII access
    // This validates both server context and authentication
    await validatePIIAccess();

    // SECURITY CHECK: Enhanced input validation to prevent injection attacks
    if (!hyperlogueId || typeof hyperlogueId !== 'string') {
      throw new Error('Invalid hyperlogueId: must be a non-empty string');
    }

    // Trim and validate the hyperlogueId format (basic sanitization)
    const sanitizedHyperlogueId = hyperlogueId.trim();
    if (sanitizedHyperlogueId.length === 0) {
      throw new Error('Invalid hyperlogueId: cannot be empty');
    }

    // Additional validation: check for suspicious patterns that might indicate injection attempts
    if (sanitizedHyperlogueId.includes('\x00') || sanitizedHyperlogueId.includes(';') || sanitizedHyperlogueId.includes('--')) {
      throw new Error('Invalid hyperlogueId: contains prohibited characters');
    }

  // Get all participants through submissions
  const userDataPromise = db
    .select({
      id: users.privyId,
      email: users.email,
      username: users.username,
      firstName: users.firstName,
      lastName: users.lastName,
      displayName: users.displayName,
    })
    .from(submissions)
    .innerJoin(users, eq(submissions.userId, users.privyId))
    .where(eq(submissions.hyperlogueId, sanitizedHyperlogueId));

  // Get hyperlogue information and creator
  const hyperlogueDataPromise = db
    .select({
      id: hyperlogues.id,
      title: hyperlogues.title,
      moderationStatus: hyperlogues.moderationStatus,
      submissionDeadline: hyperlogues.submissionDeadline,
      evaluationCompletionDate: hyperlogues.evaluationCompletionDate,
      userId: hyperlogues.userId,
    })
    .from(hyperlogues)
    .where(eq(hyperlogues.id, sanitizedHyperlogueId))
    .limit(1);

  // Run queries in parallel
  const [participantData, hyperlogueData] = await Promise.all([
    userDataPromise,
    hyperlogueDataPromise
  ]);

  // If no hyperlogue found or no participants
  if (!hyperlogueData.length) {
    console.log(`Hyperlogue ${sanitizedHyperlogueId} not found.`);
    return { users: [], hyperlogueInfo: null };
  }

  // Get the hyperlogue creator
  const creatorData = await db
    .select({
      id: users.privyId,
      email: users.email,
      username: users.username,
      firstName: users.firstName,
      lastName: users.lastName,
      displayName: users.displayName,
    })
    .from(users)
    .where(eq(users.privyId, hyperlogueData[0].userId))
    .limit(1);

  // Combine all users (participants + creator) and ensure no duplicates
  const creatorUser = creatorData.length > 0 ? creatorData[0] : null;
  let allUsers = participantData;

  // Only add creator if not already in participants list
  if (creatorUser && !allUsers.some(user => user.id === creatorUser.id)) {
    allUsers = [...participantData, creatorUser];
  }

  // Filter out users without emails
  allUsers = allUsers.filter(user => user.email);

  if (allUsers.length === 0) {
    console.log(`No users with email found for hyperlogue ${sanitizedHyperlogueId}.`);
    return { users: [], hyperlogueInfo: null };
  }

  // Decrypt emails and type conversion: ensure all fields are properly typed
  const typedUsers: UserPIIForNotification[] = allUsers.map(user => {
    const decryptedEmail = user.email ? decrypt(user.email) : null;
    return {
      id: user.id,
      email: decryptedEmail!,  // Safe because we filtered out null emails
      username: user.username || '',
      firstName: user.firstName || undefined,
      lastName: user.lastName || undefined,
      displayName: user.displayName || undefined
    };
  }).filter(user => user.email); // Filter out any that failed to decrypt

  const typedHyperlogueInfo = {
    id: hyperlogueData[0].id,
    title: redactText(hyperlogueData[0].title, hyperlogueData[0].moderationStatus),
    submissionDeadline: new Date(hyperlogueData[0].submissionDeadline!),
    evaluationCompletionDate: hyperlogueData[0].evaluationCompletionDate,
    initiatorUsername: creatorUser ? resolveHandle(creatorUser) : "Unknown"
  };


    return { users: typedUsers, hyperlogueInfo: typedHyperlogueInfo };
  } catch (error) {
    // Re-throw with generic message to prevent information leakage
    if (error instanceof Error && error.message.includes('SECURITY VIOLATION')) {
      throw error; // Re-throw security violations as-is
    }
    
    throw new Error('Failed to retrieve hyperlogue notification data');
  }
}

export async function hyperlogueCancellationNotification(hyperlogueId: string) {
  // SECURITY CHECK: Ensure server-only execution for bulk PII access
  try {
    await validatePIIAccess();
  } catch (error) {
    console.error('SECURITY_AUDIT: hyperlogueCancellationNotification called from invalid context');
    throw error;
  }

  // Get users and hyperlogue data
  const result = await getUsersFromHyperlogueForNotification(hyperlogueId);
  if (!result.hyperlogueInfo || result.users.length === 0) {
    console.log(`Hyperlogue ${hyperlogueId} not found or has no users with emails.`);
    return false;
  }

  const { users, hyperlogueInfo } = result;
  const { title } = hyperlogueInfo;

  // The scheduled status job only cancels for one reason, so state it plainly.
  const cause = "The hyperlogue did not reach the minimum number of participants required to proceed.";

  try {
    // Filter users with emails and send emails in batches with retry logic
    const usersWithEmails = users.filter(user => user.email);
    const emailResults = await sendBatchEmails(
      usersWithEmails,
      (user) => {
        return getHyperlogueCancellationEmailTemplate(
          resolveHandle(user),
          title || 'Untitled hyperlogue',
          hyperlogueId,
          cause
        );
      },
      10, // batch size
      2000 // 2 second delay between batches
    );

    // Send notifications (can be done in parallel as they're internal)
    const notificationPromises = users.map(async (user) => {
      await addNotificationWithUserId(user.id, `The hyperlogue ${title} has been cancelled.`, `/hyperlogues`, "alert")
        .catch(error => console.error(`Error adding notification for hyperlogue cancellation`, error));
    });

    await Promise.all(notificationPromises);

    console.log(`Hyperlogue cancellation emails completed for ${hyperlogueId}: ${emailResults.success} successful, ${emailResults.failed} failed`);

    // Return success if at least some emails were sent
    return emailResults.success > 0;
  } catch (error) {
    console.error(`Error sending hyperlogue cancellation emails for hyperlogue ${hyperlogueId}:`, error);
    return false;
  }
}

/**
 * Send a notification email to the creator of a hyperlogue when it is approved
 * @param hyperlogueId - The ID of the approved hyperlogue
 * @returns Boolean indicating success
 */
export async function hyperlogueApprovedNotification(hyperlogueId: string): Promise<boolean> {
  // Get hyperlogue data
  const result = await db.select().from(hyperlogues).where(eq(hyperlogues.id, hyperlogueId)).limit(1);

  if (!result.length) {
    console.log(`Hyperlogue ${hyperlogueId} not found.`);
    return false;
  }

  const hyperlogue = redactContent(result[0]);

  // Get user data for the hyperlogue creator
  const user = await getUserForNotification(hyperlogue.userId);
  if (!user) {
    console.log(`User ${hyperlogue.userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getHyperlogueApprovedEmailTemplate(
      resolveHandle(user),
      hyperlogue.title || 'Your hyperlogue',
      hyperlogue.id
    );

    await Promise.all([
      sendEmailWithRetry(user.email!, subject, htmlContent, textContent),
      sendModerationCopies(subject, htmlContent, textContent),
    ]);

    console.log(`Sent hyperlogue approval email to user ${hyperlogue.userId}`);

    await addNotificationWithUserId(hyperlogue.userId, `Your hyperlogue ${hyperlogue.title} has been approved.`, `/hyperlogues/${hyperlogue.id}`, "alert")
      .catch(error => console.error(`Error adding notification for hyperlogue approval`, error));
    return true;
  } catch (error) {
    console.error(`Error sending hyperlogue approval email to user ${hyperlogue.userId}:`, error);
    return false;
  }
}


/**
 * Send a notification email to the creator of a hyperlogue when it is rejected
 * @param hyperlogueId - The ID of the rejected hyperlogue
 * @returns Boolean indicating success
 */
export async function hyperlogueRejectedNotification(hyperlogueId: string): Promise<boolean> {
  // Get hyperlogue data
  const result = await db.select().from(hyperlogues).where(eq(hyperlogues.id, hyperlogueId)).limit(1);

  if (!result.length) {
    console.log(`Hyperlogue ${hyperlogueId} not found.`);
    return false;
  }

  const hyperlogue = redactContent(result[0]);

  // Get user data for the hyperlogue creator
  const user = await getUserForNotification(hyperlogue.userId);
  if (!user) {
    console.log(`User ${hyperlogue.userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getHyperlogueRejectedEmailTemplate(
      resolveHandle(user),
      hyperlogue.title || 'Your hyperlogue',
      hyperlogue.id
    );

    // Send email
    await sendEmailWithRetry(user.email!, subject, htmlContent, textContent);

    console.log(`Sent hyperlogue rejection email to user ${hyperlogue.userId}`);

    await addNotificationWithUserId(hyperlogue.userId, `Your hyperlogue ${hyperlogue.title} has been rejected.`, `/hyperlogues/${hyperlogue.id}`, "alert")
      .catch(error => console.error(`Error adding notification for hyperlogue rejection`, error));
    return true;
  } catch (error) {
    console.error(`Error sending hyperlogue rejection email to user ${hyperlogue.userId}:`, error);
    return false;
  }
}

export async function hyperlogueCompletionNotification(hyperlogueId: string): Promise<boolean> {
  // SECURITY CHECK: Ensure server-only execution for bulk PII access
  try {
    await validatePIIAccess();
  } catch (error) {
    console.error('SECURITY_AUDIT: hyperlogueCompletionNotification called from invalid context');
    throw error;
  }

  const result = await getUsersFromHyperlogueForNotification(hyperlogueId);
  if (!result.hyperlogueInfo || result.users.length === 0) {
    console.log(`Hyperlogue ${hyperlogueId} not found or has no users with emails.`);
    return false;
  }

  const { users, hyperlogueInfo } = result;
  const { title, initiatorUsername, evaluationCompletionDate } = hyperlogueInfo;
  const evaluationDeadline = formatDeadline(evaluationCompletionDate);

  try {
    // Filter users with emails and send emails in batches with retry logic
    const usersWithEmails = users.filter(user => user.email);
    const emailResults = await sendBatchEmails(
      usersWithEmails,
      (user) => {
        return getHyperlogueCompletionEmailTemplate({
          handle: resolveHandle(user),
          initiatorHandle: initiatorUsername,
          hyperlogueTitle: title,
          evaluationDeadline,
          hyperlogueId,
        });
      },
      10, // batch size
      2000 // 2 second delay between batches
    );

    // Send notifications (can be done in parallel as they're internal)
    const notificationPromises = users.map(async (user) => {
      await addNotificationWithUserId(user.id, `Your hyperlogue ${title} has been completed.`, `/hyperlogues/${hyperlogueId}`, "alert")
        .catch(error => console.error(`Error adding notification for hyperlogue completion`, error));
    });

    await Promise.all(notificationPromises);

    console.log(`Hyperlogue completion emails completed for ${hyperlogueId}: ${emailResults.success} successful, ${emailResults.failed} failed`);

    // Return success if at least some emails were sent
    return emailResults.success > 0;
  } catch (error) {
    console.error(`Error sending hyperlogue completion emails for hyperlogue ${hyperlogueId}:`, error);
    return false;
  }
}

export async function hyperlogueUnderValidationNotification(hyperlogueId: string): Promise<boolean> {
  // Get hyperlogue data
  const result = await db.select().from(hyperlogues).where(eq(hyperlogues.id, hyperlogueId)).limit(1);

  if (!result.length) {
    console.log(`Hyperlogue ${hyperlogueId} not found.`);
    return false;
  }

  const hyperlogue = redactContent(result[0]);

  // Get user data for the hyperlogue creator
  const user = await getUserForNotification(hyperlogue.userId);
  if (!user) {
    console.log(`User ${hyperlogue.userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getHyperlogueUnderValidationEmailTemplate({
      handle: resolveHandle(user),
      hyperlogueTitle: hyperlogue.title || 'Your hyperlogue',
      validationDeadline: formatDeadline(hyperlogue.insightPublishingDate),
      hyperlogueId: hyperlogue.id,
    });

    // Send email
    await sendEmailWithRetry(user.email!, subject, htmlContent, textContent);

    console.log(`Sent hyperlogue under validation email to user ${hyperlogue.userId}`);

    await addNotificationWithUserId(hyperlogue.userId, `Your hyperlogue ${hyperlogue.title} is under validation.`, `/hyperlogues/${hyperlogue.id}`, "alert")
      .catch(error => console.error(`Error adding notification for hyperlogue under validation`, error));
    return true;
  } catch (error) {
    console.error(`Error sending hyperlogue under validation email to user ${hyperlogue.userId}:`, error);
    return false;
  }
}

export async function hyperlogueRedemptionStartedNotification(hyperlogueId: string): Promise<boolean> {
  const userDataPromise = db
    .select({
      id: users.privyId,
      email: users.email,
      username: users.username,
      firstName: users.firstName,
      lastName: users.lastName,
      displayName: users.displayName,
      submissionId: submissions.id,
    })
    .from(submissions)
    .innerJoin(users, eq(submissions.userId, users.privyId))
    .where(eq(submissions.hyperlogueId, hyperlogueId));

  const hyperlogueData = (await db.select().from(hyperlogues).where(eq(hyperlogues.id, hyperlogueId)).limit(1)).map(redactContent);

  const usersData = await userDataPromise;

  if (!usersData.length) {
    console.log(`No users found for hyperlogue ${hyperlogueId}.`);
    return false;
  }

  try {
    // Decrypt emails and filter users with emails
    const usersWithDecryptedEmails = usersData
      .map(user => ({
        ...user,
        email: user.email ? decrypt(user.email) : null
      }))
      .filter(user => user.email);
    
    const emailResults = await sendBatchEmails(
      usersWithDecryptedEmails,
      (user) => {
        return getHyperlogueRedemptionStartedEmailTemplate({
          handle: resolveHandle(user),
          hyperlogueTitle: hyperlogueData[0]?.title || 'Untitled hyperlogue',
          hyperlogueId,
          submissionId: user.submissionId,
        });
      },
      10, // batch size
      2000 // 2 second delay between batches
    );

    // Send notifications (can be done in parallel as they're internal)
    const notificationPromises = usersData.map(async (user) => {
      await addNotificationWithUserId(user.id, `Redemption has started for hyperlogue: ${hyperlogueData[0]?.title || 'Untitled hyperlogue'}`, `/hyperlogues/${hyperlogueId}`, "alert")
        .catch(error => console.error(`Error adding notification for hyperlogue redemption started`, error));
    });

    await Promise.all(notificationPromises);

    console.log(`Hyperlogue redemption emails completed for ${hyperlogueId}: ${emailResults.success} successful, ${emailResults.failed} failed`);

    // Return success if at least some emails were sent
    return emailResults.success > 0;
  } catch (error) {
    console.error(`Error sending hyperlogue redemption started emails for hyperlogue ${hyperlogueId}:`, error);
    return false;
  }
}

export async function hyperlogueIncompleteEvaluationNotification(hyperlogueId: string, userIds: string[]): Promise<boolean> {
  try {
    // Get users data
    const usersDataPromise = db
      .select({
        id: users.privyId,
        email: users.email,
        username: users.username,
        firstName: users.firstName,
        lastName: users.lastName,
        displayName: users.displayName,
      })
      .from(users)
      .where(inArray(users.privyId, userIds));

    // Get hyperlogue information
    const hyperlogueDataPromise = db
      .select({
        id: hyperlogues.id,
        title: hyperlogues.title,
        moderationStatus: hyperlogues.moderationStatus,
        submissionDeadline: hyperlogues.submissionDeadline,
        status: hyperlogues.status,
        userId: hyperlogues.userId,
      })
      .from(hyperlogues)
      .where(eq(hyperlogues.id, hyperlogueId))
      .limit(1);

    // Run queries in parallel
    const [usersData, hyperlogueData] = await Promise.all([
      usersDataPromise,
      hyperlogueDataPromise
    ]);

    if (!usersData.length) {
      console.log(`No users found for incomplete evaluation notification of hyperlogue ${hyperlogueId}.`);
      return false;
    }

    if (!hyperlogueData.length) {
      console.log(`Hyperlogue ${hyperlogueId} not found.`);
      return false;
    }

    const hyperlogueInfo = {
      id: hyperlogueData[0].id,
      title: redactText(hyperlogueData[0].title, hyperlogueData[0].moderationStatus),
      submissionDeadline: hyperlogueData[0].submissionDeadline,
      status: hyperlogueData[0].status,
    };

    try {
      // Decrypt emails and filter users with emails
      const usersWithDecryptedEmails = usersData
        .map(user => ({
          ...user,
          email: user.email ? decrypt(user.email) : null
        }))
        .filter(user => user.email);

      if (usersWithDecryptedEmails.length === 0) {
        console.log(`No users with emails found for incomplete evaluation notification for hyperlogue ${hyperlogueId}`);
        return true;
      }

      // Send emails in batches with retry logic
      const emailResults = await sendBatchEmails(
        usersWithDecryptedEmails,
        (user) => {
          return getHyperlogueIncompleteEvaluationEmailTemplate(
            resolveHandle(user),
            hyperlogueInfo
          );
        },
        10, // batch size
        2000 // 2 second delay between batches
      );

      console.log(`Hyperlogue incomplete evaluation emails completed for ${hyperlogueId}: ${emailResults.success} successful, ${emailResults.failed} failed`);

      // Return success if at least some emails were sent
      return emailResults.success > 0;
    } catch (error) {
      console.error(`Error sending hyperlogue incomplete evaluation emails for hyperlogue ${hyperlogueId}:`, error);
      return false;
    }
  } catch (error) {
    console.error(`Error sending hyperlogue incomplete evaluation emails for hyperlogue ${hyperlogueId}:`, error);
    return false;
  }
}

export async function hyperlogueCreatedNotification(hyperlogueId: string): Promise<boolean> {
  const result = await db.select().from(hyperlogues).where(eq(hyperlogues.id, hyperlogueId)).limit(1);

  if (!result.length) {
    console.log(`Hyperlogue ${hyperlogueId} not found.`);
    return false;
  }

  const hyperlogue = redactContent(result[0]);

  // Get user data for the hyperlogue creator
  const user = await getUserForNotification(hyperlogue.userId);
  if (!user) {
    console.log(`User ${hyperlogue.userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getHyperlogueCreatedEmailTemplate(
      resolveHandle(user),
      hyperlogue.title || 'Your hyperlogue',
      hyperlogue.id
    );

    await Promise.all([
      sendEmailWithRetry(user.email!, subject, htmlContent, textContent),
      sendModerationCopies(subject, htmlContent, textContent),
    ]);

    console.log(`Sent hyperlogue created email to user ${hyperlogue.userId}`);
    return true;
  } catch (error) {
    console.error(`Error sending hyperlogue created email to user ${hyperlogue.userId}:`, error);
    return false;
  }
}

export async function hyperlogueJoinedNotification(userId: string, hyperlogueId: string): Promise<boolean> {
  const result = await db.select().from(hyperlogues).where(eq(hyperlogues.id, hyperlogueId)).limit(1);

  if (!result.length) {
    console.log(`Hyperlogue ${hyperlogueId} not found.`);
    return false;
  }

  const hyperlogue = redactContent(result[0]);

  // Get user data for the hyperlogue creator
  const user = await getUserForNotification(userId);
  if (!user) {
    console.log(`User ${userId} not found or has no email.`);
    return false;
  }

  try {
    // Get email template
    const { subject, htmlContent, textContent } = getHyperlogueJoinedEmailTemplate({
      handle: resolveHandle(user),
      initiatorHandle: await getHandleById(hyperlogue.userId),
      hyperlogueTitle: hyperlogue.title || 'Your hyperlogue',
      submissionDeadline: formatDeadline(hyperlogue.submissionDeadline),
      hyperlogueId: hyperlogue.id,
    });

    // Send email
    await sendEmailWithRetry(user.email!, subject, htmlContent, textContent);

    console.log(`Sent hyperlogue joined email to user ${hyperlogue.userId}`);
    return true;
  } catch (error) {
    console.error(`Error sending hyperlogue joined email to user ${hyperlogue.userId}:`, error);
    return false;
  }
}

export async function hyperlogueUnderEvaluationNotification(hyperlogueId: string): Promise<boolean> {
  // SECURITY CHECK: Ensure server-only execution for bulk PII access
  try {
    await validatePIIAccess();
  } catch (error) {
    console.error('SECURITY_AUDIT: hyperlogueUnderEvaluationNotification called from invalid context');
    throw error;
  }

  const result = await getUsersFromHyperlogueForNotification(hyperlogueId);

  if (!result.hyperlogueInfo || result.users.length === 0) {
    console.log(`Hyperlogue ${hyperlogueId} not found or has no users with emails.`);
    return false;
  }

  const { users, hyperlogueInfo } = result;
  const { title, evaluationCompletionDate, initiatorUsername } = hyperlogueInfo;
  const evaluationDeadline = formatDeadline(evaluationCompletionDate);

  try {
    // Filter users with emails and send emails in batches with retry logic
    const usersWithEmails = users.filter(user => user.email);
    const emailResults = await sendBatchEmails(
      usersWithEmails,
      (user) => {
        return getHyperlogueEvaluationEmailTemplate({
          handle: resolveHandle(user),
          initiatorHandle: initiatorUsername,
          hyperlogueTitle: title || 'Untitled hyperlogue',
          evaluationDeadline,
          hyperlogueId,
        });
      },
      10, // batch size
      2000 // 2 second delay between batches
    );

    // Send notifications (can be done in parallel as they're internal)
    const notificationPromises = users.map(async (user) => {
      await addNotificationWithUserId(user.id, `Hyperlogue ${title} is now under evaluation.`, `/hyperlogues/${hyperlogueId}`, "alert")
        .catch(error => console.error(`Error adding notification for hyperlogue under evaluation`, error));
    });

    await Promise.all(notificationPromises);

    console.log(`Hyperlogue evaluation emails completed for ${hyperlogueId}: ${emailResults.success} successful, ${emailResults.failed} failed`);

    // Return success if at least some emails were sent
    return emailResults.success > 0;
  } catch (error) {
    console.error(`Error sending hyperlogue under evaluation emails for hyperlogue ${hyperlogueId}:`, error);
    return false;
  }
}

export async function userFollowingNotification(userId: string, action: "join" | "create", hyperlogueId: string) {
  try {
    // Get user data
    const user = await getUserForNotification(userId);
    if (!user) {
      console.error(`User not found for ID: ${userId}`);
      return false;
    }

    // Get hyperlogue data to include in the email
    const storedHyperlogue = await db.query.hyperlogues.findFirst({
      where: eq(hyperlogues.id, hyperlogueId),
      columns: {
        title: true,
        moderationStatus: true
      }
    });

    if (!storedHyperlogue) {
      console.error(`Hyperlogue not found for ID: ${hyperlogueId}`);
      return false;
    }
    const hyperlogue = redactContent(storedHyperlogue);

    // Get all followers of the user
    const followerRelations = await db.query.userRelationships.findMany({
      where: eq(userRelationships.followingId, userId),
      with: {
        follower: true
      }
    });

    const followers = followerRelations.map(relation => relation.follower);
    console.log(`Found ${followers.length} followers for user ${userId}`);

    if (followers.length === 0) {
      console.log(`No followers to notify for user ${userId}`);
      return true;
    }

    // Get the username to display in the email
    const initiatorUsername = resolveHandle(user);

    // Prepare email sending
    // Using the existing resend instance from the top of the file

    // Convert followers to valid notification recipients. Addresses are stored
    // encrypted, so they are decrypted here as they are everywhere else.
    const notificationRecipients: Array<UserNotification> = followers.map(follower => ({
      id: follower.privyId,
      email: (follower.email ? decrypt(follower.email) : null) || '',
      username: follower.username || '',
      firstName: follower.firstName || undefined,
      lastName: follower.lastName || undefined,
      displayName: follower.displayName || undefined
    })).filter(follower => follower.email); // Filter out followers whose address is missing or undecryptable

    // Send emails in batches with retry logic
    const emailResults = await sendBatchEmails(
      notificationRecipients,
      (recipient) => {
        const handle = resolveHandle(recipient);
        return action === 'create'
          ? getUserFollowingCreatedEmailTemplate(handle, initiatorUsername, hyperlogue.title, hyperlogueId)
          : getUserFollowingJoinedEmailTemplate(handle, initiatorUsername, hyperlogue.title, hyperlogueId);
      },
      5, // smaller batch size for follower notifications
      1500 // 1.5 second delay between batches
    );

    // Send platform notifications (can be done in parallel as they're internal)
    const notificationPromises = notificationRecipients.map(async (recipient) => {
      const actionText = action === 'create' ? 'created' : 'joined';
      const notificationTitle = action === 'create'
        ? `Someone you are following has initiated a hyperlogue`
        : `Someone you are connected to has joined a hyperlogue`;
      await addNotificationWithUserId(
        recipient.id,
        `${initiatorUsername} ${actionText} a hyperlogue: ${hyperlogue.title}`,
        `/hyperlogues/${hyperlogueId}`,
        'fyi',
        notificationTitle
      ).catch(error => console.error(`Error adding notification for user following`, error));
    });

    await Promise.all(notificationPromises);
    console.log(`Following notification emails completed: ${emailResults.success} successful, ${emailResults.failed} failed for user ${userId}`);

    return true;
  } catch (error) {
    console.error(`Error in userFollowingNotification for user ${userId}:`, error);
    return false;
  }
}

/**
 * Send flagged content notification email to user
 * @param userId The user ID who flagged the content
 * @param flagDetails Object containing flag information
 * @param responseType The type of response (received, accepted, rejected)
 * @returns Promise<boolean> indicating success
 */
export async function sendFlaggedContentNotification(
  userId: string,
  flagDetails: {
    hlTitle: string;
    insightTitle?: string;
    flagCreatedAt: string;
    currentStatus: string;
    userMessage: string;
  },
  responseType: 'received' | 'accepted' | 'rejected'
): Promise<boolean> {
  try {
    // Get user information
    const user = await db.query.users.findFirst({
      where: eq(users.privyId, userId),
      columns: {
        email: true,
        displayName: true,
        firstName: true,
        lastName: true,
        username: true
      }
    });

    if (!user || !user.email) {
      console.log(`User ${userId} not found or has no email address`);
      return false;
    }

    // Decrypt email
    const decryptedEmail = decrypt(user.email);
    if (!decryptedEmail) {
      console.log(`User ${userId} email could not be decrypted`);
      return false;
    }

    // Generate email template
    const emailTemplate = getFlaggedContentEmailTemplate(resolveHandle(user), flagDetails, responseType);

    await sendEmailWithRetry(decryptedEmail, emailTemplate.subject, emailTemplate.htmlContent, emailTemplate.textContent);

    // Also add a notification in the platform
    const notificationTitle = "Flagged Content Update";
    const notificationMessage = responseType === 'received'
      ? `Your flag report for "${flagDetails.hlTitle}" has been received and is under review.`
      : responseType === 'accepted'
      ? `Your flag report for "${flagDetails.hlTitle}" has been accepted. Thank you for helping maintain our community standards.`
      : `Your flag report for "${flagDetails.hlTitle}" has been reviewed. No violation was found.`;

    await addNotificationWithUserId(
      userId,
      notificationMessage,
      `/hyperlogues`, // Could be more specific if we have the hyperlogue ID
      'alert',
      notificationTitle
    );

    console.log(`Successfully sent flagged content notification to user ${userId} with response type: ${responseType}`);
    return true;
  } catch (error) {
    console.error(`Error sending flagged content notification to user ${userId}:`, error);
    return false;
  }
}

export async function sendContentFlagRecordEmail(details: {
  reportId: string;
  hlTitle: string;
  insightTitle?: string;
}): Promise<boolean> {
  try {
    const reportUrl = `${env.FRONTEND_BASE_URL}/admin/moderation?report=${encodeURIComponent(details.reportId)}`;
    const emailTemplate = getContentFlagRecordEmailTemplate({
      hlTitle: details.hlTitle,
      insightTitle: details.insightTitle,
      reportUrl,
    });

    return await sendModerationCopies(
      emailTemplate.subject,
      emailTemplate.htmlContent,
      emailTemplate.textContent,
    );
  } catch (error) {
    console.error("Failed to send content flag record email:", error);
    return false;
  }
}

export async function sendZeroDevLowGasAlert(details: {
  type: "erc20" | "verifying";
  chainId: number;
  balance: string;
  address: string;
}): Promise<{
  adminCount: number;
  success: number;
  failed: number;
  errors: Array<{ userId: string; error: string }>;
}> {
  await validateServerContext();

  const adminUsers = await db
    .select({
      id: users.privyId,
      email: users.email,
    })
    .from(users)
    .where(and(eq(users.role, "admin"), isNotNull(users.email)));

  const recipients = adminUsers
    .map((user) => {
      const email = user.email ? decrypt(user.email) : null;
      return email ? { id: user.id, email } : null;
    })
    .filter((user): user is { id: string; email: string } => Boolean(user));

  if (recipients.length === 0) {
    return {
      adminCount: 0,
      success: 0,
      failed: 0,
      errors: [],
    };
  }

  const emailTemplate = getZeroDevLowGasAlertEmailTemplate(details);
  const emailResults = await sendBatchEmails(recipients, () => emailTemplate);

  return {
    adminCount: recipients.length,
    ...emailResults,
  };
}
