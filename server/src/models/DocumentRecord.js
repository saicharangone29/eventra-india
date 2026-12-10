import mongoose from 'mongoose';

const documentRecordSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    category: {
      type: String,
      enum: ['kyc_document', 'vendor_proof', 'event_media', 'general_document'],
      default: 'general_document',
      index: true
    },
    title: { type: String, trim: true, default: '' },
    relatedModel: { type: String, trim: true, default: '' },
    relatedId: { type: String, trim: true, default: '' },
    fileName: { type: String, required: true, trim: true },
    mimeType: { type: String, default: 'application/octet-stream' },
    fileSize: { type: Number, default: 0 },
    storageProvider: {
      type: String,
      enum: ['aws_s3', 'local_encrypted_vault'],
      default: 'aws_s3'
    },
    s3Bucket: { type: String, required: true, trim: true },
    s3Region: { type: String, default: 'ap-south-1' },
    s3Key: { type: String, required: true, trim: true },
    s3Url: { type: String, required: true, trim: true },
    s3Uri: { type: String, default: '' },
    downloadUrl: { type: String, default: '' },
    previewUrl: { type: String, default: '' },
    encrypted: { type: Boolean, default: false },
    encryptionAlgorithm: { type: String, default: '' },
    iv: { type: String, default: '', select: false },
    authTag: { type: String, default: '', select: false },
    sha256Checksum: { type: String, default: '' }
  },
  { timestamps: true }
);

export const DocumentRecord = mongoose.model('DocumentRecord', documentRecordSchema);
