import mongoose, { Document, Schema } from 'mongoose';

export interface ILibrary extends Document {
  name: string;
  slug: string;
  uniqueCode: string; // e.g. "LIB-7890" used by students to join
  ownerId: mongoose.Types.ObjectId;
  description?: string;
  tagline?: string;
  phone: string;
  email?: string;
  address: {
    street: string;
    city: string;
    state: string;
    pincode: string;
  };
  facilities: string[]; // ['Free High-Speed Wi-Fi', 'Fully Air Conditioned', 'RO Drinking Water', 'Personal Lockers', 'Power Backup', 'CCTV Surveillance']
  rules: string[];
  qrCodeUrl?: string; // Data URL or Image URL
  status: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  totalSeats: number;
  subscriptionPlan: 'FREE_TRIAL' | 'STARTER' | 'PRO' | 'ENTERPRISE';
  createdAt: Date;
  updatedAt: Date;
}

const LibrarySchema = new Schema<ILibrary>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    uniqueCode: { type: String, required: true, unique: true, uppercase: true, trim: true },
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    description: { type: String, default: '' },
    tagline: { type: String, default: 'Peaceful & Productive Study Space' },
    phone: { type: String, required: true },
    email: { type: String, lowercase: true },
    address: {
      street: { type: String, required: true },
      city: { type: String, required: true },
      state: { type: String, required: true },
      pincode: { type: String, required: true },
    },
    facilities: {
      type: [String],
      default: [
        'High-Speed Wi-Fi',
        'Air Conditioned',
        'RO Water',
        'Power Backup',
        'CCTV Security',
        'Ergonomic Chairs',
      ],
    },
    rules: {
      type: [String],
      default: [
        'Maintain complete silence inside study halls',
        'Keep mobile phones in silent/vibration mode',
        'Seat allocation is non-transferable',
        'No eating or beverage spills inside study rooms',
      ],
    },
    qrCodeUrl: { type: String },
    status: {
      type: String,
      enum: ['ACTIVE', 'PENDING', 'SUSPENDED'],
      default: 'ACTIVE',
    },
    totalSeats: { type: Number, default: 0 },
    subscriptionPlan: {
      type: String,
      enum: ['FREE_TRIAL', 'STARTER', 'PRO', 'ENTERPRISE'],
      default: 'FREE_TRIAL',
    },
  },
  { timestamps: true }
);

export const Library = mongoose.model<ILibrary>('Library', LibrarySchema);
