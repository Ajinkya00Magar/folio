import mongoose, { Document, Schema } from 'mongoose';

export type PaymentMode = 'CASH' | 'UPI' | 'ONLINE' | 'CARD' | 'BANK_TRANSFER';
export type PaymentStatus = 'PAID' | 'PARTIAL' | 'PENDING';
export type VerificationStatus = 'VERIFIED' | 'PENDING_VERIFICATION' | 'REJECTED';

export interface IFeeReceipt extends Document {
  libraryId: mongoose.Types.ObjectId;
  studentId: mongoose.Types.ObjectId;
  admissionId: mongoose.Types.ObjectId;
  receiptNumber: string; // e.g. "REC-2026-0001"
  billingMonth: string; // "November 2026"
  periodStart: Date;
  periodEnd: Date;
  baseAmount: number;
  discountAmount: number;
  lockerAmount: number;
  totalPayable: number;
  paidAmount: number;
  dueAmount: number;
  paymentMode: PaymentMode;
  transactionReference?: string;
  paymentProofUrl?: string;
  verificationStatus: VerificationStatus;
  paymentDate: Date;
  status: PaymentStatus;
  notes?: string;
  collectedBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FeeReceiptSchema = new Schema<IFeeReceipt>(
  {
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', required: true, index: true },
    studentId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    admissionId: { type: Schema.Types.ObjectId, ref: 'Admission', required: true },
    receiptNumber: { type: String, required: true, unique: true },
    billingMonth: { type: String, required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    baseAmount: { type: Number, required: true },
    discountAmount: { type: Number, default: 0 },
    lockerAmount: { type: Number, default: 0 },
    totalPayable: { type: Number, required: true },
    paidAmount: { type: Number, required: true },
    dueAmount: { type: Number, default: 0 },
    paymentMode: {
      type: String,
      enum: ['CASH', 'UPI', 'ONLINE', 'CARD', 'BANK_TRANSFER'],
      default: 'UPI',
    },
    transactionReference: { type: String, default: '' },
    paymentProofUrl: { type: String, default: '' },
    verificationStatus: {
      type: String,
      enum: ['VERIFIED', 'PENDING_VERIFICATION', 'REJECTED'],
      default: 'VERIFIED',
    },
    paymentDate: { type: Date, default: Date.now },
    status: {
      type: String,
      enum: ['PAID', 'PARTIAL', 'PENDING'],
      default: 'PAID',
    },
    notes: { type: String, default: '' },
    collectedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

export const FeeReceipt = mongoose.model<IFeeReceipt>('FeeReceipt', FeeReceiptSchema);
