import { Request, Router } from 'express';
import { env, integrationStatus } from '../../config/env';
import {
  getRazorpayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../../config/integrations';
import { logger } from '../../config/logger';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middleware/auth';
import { AppError, asyncHandler } from '../../utils/errors';

const router = Router();

const PLANS = {
  monthly_499: {
    code: 'monthly_499',
    name: 'Clubbin Plus Monthly',
    amountInr: env.CLUBBIN_PLUS_MONTHLY_INR,
    durationDays: 30,
  },
  quarterly_1199: {
    code: 'quarterly_1199',
    name: 'Clubbin Plus Quarterly',
    amountInr: env.CLUBBIN_PLUS_QUARTERLY_INR,
    durationDays: 90,
  },
} as const;

router.get(
  '/plans',
  requireAuth,
  asyncHandler(async (req, res) => {
    const activeSubscription = await prisma.subscription.findFirst({
      where: {
        userId: req.user!.id,
        status: 'ACTIVE',
        currentPeriodEnd: { gt: new Date() },
      },
      orderBy: { currentPeriodEnd: 'desc' },
    });

    const payments = await prisma.payment.findMany({
      where: { userId: req.user!.id },
      orderBy: { createdAt: 'desc' },
      take: 10,
    });

    res.json({
      success: true,
      data: {
        razorpayConfigured: integrationStatus.razorpay,
        razorpayKeyId: integrationStatus.razorpay ? env.RAZORPAY_KEY_ID : null,
        plans: Object.values(PLANS),
        activeSubscription,
        payments,
      },
    });
  })
);

router.post(
  '/create-order',
  requireAuth,
  asyncHandler(async (req, res) => {
    const razorpay = getRazorpayClient();
    if (!razorpay) {
      throw new AppError(
        503,
        'Razorpay payment gateway is not configured in this environment. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to enable live payments.',
        'RAZORPAY_UNCONFIGURED'
      );
    }

    const planCode = req.body?.planCode === 'quarterly_1199' ? 'quarterly_1199' : 'monthly_499';
    const selectedPlan = PLANS[planCode];

    const order = await razorpay.orders.create({
      amount: selectedPlan.amountInr * 100,
      currency: 'INR',
      receipt: `clubbin_${req.user!.id.slice(0, 8)}_${Date.now()}`,
      notes: {
        userId: req.user!.id,
        planCode: selectedPlan.code,
      },
    });

    const payment = await prisma.payment.create({
      data: {
        userId: req.user!.id,
        amountInr: selectedPlan.amountInr,
        currency: 'INR',
        status: 'CREATED',
        razorpayOrderId: order.id,
        metadata: { planCode: selectedPlan.code },
      },
    });

    res.status(201).json({
      success: true,
      data: {
        orderId: order.id,
        amountPaise: order.amount,
        currency: order.currency,
        keyId: env.RAZORPAY_KEY_ID,
        paymentId: payment.id,
        plan: selectedPlan,
      },
    });
  })
);

router.post(
  '/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const razorpayOrderId = String(req.body?.razorpay_order_id || '');
    const razorpayPaymentId = String(req.body?.razorpay_payment_id || '');
    const razorpaySignature = String(req.body?.razorpay_signature || '');

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      throw new AppError(400, 'Missing Razorpay verification fields', 'MISSING_SIGNATURE');
    }

    const payment = await prisma.payment.findUnique({
      where: { razorpayOrderId },
    });

    if (!payment || payment.userId !== req.user!.id) {
      throw new AppError(404, 'Payment order not found', 'ORDER_NOT_FOUND');
    }

    const isValid = verifyRazorpayPaymentSignature({
      orderId: razorpayOrderId,
      paymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    if (!isValid) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });
      throw new AppError(400, 'Payment signature verification failed', 'INVALID_PAYMENT_SIGNATURE');
    }

    const planCode =
      (payment.metadata as { planCode?: string } | null)?.planCode === 'quarterly_1199'
        ? 'quarterly_1199'
        : 'monthly_499';
    const selectedPlan = PLANS[planCode];

    const result = await prisma.$transaction(async (tx) => {
      if (payment.status === 'CAPTURED' && payment.subscriptionId) {
        const sub = await tx.subscription.findUnique({ where: { id: payment.subscriptionId } });
        return { payment, subscription: sub };
      }

      const start = new Date();
      const end = new Date(start.getTime() + selectedPlan.durationDays * 24 * 60 * 60 * 1000);

      const subscription = await tx.subscription.create({
        data: {
          userId: req.user!.id,
          tier: 'CLUBBIN_PLUS',
          status: 'ACTIVE',
          planCode: selectedPlan.code,
          currentPeriodStart: start,
          currentPeriodEnd: end,
        },
      });

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'CAPTURED',
          razorpayPaymentId,
          razorpaySignature,
          subscriptionId: subscription.id,
        },
      });

      return { payment: updatedPayment, subscription };
    });

    res.json({ success: true, data: result });
  })
);

router.post(
  '/webhook',
  asyncHandler(async (req: Request & { rawBody?: Buffer }, res) => {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = req.rawBody ?? Buffer.from(JSON.stringify(req.body));

    if (!integrationStatus.razorpayWebhook || !signature) {
      throw new AppError(401, 'Webhook signature missing or unconfigured', 'WEBHOOK_UNAUTHORIZED');
    }

    const valid = verifyRazorpayWebhookSignature(rawBody, signature);
    if (!valid) {
      logger.warn('Rejected invalid Razorpay webhook signature');
      throw new AppError(401, 'Invalid webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = req.body as {
      event?: string;
      payload?: {
        payment?: {
          entity?: { id?: string; order_id?: string };
        };
      };
    };

    if (event.event === 'payment.captured') {
      const entity = event.payload?.payment?.entity;
      if (entity?.order_id && entity?.id) {
        const payment = await prisma.payment.findUnique({
          where: { razorpayOrderId: entity.order_id },
        });
        if (payment) {
          await prisma.$transaction(async (tx) => {
            if (payment.status !== 'CAPTURED') {
              const planCode =
                (payment.metadata as { planCode?: string } | null)?.planCode === 'quarterly_1199'
                  ? 'quarterly_1199'
                  : 'monthly_499';
              const durationDays = PLANS[planCode].durationDays;
              const start = new Date();
              const end = new Date(start.getTime() + durationDays * 24 * 60 * 60 * 1000);

              const sub = await tx.subscription.create({
                data: {
                  userId: payment.userId,
                  tier: 'CLUBBIN_PLUS',
                  status: 'ACTIVE',
                  planCode,
                  currentPeriodStart: start,
                  currentPeriodEnd: end,
                },
              });

              await tx.payment.update({
                where: { id: payment.id },
                data: {
                  status: 'CAPTURED',
                  razorpayPaymentId: entity.id,
                  webhookVerified: true,
                  subscriptionId: sub.id,
                },
              });
            } else {
              await tx.payment.update({
                where: { id: payment.id },
                data: { webhookVerified: true },
              });
            }
          });
        }
      }
    }

    res.json({ received: true });
  })
);

export const paymentsRouter = router;
