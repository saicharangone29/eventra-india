import { Router } from 'express';
import { getNotifications, markOneRead, markAllRead } from '../controllers/notificationController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.get('/', protect, getNotifications);
router.patch('/:id/read', protect, markOneRead);
router.post('/read-all', protect, markAllRead);

export default router;
