import { Ticket } from '../models/Ticket.js';
import { Payment } from '../models/Payment.js';
import { ApiError } from '../middleware/errorHandler.js';

export const PROMO_HOLD_WINDOW_MS = 10 * 60 * 1000;

export const DEFAULT_ATTRACTIVE_PROMOS = [
  {
    code: 'INDIA20',
    title: 'India Fest Special',
    description: 'Flat 20% off on your ticket subtotal',
    discountPercent: 20,
    maxUses: 200,
    active: true
  },
  {
    code: 'EARLYBIRD15',
    title: 'Early Bird Saver',
    description: 'Save 15% on early reservations',
    discountPercent: 15,
    maxUses: 150,
    active: true
  },
  {
    code: 'WELCOME10',
    title: 'Welcome Privilege',
    description: 'Instant 10% welcome discount on ticket subtotal',
    discountPercent: 10,
    maxUses: 300,
    active: true
  }
];

function inferPromoCopy(promo) {
  const pct = Number(promo.discountPercent || 0);
  const title = promo.title?.trim() || (pct === 100 ? 'VIP Complimentary Pass' : pct >= 20 ? 'Featured Savings' : 'Event Privilege');
  const description =
    promo.description?.trim() ||
    (pct === 100 ? '100% pass fee waiver' : `Flat ${pct}% instant savings on subtotal`);
  return { title, description };
}

export function mergeAttractiveStarterPromos(existingPromos = []) {
  const normalized = [];
  const seen = new Set();

  for (const raw of existingPromos || []) {
    const code = String(raw?.code || '').trim().toUpperCase();
    if (!code || seen.has(code)) continue;
    seen.add(code);
    const plain = raw?.toObject ? raw.toObject() : { ...raw };
    const copy = inferPromoCopy(plain);
    normalized.push({
      ...plain,
      code,
      title: copy.title,
      description: copy.description,
      maxUses: Math.max(1, Number(plain.maxUses) || 100),
      usedCount: Math.max(0, Number(plain.usedCount) || 0),
      usedBy: Array.isArray(plain.usedBy) ? plain.usedBy : [],
      active: plain.active !== false
    });
  }

  for (const starter of DEFAULT_ATTRACTIVE_PROMOS) {
    if (normalized.length >= 3) break;
    if (seen.has(starter.code)) continue;
    seen.add(starter.code);
    normalized.push({ ...starter, usedCount: 0, usedBy: [] });
  }

  return normalized;
}

export function findAndValidatePromoRule(event, rawCode, now = new Date()) {
  const cleanCode = String(rawCode || '').trim().toUpperCase();
  if (!cleanCode) {
    throw new ApiError(400, 'Please enter a coupon code.');
  }

  const promo = (event?.promoCodes || []).find((p) => String(p.code || '').trim().toUpperCase() === cleanCode);
  if (!promo) {
    throw new ApiError(404, `Coupon code "${cleanCode}" is not valid for this event.`);
  }
  if (promo.active === false) {
    throw new ApiError(400, `Coupon code "${cleanCode}" is no longer active.`);
  }
  if (promo.expiresAt && new Date(promo.expiresAt).getTime() < now.getTime()) {
    throw new ApiError(400, `Coupon code "${cleanCode}" has expired.`);
  }
  if (promo.maxUses && (promo.usedCount || 0) >= promo.maxUses) {
    throw new ApiError(400, `Coupon code "${cleanCode}" has reached its redemption cap.`);
  }

  const copy = inferPromoCopy(promo);
  return {
    promo,
    cleanCode,
    title: copy.title,
    description: copy.description,
    discountPercent: promo.discountPercent,
    remainingUses: Math.max(0, (promo.maxUses || 100) - (promo.usedCount || 0)),
    expiresAt: promo.expiresAt || null
  };
}

export function hasUserRedeemedPromo({ promo, cleanCode, userId, userTickets = [], userPayments = [], now = new Date() }) {
  if (!userId || !cleanCode) return false;
  const uid = String(userId);
  const holdCutoffMs = now.getTime() - PROMO_HOLD_WINDOW_MS;

  if (Array.isArray(promo?.usedBy) && promo.usedBy.some((id) => String(id) === uid)) {
    return true;
  }

  if (
    userTickets.some(
      (t) =>
        t.status !== 'cancelled' &&
        String(t.promoCode || '').trim().toUpperCase() === cleanCode
    )
  ) {
    return true;
  }

  if (
    userPayments.some((p) => {
      if (String(p.promoCode || '').trim().toUpperCase() !== cleanCode) return false;
      if (p.paymentStatus === 'succeeded') return true;
      if (p.paymentStatus === 'pending') {
        const ts = p.createdAt ? new Date(p.createdAt).getTime() : now.getTime();
        return ts >= holdCutoffMs;
      }
      return false;
    })
  ) {
    return true;
  }

  return false;
}

export async function getUserRedeemedPromoSet(eventId, userId, promoCodes = [], now = new Date()) {
  const redeemed = new Set();
  if (!userId || !eventId) return redeemed;

  const uid = String(userId);
  for (const p of promoCodes || []) {
    if (Array.isArray(p.usedBy) && p.usedBy.some((id) => String(id) === uid)) {
      redeemed.add(String(p.code || '').trim().toUpperCase());
    }
  }

  const holdCutoff = new Date(now.getTime() - PROMO_HOLD_WINDOW_MS);
  const [userTickets, userPayments] = await Promise.all([
    Ticket.find({
      event: eventId,
      attendee: userId,
      promoCode: { $ne: '' },
      status: { $ne: 'cancelled' }
    }).select('promoCode status'),
    Payment.find({
      event: eventId,
      user: userId,
      paymentType: 'ticket_booking',
      promoCode: { $ne: '' },
      $or: [
        { paymentStatus: 'succeeded' },
        { paymentStatus: 'pending', createdAt: { $gte: holdCutoff } }
      ]
    }).select('promoCode paymentStatus createdAt')
  ]);

  for (const t of userTickets) {
    const code = String(t.promoCode || '').trim().toUpperCase();
    if (code) redeemed.add(code);
  }
  for (const pay of userPayments) {
    const code = String(pay.promoCode || '').trim().toUpperCase();
    if (code) redeemed.add(code);
  }

  return redeemed;
}

export async function validatePromoCodeForUser({ event, code, userId, now = new Date() }) {
  const validated = findAndValidatePromoRule(event, code, now);
  if (userId) {
    const holdCutoff = new Date(now.getTime() - PROMO_HOLD_WINDOW_MS);
    const [userTickets, userPayments] = await Promise.all([
      Ticket.find({
        event: event._id,
        attendee: userId,
        promoCode: validated.cleanCode,
        status: { $ne: 'cancelled' }
      }).select('promoCode status'),
      Payment.find({
        event: event._id,
        user: userId,
        paymentType: 'ticket_booking',
        promoCode: validated.cleanCode,
        $or: [
          { paymentStatus: 'succeeded' },
          { paymentStatus: 'pending', createdAt: { $gte: holdCutoff } }
        ]
      }).select('promoCode paymentStatus createdAt')
    ]);

    if (
      hasUserRedeemedPromo({
        promo: validated.promo,
        cleanCode: validated.cleanCode,
        userId,
        userTickets,
        userPayments,
        now
      })
    ) {
      throw new ApiError(
        400,
        `Coupon code "${validated.cleanCode}" has already been used by your account for this event. Each coupon can only be used once per user.`
      );
    }
  }

  return validated;
}

export function serializeEventPromosForClient(promoCodes = [], redeemedSet = new Set()) {
  return (promoCodes || []).map((raw) => {
    const plain = raw?.toObject ? raw.toObject() : { ...raw };
    const code = String(plain.code || '').trim().toUpperCase();
    const copy = inferPromoCopy(plain);
    const maxUses = Math.max(1, Number(plain.maxUses) || 100);
    const usedCount = Math.max(0, Number(plain.usedCount) || 0);
    const { usedBy, ...safeFields } = plain;
    return {
      ...safeFields,
      code,
      title: copy.title,
      description: copy.description,
      maxUses,
      usedCount,
      remainingUses: Math.max(0, maxUses - usedCount),
      alreadyUsed: redeemedSet.has(code)
    };
  });
}

export function sanitizeEventForResponse(eventDoc, redeemedSet = new Set()) {
  const plain = eventDoc?.toObject ? eventDoc.toObject() : { ...eventDoc };
  plain.promoCodes = serializeEventPromosForClient(plain.promoCodes || [], redeemedSet);
  return plain;
}
