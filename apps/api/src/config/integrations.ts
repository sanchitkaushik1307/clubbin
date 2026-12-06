import { v2 as cloudinary } from 'cloudinary';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import { Resend } from 'resend';
import { env, integrationStatus } from './env';
import { logger } from './logger';

// Cloudinary setup
if (integrationStatus.cloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

// Razorpay setup
const razorpayClient = integrationStatus.razorpay
  ? new Razorpay({
      key_id: env.RAZORPAY_KEY_ID,
      key_secret: env.RAZORPAY_KEY_SECRET,
    })
  : null;

// Resend setup
const resendClient = integrationStatus.resend ? new Resend(env.RESEND_API_KEY) : null;

export async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<{ delivered: boolean; mode: 'resend' | 'dev_log'; id?: string }> {
  if (!resendClient) {
    logger.info('Transactional email skipped (RESEND_API_KEY not configured)', {
      to: params.to,
      subject: params.subject,
    });
    return { delivered: false, mode: 'dev_log' };
  }

  try {
    const result = await resendClient.emails.send({
      from: env.EMAIL_FROM,
      to: params.to,
      subject: params.subject,
      html: params.html,
      text: params.text,
    });
    return { delivered: true, mode: 'resend', id: result.data?.id };
  } catch (err) {
    logger.error('Failed to send email via Resend', {
      error: err instanceof Error ? err.message : String(err),
    });
    return { delivered: false, mode: 'resend' };
  }
}

export async function uploadImageBuffer(
  buffer: Buffer,
  folder: string
): Promise<{ url: string; publicId: string } | null> {
  if (!integrationStatus.cloudinary) {
    return null;
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: `clubbin/${folder}`,
        resource_type: 'image',
        transformation: [{ width: 900, height: 900, crop: 'limit', quality: 'auto' }],
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed'));
        } else {
          resolve({ url: result.secure_url, publicId: result.public_id });
        }
      }
    );
    stream.end(buffer);
  });
}

export function getRazorpayClient(): Razorpay | null {
  return razorpayClient;
}

export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  if (!env.RAZORPAY_KEY_SECRET) return false;
  const body = `${params.orderId}|${params.paymentId}`;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_KEY_SECRET)
    .update(body)
    .digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(params.signature));
}

export function verifyRazorpayWebhookSignature(rawBody: Buffer | string, signature: string): boolean {
  if (!env.RAZORPAY_WEBHOOK_SECRET) return false;
  const expected = crypto
    .createHmac('sha256', env.RAZORPAY_WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');
  if (expected.length !== signature.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
