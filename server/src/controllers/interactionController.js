import { Interaction } from '../models/Interaction.js';
import { Poll } from '../models/Poll.js';
import { Event } from '../models/Event.js';
import { analyzeSentiment } from '../services/aiService.js';
import { ROLES } from '../constants/roles.js';
import { ApiError, asyncHandler } from '../middleware/errorHandler.js';

export const listEventInteractions = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  const items = await Interaction.find({ event: eventId })
    .populate('user', 'name title organization role')
    .sort({ createdAt: -1 });

  const reviews = items.filter((i) => i.type === 'review');
  const questions = items.filter((i) => i.type === 'question').sort((a, b) => b.upvotes.length - a.upvotes.length);

  const avgRating = reviews.length
    ? Number((reviews.reduce((s, r) => s + (r.rating || 5), 0) / reviews.length).toFixed(1))
    : 4.9;
  const sentimentAvg = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + (r.aiSentiment?.score || 0.85), 0) / reviews.length) * 100)
    : 92;

  res.json({
    success: true,
    questions,
    reviews,
    summary: {
      avgRating,
      sentimentPercent: sentimentAvg,
      totalQuestions: questions.length,
      totalReviews: reviews.length
    }
  });
});

export const createInteraction = asyncHandler(async (req, res) => {
  const { eventId } = req.params;
  const { type = 'question', sessionTitle = 'General', content, rating } = req.body;
  if (!content) throw new ApiError(400, 'Content is required.');

  const event = await Event.findById(eventId);
  if (!event) throw new ApiError(404, 'Event not found.');

  const aiSentiment = analyzeSentiment(content, rating);

  const item = await Interaction.create({
    event: event._id,
    user: req.user._id,
    type,
    sessionTitle,
    content,
    rating: type === 'review' ? Number(rating) || 5 : undefined,
    aiSentiment
  });

  const populated = await Interaction.findById(item._id).populate('user', 'name title organization role');

  const io = req.app.get('io');
  io?.to(`event:${event._id}`).emit('interaction:created', populated);

  res.status(201).json({ success: true, interaction: populated });
});

export const toggleUpvote = asyncHandler(async (req, res) => {
  const item = await Interaction.findById(req.params.id);
  if (!item) throw new ApiError(404, 'Item not found.');

  const already = item.upvotes.some((id) => String(id) === String(req.user._id));
  if (already) {
    item.upvotes = item.upvotes.filter((id) => String(id) !== String(req.user._id));
  } else {
    item.upvotes.push(req.user._id);
  }
  await item.save();

  res.json({ success: true, upvotes: item.upvotes.length, upvoted: !already });
});

export const markAnswered = asyncHandler(async (req, res) => {
  const item = await Interaction.findById(req.params.id).populate('event', 'organizer');
  if (!item) throw new ApiError(404, 'Question not found.');

  const isOrganizer = String(item.event.organizer) === String(req.user._id);
  if (!isOrganizer && req.user.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only organizers or admins can mark questions answered.');
  }

  item.answered = !item.answered;
  await item.save();
  res.json({ success: true, answered: item.answered });
});

function isEventInLiveShowtime(event) {
  if (!event) return false;
  if (['draft', 'completed', 'cancelled'].includes(event.status)) return false;
  if (!event.startDate || !event.endDate) return false;
  const now = Date.now();
  return now >= new Date(event.startDate).getTime() && now <= new Date(event.endDate).getTime();
}

function hasEventEnded(event) {
  if (!event) return false;
  if (['completed', 'cancelled'].includes(event.status)) return true;
  if (!event.endDate) return false;
  return Date.now() > new Date(event.endDate).getTime();
}

function shouldPollsBeClosed(event) {
  if (!event) return false;
  if (['draft', 'completed', 'cancelled'].includes(event.status)) return true;
  if (!event.endDate) return false;
  return Date.now() > new Date(event.endDate).getTime();
}

export async function closeEndedEventPolls(event, io) {
  if (!event || !shouldPollsBeClosed(event)) return 0;
  const result = await Poll.updateMany(
    { event: event._id, $or: [{ isActive: true }, { active: true }] },
    { $set: { isActive: false, active: false } }
  );
  if ((result.modifiedCount || 0) > 0) {
    io?.to(`event:${event._id}`).emit('poll:auto_closed', { eventId: String(event._id) });
  }
  return result.modifiedCount || 0;
}

export async function sweepExpiredEventPolls(io) {
  const endedEvents = await Event.find({
    $or: [{ endDate: { $lt: new Date() } }, { status: { $in: ['draft', 'completed', 'cancelled'] } }]
  }).select('_id endDate status');
  if (!endedEvents.length) return;
  const endedIds = endedEvents.map((e) => e._id);
  const openPolls = await Poll.find({
    event: { $in: endedIds },
    $or: [{ isActive: true }, { active: true }]
  }).select('_id event');
  if (!openPolls.length) return;

  await Poll.updateMany(
    { _id: { $in: openPolls.map((p) => p._id) } },
    { $set: { isActive: false, active: false } }
  );
  const affectedEvents = [...new Set(openPolls.map((p) => String(p.event)))];
  affectedEvents.forEach((evId) => {
    io?.to(`event:${evId}`).emit('poll:auto_closed', { eventId: evId });
  });
}

export const listEventPolls = asyncHandler(async (req, res) => {
  const event = await Event.findById(req.params.eventId).select('status startDate endDate title');
  if (!event) throw new ApiError(404, 'Event not found.');

  const io = req.app.get('io');
  await closeEndedEventPolls(event, io);

  const isLiveShow = isEventInLiveShowtime(event);
  if (!isLiveShow) {
    return res.json({
      success: true,
      isLiveShow: false,
      ended: hasEventEnded(event),
      liveWindow: { startDate: event.startDate, endDate: event.endDate, status: event.status },
      polls: []
    });
  }

  const polls = await Poll.find({ event: event._id }).sort({ createdAt: -1 });
  res.json({
    success: true,
    isLiveShow: true,
    ended: false,
    liveWindow: { startDate: event.startDate, endDate: event.endDate, status: event.status },
    polls
  });
});

export const createEventPoll = asyncHandler(async (req, res) => {
  const { question, options = [] } = req.body;
  if (!question || !Array.isArray(options) || options.length < 2) {
    throw new ApiError(400, 'Poll question and at least 2 options are required.');
  }

  const event = await Event.findById(req.params.eventId);
  if (!event) throw new ApiError(404, 'Event not found.');

  const isOwner = String(event.organizer) === String(req.user._id);
  if (!isOwner && req.user.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only the organizer or admin can launch live polls.');
  }

  const io = req.app.get('io');
  await closeEndedEventPolls(event, io);

  if (!isEventInLiveShowtime(event)) {
    throw new ApiError(400, 'Live stage polls can only be launched and operated during active showtime hours (between start and end time).');
  }

  const poll = await Poll.create({
    event: event._id,
    createdBy: req.user._id,
    question: question.trim(),
    options: options.map((o) => ({ text: String(o).trim(), votesCount: 0, votes: [] })),
    votedUserIds: [],
    isActive: true,
    active: true
  });

  io?.to(`event:${event._id}`).emit('poll:updated', poll);

  res.status(201).json({ success: true, poll });
});

export const togglePollStatus = asyncHandler(async (req, res) => {
  const poll = await Poll.findById(req.params.pollId).populate('event', 'organizer startDate endDate status');
  if (!poll) throw new ApiError(404, 'Poll not found.');

  const isOwner = String(poll.event?.organizer) === String(req.user._id);
  if (!isOwner && req.user.role !== ROLES.SUPER_ADMIN) {
    throw new ApiError(403, 'Only the event organizer or admin can toggle poll state.');
  }

  const io = req.app.get('io');
  await closeEndedEventPolls(poll.event, io);

  if (!isEventInLiveShowtime(poll.event)) {
    throw new ApiError(400, 'Live stage polls auto-close when showtime ends and can only be operated while the event is live.');
  }

  const nextState = !(poll.isActive ?? poll.active);
  poll.isActive = nextState;
  poll.active = nextState;
  await poll.save();

  io?.to(`event:${poll.event._id}`).emit('poll:updated', poll);

  res.json({ success: true, poll });
});

export const votePoll = asyncHandler(async (req, res) => {
  const { optionId } = req.body;
  const poll = await Poll.findById(req.params.pollId).populate('event', 'startDate endDate status');
  if (!poll) throw new ApiError(404, 'Poll not found.');

  const io = req.app.get('io');
  await closeEndedEventPolls(poll.event, io);

  if (!isEventInLiveShowtime(poll.event)) {
    throw new ApiError(400, 'Voting is only open while this show is actively live.');
  }
  if (poll.isActive === false || poll.active === false) {
    throw new ApiError(400, 'This live poll has been closed by the organizer.');
  }

  const alreadyVoted =
    (poll.votedUserIds || []).some((uid) => String(uid) === String(req.user._id)) ||
    poll.options.some((o) => (o.votes || []).some((uid) => String(uid) === String(req.user._id)));

  if (alreadyVoted) {
    throw new ApiError(400, 'You have already cast your 1 vote in this live poll.');
  }

  const targetOpt = poll.options.id(optionId);
  if (!targetOpt) throw new ApiError(404, 'Poll option not found.');

  targetOpt.votes.push(req.user._id);
  targetOpt.votesCount = targetOpt.votes.length;
  poll.votedUserIds = [...(poll.votedUserIds || []), req.user._id];
  await poll.save();

  io?.to(`event:${poll.event._id}`).emit('poll:updated', poll);

  res.json({ success: true, poll });
});
