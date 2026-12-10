import crypto from 'crypto';
import QRCode from 'qrcode';
import { env } from '../config/env.js';
import { safeEqualStrings } from '../utils/security.js';

export function createTicketCode() {
  const random = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `AETH-${random.slice(0, 4)}-${random.slice(4, 8)}`;
}

export function signQrPayload({ ticketCode, eventId, attendeeId, tierName }) {
  const body = JSON.stringify({
    code: ticketCode,
    eventId: String(eventId),
    attendeeId: String(attendeeId),
    tier: tierName
  });
  const sig = crypto
    .createHmac('sha256', env.jwtAccessSecret)
    .update(body)
    .digest('hex')
    .slice(0, 16);

  return Buffer.from(JSON.stringify({ data: body, sig })).toString('base64');
}

export function verifyQrPayload(encodedOrCode) {
  if (!encodedOrCode) return null;
  if (encodedOrCode.startsWith('AETH-')) {
    return { ticketCode: encodedOrCode.trim(), verifiedSignature: false };
  }
  try {
    const decoded = JSON.parse(Buffer.from(encodedOrCode.trim(), 'base64').toString('utf8'));
    const expectedSig = crypto
      .createHmac('sha256', env.jwtAccessSecret)
      .update(decoded.data)
      .digest('hex')
      .slice(0, 16);

    if (!safeEqualStrings(decoded.sig, expectedSig)) {
      return null;
    }
    const parsed = JSON.parse(decoded.data);
    return { ticketCode: parsed.code, eventId: parsed.eventId, verifiedSignature: true };
  } catch {
    return null;
  }
}

export async function generateQrDataUrl(payload) {
  return QRCode.toDataURL(payload, {
    width: 240,
    margin: 1,
    color: { dark: '#06b6d4', light: '#060914' }
  });
}
