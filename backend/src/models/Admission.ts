import mongoose, { Document, Schema } from 'mongoose';

export type AdmissionStatus = 'ACTIVE' | 'PENDING_APPROVAL' | 'EXPIRED' | 'CANCELLED';

export interface IAdmission extends Document {
  libraryId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  seatId: mongoose.Types.ObjectId;
  shiftId: mongoose.Types.ObjectId;
  startDate: Date;
  endDate: Date;
  status: AdmissionStatus;
  monthlyFee: number;
  totalBilled?: number;
  discountAmount: number;
  securityDeposit: number;
  lockerNumber?: string;
  notes?: string;
  digitalPassCode: string;
  createdAt: Date;
  updatedAt: Date;
}

const AdmissionSchema = new Schema<IAdmission>(
  {
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    seatId: { type: Schema.Types.ObjectId, ref: 'Seat', required: true },
    shiftId: { type: Schema.Types.ObjectId, ref: 'Shift', required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: {
      type: String,
      enum: ['ACTIVE', 'PENDING_APPROVAL', 'EXPIRED', 'CANCELLED'],
      default: 'PENDING_APPROVAL',
      index: true,
    },
    monthlyFee: { type: Number, required: true },
    totalBilled: { type: Number },
    discountAmount: { type: Number, default: 0 },
    securityDeposit: { type: Number, default: 0 },
    lockerNumber: { type: String, default: '' },
    notes: { type: String, default: '' },
    digitalPassCode: { type: String, required: true, unique: true },
  },
  { timestamps: true }
);

// Production Grade: Compound unique index preventing simultaneous double-booking of same seat in same shift
AdmissionSchema.index(
  { libraryId: 1, seatId: 1, shiftId: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['ACTIVE', 'PENDING_APPROVAL'] } },
  }
);

export const Admission = mongoose.model<IAdmission>('Admission', AdmissionSchema);
