import { Router } from 'express';
import {
  aiEngineInfo,
  architectEvent,
  dynamicPricingAnalysis,
  applyDynamicPricing,
  personalizedItinerary,
  networkingMatches,
  nlSearch,
  copilot,
  recommendBestSeats,
  suggestPollForEvent,
  draftSowContract,
  askEventConcierge
} from '../controllers/aiController.js';
import { protect, optionalAuth, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.get('/status', aiEngineInfo);
router.post('/search', optionalAuth, nlSearch);
router.post('/copilot', optionalAuth, copilot);
router.post('/concierge/:eventId', optionalAuth, askEventConcierge);
router.post('/preview-blueprint', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), architectEvent);
router.post('/best-seats/:eventId', optionalAuth, recommendBestSeats);
router.post('/architect', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), architectEvent);
router.post('/suggest-poll/:eventId', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), suggestPollForEvent);
router.post('/draft-sow', protect, authorize(ROLES.ORGANIZER, ROLES.VENDOR, ROLES.SUPER_ADMIN), draftSowContract);
router.get('/pricing/:eventId', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), dynamicPricingAnalysis);
router.post('/pricing/:eventId/apply', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), applyDynamicPricing);
router.get('/itinerary/:eventId', protect, personalizedItinerary);
router.get('/networking/matches', protect, networkingMatches);

export default router;
