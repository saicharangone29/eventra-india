import mongoose from 'mongoose';

const incidentSchema = new mongoose.Schema(
  {
    message: { type: String, required: true, trim: true },
    severity: { type: String, enum: ['low', 'medium', 'high'], default: 'medium' },
    reportedAt: { type: Date, default: Date.now },
    resolved: { type: Boolean, default: false }
  },
  { _id: true }
);

const staffAssignmentSchema = new mongoose.Schema(
  {
    organizer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    event: { type: mongoose.Schema.Types.ObjectId, ref: 'Event', required: true, index: true },
    staffUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    employeeCode: { type: String, required: true },
    staffRole: {
      type: String,
      enum: [
        'Gate Check-In Officer',
        'Box Office / Manual Counter',
        'VIP Concierge',
        'Stage Coordinator',
        'Vendor Liaison',
        'Security Lead'
      ],
      default: 'Gate Check-In Officer'
    },
    assignedGate: { type: String, default: 'Gate A - Main Entry' },
    shiftStart: { type: String, default: '08:00' },
    shiftEnd: { type: String, default: '18:00' },
    counterNotes: { type: String, trim: true, default: '' },
    lastCredentialsEmailedAt: { type: Date },
    status: { type: String, enum: ['active', 'on_break', 'off_duty'], default: 'active' },
    checkInsProcessed: { type: Number, default: 0 },
    incidents: [incidentSchema]
  },
  { timestamps: true }
);

staffAssignmentSchema.index({ event: 1, staffUser: 1 }, { unique: true });

export const StaffAssignment = mongoose.model('StaffAssignment', staffAssignmentSchema);
