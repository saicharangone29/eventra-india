import { Router } from 'express';
import {
  bookTicket,
  getMyTickets,
  cancelTicket,
  verifyQrTicket,
  checkInTicket,
  getEventAttendees,
  getOrganizerBulkBatches,
  bookBulkTicketsByOrganizer
} from '../controllers/ticketController.js';
import { protect, authorize, requireVerifiedPartner } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.post('/book', protect, bookTicket);
router.post('/bulk-book', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), requireVerifiedPartner, bookBulkTicketsByOrganizer);
router.get('/bulk-history', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), requireVerifiedPartner, getOrganizerBulkBatches);
router.get('/my', protect, getMyTickets);
router.post('/:id/cancel', protect, cancelTicket);
router.post('/verify-qr', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN, ROLES.STAFF), verifyQrTicket);
router.post('/check-in', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN, ROLES.STAFF), checkInTicket);
router.get('/event/:eventId/attendees', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN, ROLES.STAFF), getEventAttendees);

export default router;
