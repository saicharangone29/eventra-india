import { Router } from 'express';
import {
  listEventInteractions,
  createInteraction,
  toggleUpvote,
  markAnswered,
  listEventPolls,
  createEventPoll,
  togglePollStatus,
  votePoll
} from '../controllers/interactionController.js';
import { protect, authorize } from '../middleware/auth.js';
import { ROLES } from '../constants/roles.js';

const router = Router();

router.get('/event/:eventId', listEventInteractions);
router.post('/event/:eventId', protect, createInteraction);
router.post('/:id/upvote', protect, toggleUpvote);
router.post('/:id/answered', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), markAnswered);

router.get('/polls/event/:eventId', protect, listEventPolls);
router.post('/polls/event/:eventId', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), createEventPoll);
router.patch('/polls/:pollId/toggle', protect, authorize(ROLES.ORGANIZER, ROLES.SUPER_ADMIN), togglePollStatus);
router.post('/polls/:pollId/vote', protect, votePoll);

export default router;
