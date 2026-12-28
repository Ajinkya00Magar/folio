import mongoose, { Document, Schema } from 'mongoose';

export type UserRole = 'SUPER_ADMIN' | 'LIBRARY_OWNER' | 'STAFF' | 'STUDENT';

export interface IUser extends Document {
  name: string;
  phone: string;
  email?: string;
  passwordHash: string;
  role: UserRole;
  avatarUrl?: string;
  examGoal?: string;
  kycDetails?: {
    idType: 'AADHAAR' | 'PAN' | 'COLLEGE_ID' | 'DRIVING_LICENSE' | 'OTHER';
    idNumber: string;
    verified: boolean;
  };
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
  libraryId?: mongoose.Types.ObjectId;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true, trim: true },
    email: { type: String, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ['SUPER_ADMIN', 'LIBRARY_OWNER', 'STAFF', 'STUDENT'],
      default: 'STUDENT',
      required: true,
    },
    avatarUrl: { type: String },
    examGoal: { type: String, default: 'Competitive Exams' },
    kycDetails: {
      idType: {
        type: String,
        enum: ['AADHAAR', 'PAN', 'COLLEGE_ID', 'DRIVING_LICENSE', 'OTHER'],
        default: 'AADHAAR',
      },
      idNumber: { type: String, default: '' },
      verified: { type: Boolean, default: false },
    },
    emergencyContact: {
      name: { type: String, default: '' },
      phone: { type: String, default: '' },
      relation: { type: String, default: '' },
    },
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', index: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const User = mongoose.model<IUser>('User', UserSchema);
