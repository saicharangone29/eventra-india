import crypto from 'crypto';
import { ApiError } from '../middleware/errorHandler.js';
import { ROLES } from '../constants/roles.js';

export const MIN_BULK_TICKETS_PER_BATCH = 1;
export const MAX_BULK_TICKETS_PER_BATCH = 250;
export const UPI_BULK_TXN_LIMIT_INR = 100000;

export function createBulkBatchCode() {
  return `BLK-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

export function verifyOrganizerIdentityMatch({ suppliedOrganizerId, actingUser, targetOrganizer }) {
  const cleanSupplied = String(suppliedOrganizerId || '').trim();
  if (!cleanSupplied) {
    throw new ApiError(400, 'Organizer ID is required to authorize bulk ticket booking.');
  }
  if (!targetOrganizer) {
    throw new ApiError(404, 'Organizer account not found for the supplied Organizer ID.');
  }
  if (targetOrganizer.role !== ROLES.ORGANIZER) {
    throw new ApiError(403, 'Bulk ticket authorization requires a registered Organizer account.');
  }
  if (targetOrganizer.status === 'suspended') {
    throw new ApiError(403, 'Organizer account is currently suspended.');
  }

  const orgCode = String(targetOrganizer.organizerId || '').trim().toUpperCase();
  const orgObjectId = String(targetOrganizer._id || '').trim();
  const matchesCode = orgCode && cleanSupplied.toUpperCase() === orgCode;
  const matchesObjectId = orgObjectId && cleanSupplied === orgObjectId;

  if (!matchesCode && !matchesObjectId) {
    throw new ApiError(403, 'Supplied Organizer ID does not match the event organizer record.');
  }

  if (actingUser && actingUser.role === ROLES.ORGANIZER && String(actingUser._id) !== orgObjectId) {
    throw new ApiError(403, 'You can only book bulk tickets using your own Organizer ID for your events.');
  }

  return orgCode || orgObjectId;
}

export function computeBulkPricing({
  unitPrice = 0,
  quantity = 1,
  bulkDiscountPercent = 0,
  collectionMode = 'corporate_invoice'
}) {
  const qty = Math.floor(Number(quantity) || 0);
  if (qty < MIN_BULK_TICKETS_PER_BATCH || qty > MAX_BULK_TICKETS_PER_BATCH) {
    throw new ApiError(
      400,
      `Bulk booking quantity must be between ${MIN_BULK_TICKETS_PER_BATCH} and ${MAX_BULK_TICKETS_PER_BATCH} passes per batch.`
    );
  }

  const safeUnit = Math.max(0, Number(unitPrice) || 0);
  const validModes = ['corporate_invoice', 'bank_transfer_neft', 'upi_direct', 'complimentary_sponsor'];
  const resolvedMode = validModes.includes(collectionMode) ? collectionMode : 'corporate_invoice';

  const discountPct =
    resolvedMode === 'complimentary_sponsor'
      ? 100
      : Math.min(100, Math.max(0, Number(bulkDiscountPercent) || 0));

  const grossSubtotal = safeUnit * qty;
  const discountAmount = Math.round((grossSubtotal * discountPct) / 100);
  const netSubtotal = Math.max(0, grossSubtotal - discountAmount);

  if (resolvedMode === 'upi_direct' && netSubtotal > UPI_BULK_TXN_LIMIT_INR) {
    throw new ApiError(
      400,
      `NPCI UPI limit is ₹${UPI_BULK_TXN_LIMIT_INR.toLocaleString('en-IN')} per transaction. Use Bank Transfer (NEFT/RTGS) or Corporate Invoice for bulk totals above ₹1,00,000.`
    );
  }

  return {
    quantity: qty,
    collectionMode: resolvedMode,
    discountPercent: discountPct,
    grossSubtotal,
    discountAmount,
    netSubtotal,
    perTicketAmount: qty > 0 ? Math.round(netSubtotal / qty) : 0
  };
}

export function normalizeBulkDelegates({
  quantity,
  delegates = [],
  groupName = '',
  contactName = '',
  contactEmail = '',
  contactPhone = '',
  dietaryPreference = 'Veg',
  kitSize = 'L'
}) {
  const safeDietary = ['Veg', 'Non-Veg', 'Jain', 'Vegan', 'None'].includes(dietaryPreference)
    ? dietaryPreference
    : 'Veg';
  const safeKit = ['XS', 'S', 'M', 'L', 'XL', 'XXL'].includes(kitSize) ? kitSize : 'L';
  const cleanGroup = String(groupName || '').trim();
  const labelPrefix = cleanGroup || String(contactName || '').trim() || 'Bulk Delegate';

  return Array.from({ length: quantity }, (_, idx) => {
    const raw = Array.isArray(delegates) && delegates[idx] ? delegates[idx] : {};
    const name = String(raw.fullName || '').trim() || `${labelPrefix} #${idx + 1}`;
    return {
      seat: String(raw.seat || `BLK-${idx + 1}`).trim(),
      fullName: name,
      email: String(raw.email || contactEmail || '').trim().toLowerCase(),
      phone: String(raw.phone || contactPhone || '').trim(),
      ageGroup: String(raw.ageGroup || '26-35').trim(),
      dietaryPreference: ['Veg', 'Non-Veg', 'Jain', 'Vegan', 'None'].includes(raw.dietaryPreference)
        ? raw.dietaryPreference
        : safeDietary,
      kitSize: ['XS', 'S', 'M', 'L', 'XL', 'XXL'].includes(raw.kitSize) ? raw.kitSize : safeKit,
      accessibilityNeeds: String(raw.accessibilityNeeds || 'None').trim() || 'None',
      organizationOrRole: String(raw.organizationOrRole || cleanGroup || 'Bulk Allocation').trim()
    };
  });
}
