import { HyperlogueStatus } from "@/app/lib/types/hyperlogue";
import { EmailNotificationPayload, EmailTemplate, NotificationType } from "./types";
import { env } from "@/env";
import { escapeHtml, richTextToPlainText } from "@/app/lib/server/sanitize";

interface UserNotification {
  id: string;
  email: string;
  username: string;
  firstName?: string;
  lastName?: string;
  displayName?: string;
}

// Header artwork renders at 520px wide, which fits the 600px body table once
// its 32px side padding is taken off.
const HEADER_IMAGE_WIDTH = 520;
// Original 640x512 artwork.
const HEADER_IMAGE_HEIGHT = 416;
// Redesigned 640x250 artwork.
const COMPACT_HEADER_IMAGE_HEIGHT = 203;

/**
 * Generate welcome email template for a new user
 * @param userName The user's name or username
 * @returns Email template with subject, HTML content and plain text content
 */
export function getWelcomeEmailTemplate(userName: string): EmailTemplate {
  const subject = "Welcome to Ideologi";

  const textContent = `
    WELCOME TO IDEOLOGI
    YOUR ACCOUNT IS APPROVED

    @${userName}

    We're honored to have you as a new member of our community! You now have full access to all of the features and functions available on our platform:

    - Join hyperlogues for rewards and recognition created by fellow Ideologists.
    - Review past hyperlogues and see what other members submitted to them.
    - Create new hyperlogues with topics of your choosing for other members to join.

    You can review our Terms & Conditions at ${env.FRONTEND_BASE_URL}/legal

    ${getTextBetaNotice("You are about to use a Beta version of our platform!")}

    Enter Ideologi: ${env.FRONTEND_BASE_URL}
  `;

  userName = escapeHtml(userName);

  const content = `
    <div style="text-align: center; padding-bottom: 28px;">
      <p style="${DISPLAY_SUBTITLE_STYLE}">YOUR ACCOUNT IS APPROVED</p>
    </div>
    ${getEmailHandle(userName)}
    <p style="${PARAGRAPH_STYLE}">We're honored to have you as a new member of our community! You now have full access to all of the features and functions available on our platform:</p>
    <ul style="margin: 0 0 16px; padding-left: 22px; font-family: ${BODY_FONT}; font-size: 15px; line-height: 1.6; color: #333333;">
      <li style="margin-bottom: 8px;">Join hyperlogues for rewards and recognition created by fellow <em>Ideologists</em>.</li>
      <li style="margin-bottom: 8px;">Review past hyperlogues and see what other members submitted to them.</li>
      <li>Create new hyperlogues with topics of your choosing for other members to join.</li>
    </ul>
    <p style="${PARAGRAPH_STYLE}">You can review our Terms &amp; Conditions, <a href="${env.FRONTEND_BASE_URL}/legal" style="color: #1155cc;">here</a>.</p>
    ${getEmailBetaNotice("You are about to use a Beta version of our platform!")}
    ${getEmailButton(env.FRONTEND_BASE_URL, "Enter")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "welcome-to-ideologi.png",
      title: "Welcome To Ideologi",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Which part of the member's identity changed. The same template covers both,
 * so the wording follows whichever field the caller actually updated.
 */
export type ProfileUpdateField =
  | "username"
  | "display name"
  | "username and display name";

// The designs word this two ways for returning members; one reading is enough.
const RETURNING_BETA_NOTICE =
  "Remember, you're using a Beta version of our platform!";

const PROFILE_UPDATE_HEADER_IMAGES: Record<ProfileUpdateField, EmailHeaderImage> = {
  username: {
    fileName: "username-updated.png",
    title: "Username Updated",
    height: COMPACT_HEADER_IMAGE_HEIGHT,
  },
  "display name": {
    fileName: "display-name-updated.png",
    title: "Display Name Updated",
    height: COMPACT_HEADER_IMAGE_HEIGHT,
  },
  "username and display name": {
    fileName: "username-and-display-name-updated.png",
    title: "Username & Display Name Updated",
    height: COMPACT_HEADER_IMAGE_HEIGHT,
  },
};

/**
 * Generate email template for a username or display name update
 * @param handle The member's username
 * @param updatedField Which field the member changed
 * @returns Email template with subject, HTML content and plain text content
 */
export function getProfileUpdateEmailTemplate(
  handle: string,
  updatedField: ProfileUpdateField = "username",
): EmailTemplate {
  const headerImage = PROFILE_UPDATE_HEADER_IMAGES[updatedField];
  const subject =
    headerImage.title.charAt(0) + headerImage.title.slice(1).toLowerCase();
  // Settings is the page that owns the username field; edit only covers the
  // display name and social links.
  const settingsHref = `${env.FRONTEND_BASE_URL}/profile/settings`;

  const textContent = `
    ${updatedField.toUpperCase()} UPDATED

    @${handle}

    We're sending this message to confirm that your ${updatedField} has been successfully updated in our system.

    If you have any further updates or need to make changes to your contact information, please log in to your account and edit your profile.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Re-enter Ideologi: ${settingsHref}
  `;

  handle = escapeHtml(handle);

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your ${updatedField} has been successfully updated in our system.</p>
    <p style="${PARAGRAPH_STYLE}">If you have any further updates or need to make changes to your contact information, please log in to your account and edit your profile.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(settingsHref, "Re-enter")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage,
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate email template for a deactivated account
 *
 * Nothing deactivates an account yet; this awaits a deactivation trigger.
 *
 * @param handle The member's username
 * @returns Email template with subject, HTML content and plain text content
 */
export function getAccountDeactivatedEmailTemplate(handle: string): EmailTemplate {
  const subject = "Account deactivated";
  const enterHref = env.FRONTEND_BASE_URL;

  const textContent = `
    ACCOUNT DEACTIVATED

    @${handle}

    We're sending this message to confirm that your account has been deactivated. Your profile is no longer visible to other members, and you will not receive hyperlogue notifications.

    If you would like to reactivate your account, contact us at ${SUPPORT_EMAIL} and we will restore your access.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Re-enter Ideologi: ${enterHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your account has been deactivated. Your profile is no longer visible to other members, and you will not receive hyperlogue notifications.</p>
    <p style="${PARAGRAPH_STYLE}">If you would like to reactivate your account, contact us at <a href="mailto:${SUPPORT_EMAIL}" style="color: #1155cc;">${SUPPORT_EMAIL}</a> and we will restore your access.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(enterHref, "Re-enter")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "account-deactivated.png",
      title: "Account Deactivated",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate email template for a deleted account
 *
 * Nothing deletes an account yet; this awaits a deletion trigger.
 *
 * @param handle The member's username
 * @returns Email template with subject, HTML content and plain text content
 */
export function getAccountDeletedEmailTemplate(handle: string): EmailTemplate {
  const subject = "Account deleted";
  const enterHref = env.FRONTEND_BASE_URL;

  const textContent = `
    ACCOUNT DELETED

    @${handle}

    We're sending this message to confirm that your account has been deleted, along with the profile information you gave us.

    You are welcome to create a new account at any time if you decide to rejoin the community.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Re-join Ideologi: ${enterHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your account has been deleted, along with the profile information you gave us.</p>
    <p style="${PARAGRAPH_STYLE}">You are welcome to create a new account at any time if you decide to rejoin the community.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(enterHref, "Re-join")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "account-deleted.png",
      title: "Account Deleted",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate cancellation notification email template for a hyperlogue
 * @param handle The recipient's username
 * @param hyperlogueTitle The title of the hyperlogue
 * @param hyperlogueId The ID of the hyperlogue, used by the details button
 * @param cause Why the hyperlogue was cancelled
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueCancellationEmailTemplate(
  handle: string,
  hyperlogueTitle: string,
  hyperlogueId: string,
  cause: string
): EmailTemplate {
  const subject = "Hyperlogue cancelled";
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;

  const textContent = `
    YOUR HYPERLOGUE IS CANCELLED

    @${handle}

    We're sending this message to notify you that your hyperlogue...

    ${hyperlogueTitle}

    ...has been cancelled. The reason for the cancellation is as follows:

    ${cause}

    You can try to recreate the hyperlogue again if you're still interested in doing so.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  handle = escapeHtml(handle);
  hyperlogueTitle = escapeHtml(hyperlogueTitle);
  cause = escapeHtml(cause);

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to notify you that your hyperlogue...</p>
    ${getEmailHighlight(hyperlogueTitle)}
    <p style="${PARAGRAPH_STYLE}">...has been cancelled. The reason for the cancellation is as follows:</p>
    <p style="${HANDLE_STYLE}">${cause}</p>
    <p style="${PARAGRAPH_STYLE}">You can try to recreate the hyperlogue again if you're still interested in doing so.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "hyperlogue-cancelled.png",
      title: "Hyperlogue Cancelled",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate approved notification email template for a hyperlogue
 * @param handle The initiator's username
 * @param hyperlogueTitle The title of the hyperlogue
 * @param hyperlogueId The ID of the hyperlogue, used by the details button
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueApprovedEmailTemplate(
  handle: string,
  hyperlogueTitle: string,
  hyperlogueId: string
): EmailTemplate {
  const subject = "Hyperlogue initiated";
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;

  const textContent = `
    YOUR HYPERLOGUE HAS BEEN APPROVED

    @${handle}

    The hyperlogue that you have submitted for review...

    ${hyperlogueTitle}

    ...has been approved. It is now published on our list of open hyperlogues and is available for participation.

    Make sure that you get the message out by posting invitations far and wide to make sure you have enough participants for your hyperlogue.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  handle = escapeHtml(handle);
  hyperlogueTitle = escapeHtml(hyperlogueTitle);

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">The hyperlogue that you have submitted for review...</p>
    ${getEmailHighlight(hyperlogueTitle)}
    <p style="${PARAGRAPH_STYLE}">...has been approved. It is now published on our list of open hyperlogues and is available for participation.</p>
    <p style="${PARAGRAPH_STYLE}">Make sure that you get the message out by posting invitations far and wide to make sure you have enough participants for your hyperlogue.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  // The artwork depicts "Hyperlogue Initiated": it was designed for this email
  // back when the approval event carried that name.
  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "hyperlogue-initiated.png",
      title: "Hyperlogue Initiated",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate rejected notification email template for a hyperlogue
 * @param handle The initiator's username
 * @param hyperlogueTitle The title of the hyperlogue
 * @param hyperlogueId The ID of the hyperlogue, used by the details button
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueRejectedEmailTemplate(
  handle: string,
  hyperlogueTitle: string,
  hyperlogueId: string
): EmailTemplate {
  const subject = "Hyperlogue declined";
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;
  const guidelinesHref = `${env.FRONTEND_BASE_URL}/legal/code-of-conduct`;

  const textContent = `
    HYPERLOGUE DECLINED

    @${handle}

    We are writing to inform you that your hyperlogue has been declined.

    ${hyperlogueTitle}

    You are invited to make changes to your hyperlogue and resubmit. Refer to the community guidelines at ${guidelinesHref} for possible changes to your submission.

    Thank you for your understanding and continued support.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  handle = escapeHtml(handle);
  hyperlogueTitle = escapeHtml(hyperlogueTitle);

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">We are writing to inform you that your hyperlogue has been declined.</p>
    ${getEmailHighlight(hyperlogueTitle)}
    <p style="${PARAGRAPH_STYLE}">You are invited to make changes to your hyperlogue and resubmit. Refer to the <a href="${guidelinesHref}" style="color: #1155cc;">community guidelines</a> for possible changes to your submission.</p>
    <p style="${PARAGRAPH_STYLE}">Thank you for your understanding and continued support.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "hyperlogue-declined.png",
      title: "Hyperlogue Declined",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

const COMPLETION_RESULTS = [
  "Your rank among all participants.",
  "Your mindshare score.",
  "Any participant feedback that you received.",
  "All of the insights, mindshares, and feedback exchanged by other participants.",
];

/**
 * Generate completion notification email template for a hyperlogue
 * @param handle The recipient's username
 * @param initiatorHandle The username of the hyperlogue's initiator
 * @param hyperlogueTitle The title of the hyperlogue
 * @param evaluationDeadline The formatted evaluation deadline
 * @param hyperlogueId The ID of the hyperlogue, used by the results button
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueCompletionEmailTemplate({
  handle,
  initiatorHandle,
  hyperlogueTitle,
  evaluationDeadline,
  hyperlogueId,
}: {
  handle: string;
  initiatorHandle: string;
  hyperlogueTitle: string;
  evaluationDeadline: string;
  hyperlogueId: string;
}): EmailTemplate {
  const subject = "Hyperlogue completed";
  const resultsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}/posted`;
  const summary = getSummaryLine([`@${initiatorHandle}`, hyperlogueTitle, evaluationDeadline]);
  const conclusion =
    "...has been successfully concluded. Thank you for your valuable participation and contributions. Your insights are highly appreciated and play a vital role in the value generated by our community. You may now review the results of the hyperlogue:";

  const textContent = `
    HYPERLOGUE COMPLETED

    @${handle}

    We're sending this message to confirm that your hyperlogue...

    ${summary}

    ${conclusion}

${getTextBullets(COMPLETION_RESULTS)}

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Results: ${resultsHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your hyperlogue...</p>
    ${getEmailHighlight(escapeHtml(summary))}
    <p style="${PARAGRAPH_STYLE}">${conclusion}</p>
    ${getEmailBullets(COMPLETION_RESULTS)}
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(resultsHref, "Results")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "hyperlogue-completed.png",
      title: "Hyperlogue Completed",
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate validation required notification email template for a hyperlogue
 * @param handle The initiator's username
 * @param hyperlogueTitle The title of the hyperlogue
 * @param validationDeadline The formatted validation deadline
 * @param hyperlogueId The ID of the hyperlogue, used by the validate button
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueUnderValidationEmailTemplate({
  handle,
  hyperlogueTitle,
  validationDeadline,
  hyperlogueId,
}: {
  handle: string;
  hyperlogueTitle: string;
  validationDeadline: string;
  hyperlogueId: string;
}): EmailTemplate {
  const subject = "Initiator validation required";
  // The validation control renders on the detail page for an eligible initiator.
  const validateHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;
  const summary = getSummaryLine([hyperlogueTitle, validationDeadline]);

  const textContent = `
    INITIATOR VALIDATION REQUIRED

    @${handle}

    We're sending this message to confirm that your hyperlogue...

    ${summary}

    ...has ended. It's now time for you to fulfill your Initiator obligations by validating the results so that your participants may review the results and receive their share of crowdfunding rewards.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Validate: ${validateHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your hyperlogue...</p>
    ${getEmailHighlight(escapeHtml(summary))}
    <p style="${PARAGRAPH_STYLE}">...has ended. It's now time for you to fulfill your Initiator obligations by validating the results so that your participants may review the results and receive their share of crowdfunding rewards.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(validateHref, "Validate")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "initiator-validation-required.png",
      title: "Initiator Validation Required",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate redemption started notification email template for a hyperlogue
 * @param handle The recipient's username
 * @param hyperlogueTitle The title of the hyperlogue
 * @param hyperlogueId The ID of the hyperlogue
 * @param submissionId The recipient's submission, which carries the claim control
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueRedemptionStartedEmailTemplate({
  handle,
  hyperlogueTitle,
  hyperlogueId,
  submissionId,
}: {
  handle: string;
  hyperlogueTitle: string;
  hyperlogueId: string;
  submissionId?: string;
}): EmailTemplate {
  const subject = "Your rewards are available";
  // The claim control lives on the member's own insight; without a submission
  // to point at, the results page is where that insight is reached from.
  const redeemHref = submissionId
    ? `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}/insight/details?submissionId=${encodeURIComponent(submissionId)}`
    : `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}/posted`;

  const textContent = `
    YOUR REWARDS ARE AVAILABLE

    @${handle}

    ${hyperlogueTitle}

    The rewards received for your participation are now available for redemption. You'll see how your insight compared to those submitted by other participants. We also encourage you to review all of the additional insights that you weren't able to evaluate.

    We look forward to your participation in upcoming series of hyperlogues.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Redeem: ${redeemHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    ${getEmailHighlight(escapeHtml(hyperlogueTitle))}
    <p style="${PARAGRAPH_STYLE}">The rewards received for your participation are now available for redemption. You'll see how your insight compared to those submitted by other participants. We also encourage you to review all of the additional insights that you weren't able to evaluate.</p>
    <p style="${PARAGRAPH_STYLE}">We look forward to your participation in upcoming series of hyperlogues.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(redeemHref, "Redeem")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "your-rewards-are-available.png",
      title: "Your Rewards Are Available",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate incomplete evaluation notification email template for a hyperlogue
 * @param handle The recipient's username
 * @param hyperlogueInfo Object containing hyperlogue details
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueIncompleteEvaluationEmailTemplate(
  handle: string,
  hyperlogueInfo: {
    id: string;
    title: string;
    submissionDeadline: string | null;
    status: string | null;
  }
): EmailTemplate {
  const subject = "Evaluation incomplete";
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueInfo.id}`;
  const endDate = hyperlogueInfo.submissionDeadline
    ? new Date(hyperlogueInfo.submissionDeadline).toLocaleDateString()
    : "N/A";
  const summary = getSummaryLine([hyperlogueInfo.title, endDate]);

  const textContent = `
    EVALUATION INCOMPLETE

    @${handle}

    This is to inform you that you did not complete all of the evaluation pairs assigned to you in the hyperlogue.

    ${summary}

    Completing these evaluations is crucial for ensuring a comprehensive and fair assessment process.

    Thank you for your participation with Ideologi.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  handle = escapeHtml(handle);

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">This is to inform you that you did not complete all of the evaluation pairs assigned to you in the hyperlogue.</p>
    ${getEmailHighlight(escapeHtml(summary))}
    <p style="${PARAGRAPH_STYLE}">Completing these evaluations is crucial for ensuring a comprehensive and fair assessment process.</p>
    <p style="${PARAGRAPH_STYLE}">Thank you for your participation with Ideologi.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "evaluation-incomplete.png",
      title: "Evaluation Incomplete",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate created notification email template for a hyperlogue
 * @param handle The initiator's username
 * @param hyperlogueTitle The title of the hyperlogue
 * @param hyperlogueId The ID of the hyperlogue, used by the re-enter button
 * @param reviewWindow How long moderator review is expected to take, if known
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueCreatedEmailTemplate(
  handle: string,
  hyperlogueTitle: string,
  hyperlogueId: string,
  reviewWindow?: string
): EmailTemplate {
  const subject = "Hyperlogue submitted";
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;

  // The platform has no moderator review SLA to quote yet, so the sentence
  // drops the timeframe rather than promising one.
  const reviewSentence = reviewWindow
    ? `Review of your hyperlogue will take no longer than ${escapeHtml(reviewWindow)}.`
    : "Review of your hyperlogue will be completed as soon as possible.";

  const textContent = `
    HYPERLOGUE SUBMITTED

    @${handle}

    We're sending this message to confirm that your hyperlogue...

    ${hyperlogueTitle}

    ...has been submitted for review by our platform moderators.

    ${reviewWindow ? `Review of your hyperlogue will take no longer than ${reviewWindow}.` : "Review of your hyperlogue will be completed as soon as possible."} In the meantime, you can return to the platform to join hyperlogues created by fellow Ideologists.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  handle = escapeHtml(handle);
  hyperlogueTitle = escapeHtml(hyperlogueTitle);

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your hyperlogue...</p>
    ${getEmailHighlight(hyperlogueTitle)}
    <p style="${PARAGRAPH_STYLE}">...has been submitted for review by our platform moderators.</p>
    <p style="${PARAGRAPH_STYLE}">${reviewSentence} In the meantime, you can return to the platform to join hyperlogues created by fellow <em>Ideologists</em>.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "hyperlogue-submitted.png",
      title: "Hyperlogue Submitted",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate insight submitted notification email template for a hyperlogue
 * @param handle The participant's username
 * @param initiatorHandle The username of the hyperlogue's initiator
 * @param hyperlogueTitle The title of the hyperlogue
 * @param submissionDeadline The formatted submission deadline
 * @param hyperlogueId The ID of the hyperlogue, used by the details button
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueJoinedEmailTemplate({
  handle,
  initiatorHandle,
  hyperlogueTitle,
  submissionDeadline,
  hyperlogueId,
}: {
  handle: string;
  initiatorHandle: string;
  hyperlogueTitle: string;
  submissionDeadline: string;
  hyperlogueId: string;
}): EmailTemplate {
  const subject = "Insight submitted";
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;
  const summary = getSummaryLine([`@${initiatorHandle}`, hyperlogueTitle, submissionDeadline]);

  const textContent = `
    INSIGHT SUBMITTED

    @${handle}

    We're sending this message to confirm that your insight has been submitted for the following hyperlogue:

    ${summary}

    Make sure that you return to the hyperlogue once the evaluation phase has begun. If you know of anyone else who may be interested in participating, forward this message to them.

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your insight has been submitted for the following hyperlogue:</p>
    ${getEmailHighlight(escapeHtml(summary))}
    <p style="${PARAGRAPH_STYLE}">Make sure that you return to the hyperlogue once the evaluation phase has begun. If you know of anyone else who may be interested in participating, forward this message to them.</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "insight-submitted.png",
      title: "Insight Submitted",
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

/**
 * Generate email template for notifying followers when a user they follow creates a hyperlogue
 * @param userName The follower's name or username
 * @param initiatorUsername The username of the person they're following
 * @param hyperlogueTitle The title of the hyperlogue
 * @returns Email template with subject, HTML content and plain text content
 */
const FOLLOWING_EVALUATION_NOTE =
  "The evaluation period will start soon! Evaluations are the most important aspect of our platform, and during this evaluation period, we encourage you to diligently review and give feedback for the insights you evaluate.";

/**
 * Shared body for the two follower notifications, which differ in the action
 * they report and in how they describe the connection.
 */
function getFollowingEmailTemplate({
  title,
  subject,
  lead,
  headerImage,
  handle,
  initiatorHandle,
  hyperlogueTitle,
  hyperlogueId,
}: {
  title: string;
  subject: string;
  lead: string;
  headerImage: EmailHeaderImage;
  handle: string;
  initiatorHandle: string;
  hyperlogueTitle: string;
  hyperlogueId: string;
}): EmailTemplate {
  const detailsHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}`;
  const summary = getSummaryLine([`@${initiatorHandle}`, hyperlogueTitle]);

  const textContent = `
    ${title.toUpperCase()}

    @${handle}

    ${lead}

    ${summary}

    ${FOLLOWING_EVALUATION_NOTE}

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Details: ${detailsHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">${escapeHtml(lead)}</p>
    ${getEmailHighlight(escapeHtml(summary))}
    <p style="${PARAGRAPH_STYLE}">${FOLLOWING_EVALUATION_NOTE}</p>
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(detailsHref, "Details")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage,
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

export function getUserFollowingCreatedEmailTemplate(
  handle: string,
  initiatorHandle: string,
  hyperlogueTitle: string,
  hyperlogueId: string
): EmailTemplate {
  return getFollowingEmailTemplate({
    title: "Hyperlogue Initiated",
    subject: "Hyperlogue initiated",
    lead: "Someone you are following has initiated a hyperlogue.",
    headerImage: {
      fileName: "hyperlogue-initiated-single-line.png",
      title: "Hyperlogue Initiated",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
    handle,
    initiatorHandle,
    hyperlogueTitle,
    hyperlogueId,
  });
}

/**
 * Generate email template for notifying followers when a user they follow joins a hyperlogue
 * @param userName The follower's name or username
 * @param initiatorUsername The username of the person they're following
 * @param hyperlogueTitle The title of the hyperlogue
 * @returns Email template with subject, HTML content and plain text content
 */
export function getUserFollowingJoinedEmailTemplate(
  handle: string,
  initiatorHandle: string,
  hyperlogueTitle: string,
  hyperlogueId: string
): EmailTemplate {
  return getFollowingEmailTemplate({
    title: "Participation Alert",
    subject: "Participation alert",
    lead: "Someone you are connected to has joined a hyperlogue.",
    headerImage: {
      fileName: "participation-alert.png",
      title: "Participation Alert",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
    handle,
    initiatorHandle,
    hyperlogueTitle,
    hyperlogueId,
  });
}

const EVALUATION_WARNING =
  "IMPORTANT: Failure to complete your evaluations will result in forfeit of all financial rewards, as defined in the smart contract signed by you and the initiator of the hyperlogue.";

/**
 * Generate evaluation phase notification email template for a hyperlogue
 * @param handle The participant's username
 * @param initiatorHandle The username of the hyperlogue's initiator
 * @param hyperlogueTitle The title of the hyperlogue
 * @param evaluationDeadline The formatted evaluation deadline
 * @param hyperlogueId The ID of the hyperlogue, used by the evaluate button
 * @returns Email template with subject, HTML content and plain text content
 */
export function getHyperlogueEvaluationEmailTemplate({
  handle,
  initiatorHandle,
  hyperlogueTitle,
  evaluationDeadline,
  hyperlogueId,
}: {
  handle: string;
  initiatorHandle: string;
  hyperlogueTitle: string;
  evaluationDeadline: string;
  hyperlogueId: string;
}): EmailTemplate {
  const subject = "Evaluation phase initiated";
  const evaluateHref = `${env.FRONTEND_BASE_URL}/hyperlogues/${hyperlogueId}/evaluation`;
  const summary = getSummaryLine([`@${initiatorHandle}`, hyperlogueTitle, evaluationDeadline]);

  const textContent = `
    EVALUATION PHASE INITIATED

    @${handle}

    We're sending this message to confirm that your hyperlogue...

    ${summary}

    ...is waiting for you to evaluate the insights of other participants. Make sure that you complete the evaluation matches assigned to you before the evaluation phase has ended.

    ${EVALUATION_WARNING}

    ${SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Evaluate: ${evaluateHref}
  `;

  const content = `
    ${getEmailHandle(escapeHtml(handle))}
    <p style="${PARAGRAPH_STYLE}">We're sending this message to confirm that your hyperlogue...</p>
    ${getEmailHighlight(escapeHtml(summary))}
    <p style="${PARAGRAPH_STYLE}">...is waiting for you to evaluate the insights of other participants. Make sure that you complete the evaluation matches assigned to you before the evaluation phase has ended.</p>
    ${getEmailWarning(EVALUATION_WARNING)}
    ${getEmailSignOff()}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(evaluateHref, "Evaluate")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "evaluation-phase-initiated.png",
      title: "Evaluation Phase Initiated",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

const MODERATION_SIGN_OFF = "Moderation Team";

/**
 * Generate flagged content notification email template
 * @param handle The reporting member's username
 * @param flagDetails Object containing flag information
 * @param responseType The type of response (received, accepted, rejected)
 * @returns Email template with subject, HTML content and plain text content
 */
export function getFlaggedContentEmailTemplate(
  handle: string,
  flagDetails: {
    hlTitle: string;
    insightTitle?: string;
    flagCreatedAt: string;
    currentStatus: string;
    userMessage: string;
  },
  responseType: 'received' | 'accepted' | 'rejected'
): EmailTemplate {
  const subject = "Flagged content";

  const responseMessages = {
    received: "We are reviewing the situation and will let you know when a decision has been made.",
    accepted: "We have assessed the situation and determined that a violation has occurred. Thank you for bringing this to our attention.",
    rejected: "We have assessed the situation and determined that a violation has not occurred. Thank you for your assistance in monitoring the platform."
  };

  // The flag is not tied to a page the reporter can act on, so the button
  // simply returns them to the platform.
  const enterHref = env.FRONTEND_BASE_URL;

  // Reduce all user-controlled fields to readable plain text first; this is what
  // the plain-text email shows and the basis for the HTML-escaped version below.
  handle = richTextToPlainText(handle);
  flagDetails = {
    ...flagDetails,
    hlTitle: richTextToPlainText(flagDetails.hlTitle),
    insightTitle: flagDetails.insightTitle
      ? richTextToPlainText(flagDetails.insightTitle)
      : flagDetails.insightTitle,
    userMessage: richTextToPlainText(flagDetails.userMessage),
  };

  const textContent = `
    FLAGGED CONTENT

    @${handle}

    Thank you for reaching out to our moderation team. I am writing in response to your Flagged Content regarding "${flagDetails.hlTitle}".

    Flag Details:
    * HL Title: ${flagDetails.hlTitle}
    ${flagDetails.insightTitle ? `* Insight Title: ${flagDetails.insightTitle}` : ''}
    * Flag Created At: ${flagDetails.flagCreatedAt}
    * Current Status: ${flagDetails.currentStatus}

    Your message:
    ${flagDetails.userMessage}

    ${responseMessages[responseType]}

    ${MODERATION_SIGN_OFF}

    ${getTextBetaNotice(RETURNING_BETA_NOTICE)}

    Re-enter Ideologi: ${enterHref}
  `;

  // Entity-encode the (already plain-text) fields for safe interpolation into HTML.
  handle = escapeHtml(handle);
  flagDetails = {
    ...flagDetails,
    hlTitle: escapeHtml(flagDetails.hlTitle),
    insightTitle: flagDetails.insightTitle
      ? escapeHtml(flagDetails.insightTitle)
      : flagDetails.insightTitle,
    userMessage: escapeHtml(flagDetails.userMessage),
  };

  const flagFields = [
    `<strong>HL Title:</strong> ${flagDetails.hlTitle}`,
    ...(flagDetails.insightTitle
      ? [`<strong>Insight Title:</strong> ${flagDetails.insightTitle}`]
      : []),
    `<strong>Flag Created At:</strong> ${flagDetails.flagCreatedAt}`,
    `<strong>Current Status:</strong> ${flagDetails.currentStatus}`,
  ];

  const content = `
    ${getEmailHandle(handle)}
    <p style="${PARAGRAPH_STYLE}">Thank you for reaching out to our moderation team. I am writing in response to your Flagged Content regarding "<strong>${flagDetails.hlTitle}</strong>".</p>
    <p style="${PARAGRAPH_STYLE}"><strong>Flag Details:</strong></p>
    ${getEmailBullets(flagFields)}
    <p style="${PARAGRAPH_STYLE}"><strong>Your message:</strong></p>
    <p style="${PARAGRAPH_STYLE} background-color: #f9f9f9; padding: 15px; border-left: 4px solid #111111;">${flagDetails.userMessage}</p>
    <p style="${PARAGRAPH_STYLE}">${responseMessages[responseType]}</p>
    ${getEmailSignOff(MODERATION_SIGN_OFF)}
    ${getEmailBetaNotice(RETURNING_BETA_NOTICE)}
    ${getEmailButton(enterHref, "Re-enter")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "flagged-content.png",
      title: "Flagged Content Acknowledged",
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

export function getContentFlagRecordEmailTemplate(details: {
  hlTitle: string;
  insightTitle?: string;
  reportUrl: string;
}): EmailTemplate {
  const subject = "Flagged content reported";
  const title = escapeHtml(richTextToPlainText(details.hlTitle));
  const insightTitle = details.insightTitle
    ? escapeHtml(richTextToPlainText(details.insightTitle))
    : null;
  const reportUrl = escapeHtml(details.reportUrl);
  const plainTitle = richTextToPlainText(details.hlTitle);
  const plainInsight = details.insightTitle
    ? richTextToPlainText(details.insightTitle)
    : null;

  const textContent = `
    A new content report is waiting for review.

    Hyperlogue: ${plainTitle}
    ${plainInsight ? `Insight: ${plainInsight}` : ""}

    Open the report: ${details.reportUrl}
  `;

  const content = `
    <p style="${PARAGRAPH_STYLE}">A new content report is waiting for review.</p>
    <p style="${PARAGRAPH_STYLE}"><strong>Hyperlogue:</strong> ${title}</p>
    ${insightTitle ? `<p style="${PARAGRAPH_STYLE}"><strong>Insight:</strong> ${insightTitle}</p>` : ""}
    ${getEmailButton(reportUrl, "Review report")}
  `;

  const htmlContent = getHtmlLayout(subject, content, {
    renderHeading: false,
    headerImage: {
      fileName: "flagged-content-reported.png",
      title: "Flagged Content Reported",
      height: COMPACT_HEADER_IMAGE_HEIGHT,
    },
  });

  return {
    subject,
    htmlContent,
    textContent,
  };
}

export function getZeroDevLowGasAlertEmailTemplate(details: {
  type: "erc20" | "verifying";
  chainId: number;
  balance: string;
  address: string;
}): EmailTemplate {
  const subject = "Action required: ZeroDev paymaster balance is low";

  const textContent = `
    Action required: ZeroDev paymaster balance is low.

    ZeroDev reported that a paymaster requires attention.

    Type: ${details.type}
    Chain ID: ${details.chainId}
    Balance: ${details.balance}
    Address: ${details.address}

    Please refill the paymaster to avoid inconvenience.

    Ideologi Operations
  `;

  const content = `
    <p>ZeroDev reported that a paymaster requires attention.</p>
    <ul>
      <li><strong>Type:</strong> ${details.type}</li>
      <li><strong>Chain ID:</strong> ${details.chainId}</li>
      <li><strong>Balance:</strong> ${details.balance}</li>
      <li><strong>Address:</strong> ${details.address}</li>
    </ul>
    <p>Please refill the paymaster to avoid inconvenience.</p>
  `;

  const htmlContent = getHtmlLayout(subject, content);

  return {
    subject,
    htmlContent,
    textContent,
  };
}

// Web-safe stack only. Gmail strips @font-face and Outlook renders through
// Word, so Eurostile and Elliptical cannot reach recipients as live text.
const BODY_FONT = "Helvetica, Arial, sans-serif";

// Uppercase and tracked out to echo the Eurostile treatment in the designs.
const DISPLAY_TITLE_STYLE = `margin: 0; font-family: ${BODY_FONT}; font-size: 22px; font-weight: bold; letter-spacing: 2px; text-transform: uppercase; color: #111111;`;
const DISPLAY_SUBTITLE_STYLE = `margin: 8px 0 0; font-family: ${BODY_FONT}; font-size: 14px; font-weight: normal; letter-spacing: 1.5px; text-transform: uppercase; color: #444444;`;
const PARAGRAPH_STYLE = `margin: 0 0 16px; font-family: ${BODY_FONT}; font-size: 15px; line-height: 1.6; color: #333333;`;

const HANDLE_STYLE = `margin: 0 0 16px; font-family: ${BODY_FONT}; font-size: 15px; font-weight: bold; color: #111111;`;
const HIGHLIGHT_STYLE = `margin: 0 0 16px; font-family: ${BODY_FONT}; font-size: 15px; font-weight: bold; font-style: italic; color: #111111;`;
const SIGN_OFF = "Ideologi Association";
const SUPPORT_EMAIL = "help@ideologi.org";

/** The member's handle, shown above the body copy. */
function getEmailHandle(handle: string): string {
  return `<p style="${HANDLE_STYLE}">@${handle}</p>`;
}

/** A value the copy leans on, such as a hyperlogue title or a reason. */
function getEmailHighlight(value: string): string {
  return `<p style="${HIGHLIGHT_STYLE}">${value}</p>`;
}

/**
 * Joins the fields of a highlight line. Formatted deadlines carry their own
 * commas, so a middot is what keeps the fields readable as separate values.
 */
function getSummaryLine(fields: string[]): string {
  return fields.join(" \u00B7 ");
}

/** Bulleted list matching the body copy. Items are trusted HTML. */
function getEmailBullets(items: string[]): string {
  const listItems = items
    .map(
      (item, index) =>
        `<li style="${index === items.length - 1 ? "" : "margin-bottom: 8px;"}">${item}</li>`,
    )
    .join("\n      ");

  return `
    <ul style="margin: 0 0 16px; padding-left: 22px; font-family: ${BODY_FONT}; font-size: 15px; line-height: 1.6; color: #333333;">
      ${listItems}
    </ul>
  `;
}

/** Plain-text counterpart to getEmailBullets. */
function getTextBullets(items: string[]): string {
  return items.map((item) => `    - ${item}`).join("\n");
}

// Sampled from the design rather than approximated.
const WARNING_STYLE = `margin: 0 0 16px; font-family: ${BODY_FONT}; font-size: 15px; line-height: 1.6; color: #C01013;`;

/** Consequence notice, carried in the design's red. */
function getEmailWarning(body: string): string {
  return `<p style="${WARNING_STYLE}">${body}</p>`;
}

/**
 * Association sign-off that closes the account and hyperlogue emails.
 * Moderation replies sign as themselves, so the signer can be overridden.
 */
function getEmailSignOff(signer: string = SIGN_OFF): string {
  return `<p style="${HANDLE_STYLE} margin-top: 28px;">${signer}</p>`;
}

/** Horizontal rule and beta notice that close every redesigned email. */
function getEmailBetaNotice(lead: string): string {
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
      <tr><td style="padding: 8px 0 20px; border-top: 1px solid #111111;"></td></tr>
    </table>
    <p style="${PARAGRAPH_STYLE}"><strong>${lead}</strong> If you encounter any issues or need assistance, please do not hesitate to contact us at <a href="mailto:${SUPPORT_EMAIL}" style="color: #1155cc;">${SUPPORT_EMAIL}</a>.</p>
  `;
}

/** Plain-text counterpart to getEmailBetaNotice. */
function getTextBetaNotice(lead: string): string {
  return `${lead} If you encounter any issues or need assistance, please do not hesitate to contact us at ${SUPPORT_EMAIL}.`;
}

/**
 * Header artwork for a template. The nexus mark and the title are both baked
 * into the image, so it stands in for the logo and the heading together.
 */
interface EmailHeaderImage {
  /** File name within public/assets/email. */
  fileName: string;
  /** The title the artwork depicts, used as the alt text. */
  title: string;
  /** Rendered height in pixels; must keep the artwork's ratio at HEADER_IMAGE_WIDTH. */
  height?: number;
}

/**
 * Header artwork with the depicted title as styled alt text, so a blocked or
 * missing image still reads as the title rather than as broken artwork. The
 * dimensions are repeated as attributes because Outlook reserves the box from
 * those alone, and without a reserved box it drops the alt text entirely.
 */
function getEmailHeaderImage({
  fileName,
  title,
  height = HEADER_IMAGE_HEIGHT,
}: EmailHeaderImage): string {
  const src = `${env.FRONTEND_BASE_URL}/assets/email/${fileName}`;

  return `<img src="${src}" alt="${escapeHtml(title.toUpperCase())}" width="${HEADER_IMAGE_WIDTH}" height="${height}" style="display: block; width: ${HEADER_IMAGE_WIDTH}px; max-width: 100%; height: auto; border: 0; text-align: center; ${DISPLAY_TITLE_STYLE}">`;
}

/**
 * Centered call-to-action button. Built as a table because Outlook ignores
 * padding on inline anchors.
 */
function getEmailButton(href: string, label: string): string {
  return `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" align="center" style="margin: 0 auto;">
      <tr>
        <td align="center" bgcolor="#111111" style="border-radius: 4px;">
          <a href="${href}" style="display: inline-block; padding: 14px 44px; font-family: ${BODY_FONT}; font-size: 15px; font-weight: bold; letter-spacing: 2px; color: #ffffff; text-decoration: none;">${label.toUpperCase()}</a>
        </td>
      </tr>
    </table>
  `;
}

/**
 * Generate the HTML layout for an email.
 *
 * `renderHeading` prints the subject as the top heading, which is what the
 * templates that have not been redesigned yet still rely on. Redesigned
 * templates pass false and supply their own heading block.
 *
 * `headerImage` swaps the logo block for artwork that already carries both the
 * mark and the title; templates that pass it must not emit a title of their
 * own. Templates without artwork keep the logo and their text title.
 */
function getHtmlLayout(
  title: string,
  content: string,
  {
    renderHeading = true,
    headerImage,
  }: { renderHeading?: boolean; headerImage?: EmailHeaderImage } = {},
): string {
  const heading = renderHeading
    ? `<h1 style="${DISPLAY_TITLE_STYLE} margin-bottom: 20px;">${title.toUpperCase()}</h1>`
    : "";

  const header = headerImage
    ? getEmailHeaderImage(headerImage)
    : `<img src="${env.FRONTEND_BASE_URL}/assets/email-logo.png" alt="Ideologi" width="72" height="72" style="display: block; width: 72px; height: 72px; border: 0;">`;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${title}</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f4f4f4;">
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f4f4f4;">
        <tr>
          <td align="center" style="padding: 24px 12px;">
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="600" style="width: 600px; max-width: 600px; background-color: #ffffff; border: 1px solid #e5e5e5;">
              <tr>
                <td align="center" style="padding: 32px 32px 24px;">
                  ${header}
                </td>
              </tr>
              <tr>
                <td style="padding: 0 32px 32px;">
                  ${heading}
                  ${content}
                </td>
              </tr>
              <tr>
                <td style="padding: 20px 32px 32px; border-top: 1px solid #eeeeee;">
                  <p style="margin: 0 0 8px; font-family: ${BODY_FONT}; font-size: 12px; line-height: 1.5; color: #666666;">Ideologi. All rights reserved.</p>
                  <p style="margin: 0; font-family: ${BODY_FONT}; font-size: 12px; line-height: 1.5; color: #666666;">If you no longer wish to receive these emails, you can update your notification preferences in your <a href="${env.FRONTEND_BASE_URL}/profile/settings" style="color: #666666;">account settings</a>.</p>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </body>
    </html>
  `;
}
