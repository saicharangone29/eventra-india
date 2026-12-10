import mongoose from 'mongoose';

const interactionSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['question', 'review', 'poll_vote'], required: true },
    sessionTitle: { type: String, default: 'General' },
    content: { type: String, required: true, trim: true, maxlength: 1000 },
    rating: { type: Number, min: 1, max: 5 },
    upvotes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    answered: { type: Boolean, default: false },
    aiSentiment: {
      label: { type: String, enum: ['positive', 'neutral', 'constructive'], default: 'positive' },
      score: { type: Number, default: 0.85 },
      themes: [{ type: String }]
    }
  },
  { timestamps: true }
);

export const Interaction = mongoose.model('Interaction', interactionSchema);
