import { User } from '../models/User.js';
import { getSingletonConfig } from '../models/PlatformConfig.js';
import { verifyAccessToken } from '../services/tokenService.js';

export async function protect(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) {
      return res.status(401).json({ success: false, message: 'Authentication required. Please sign in.' });
    }

    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub);
    if (!user) {
      return res.status(401).json({ success: false, message: 'User account no longer exists.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ success: false, message: 'Account is suspended. Contact platform admin.' });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: 'Invalid or expired session token.' });
  }
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    if (token) {
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.sub);
      if (user && user.status === 'active') {
        req.user = user;
      }
    }
  } catch {
    // Ignore invalid optional tokens for public endpoints
  }
  return next();
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${req.user.role}.`
      });
    }
    return next();
  };
}

export async function requireVerifiedPartner(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required.' });
  }
  if (req.user.role !== 'organizer' && req.user.role !== 'vendor') {
    return next();
  }
  const config = await getSingletonConfig();
  if (config.requireKycForPartners && req.user.verificationStatus !== 'approved') {
    return res.status(403).json({
      success: false,
      message: 'Your business KYC verification is awaiting Super Admin approval before operations unlock.'
    });
  }
  return next();
}
