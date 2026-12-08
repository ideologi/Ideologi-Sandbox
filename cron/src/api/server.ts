import express, { Request, Response, Router } from 'express';
import { EmailService } from '../services/email.service';
import { logger } from '../utils/logger';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Create Express app
const app = express();
app.use(express.json());

// Initialize email service with API key from environment variable
const emailService = new EmailService(process.env.RESEND_API_KEY || '');

// Create router for API endpoints
const apiRouter = Router();

// Health check endpoint
apiRouter.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok' });
  // Don't return anything from the handler
});

// Mount router to app with /api prefix
app.use('/api', apiRouter);

// Email sending endpoint
apiRouter.post('/email', async (req: Request, res: Response) => {
  try {
    logger.info("Request to send email using bottleneck")

    const { 
      from, 
      to, 
      subject, 
      html, 
      text, 
      replyTo, 
      cc, 
      bcc 
    } = req.body;
    
    // Validate required fields
    if (!from || !to || !subject) {
      res.status(400).json({ 
        error: 'Missing required fields. Required: from, to, and subject' 
      });
      return; // Just return, don't return the response object
    }
    
    // Ensure we have either html or text (Resend requires text at minimum)
    const emailText = text || (html ? 'Email content available in HTML format' : '');
    if (!emailText && !html) {
      res.status(400).json({
        error: 'Missing content: either html or text must be provided'
      });
      return; // Just return, don't return the response object
    }

    // Send email through rate-limited service
    const result = await Promise.race([
      emailService.sendEmail({
        from,
        to,
        subject,
        html,
        text: emailText,
        replyTo,
        cc,
        bcc
      }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Email send timed out')), 15000))
    ]);

    res.status(200).json({ 
      success: true,
    });
    return; // Just return, don't return the response object
  } catch (error: any) {
    logger.error('Error sending email:', error);
    res.status(500).json({ 
      error: 'Failed to send email',
      message: error.message
    });
    return; // Just return, don't return the response object
  }
});

export { app };
