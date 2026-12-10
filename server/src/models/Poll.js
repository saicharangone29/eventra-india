import mongoose from 'mongoose';

const pollOptionSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true },
    votesCount: { type: Number, default: 0 },
    votes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
  },
  { _id: true }
);

const pollSchema = new mongoose.Schema(
  {
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    question: { type: String, required: true, trim: true, maxlength: 240 },
    options: [pollOptionSchema],
    votedUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    isActive: { type: Boolean, default: true },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

export const Poll = mongoose.model('Poll', pollSchema);
