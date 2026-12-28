import mongoose, { Document, Schema } from 'mongoose';

export interface IShift extends Document {
  libraryId: mongoose.Types.ObjectId;
  name: string; // e.g. "Morning Shift", "Evening Shift", "Full Day", "Night Owl 24/7"
  startTime: string; // "06:00"
  endTime: string; // "12:00"
  durationHours: number;
  monthlyFee: number;
  quarterlyFee?: number;
  colorCode: string; // Hex color for UI representation (e.g., #10B981)
  description?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ShiftSchema = new Schema<IShift>(
  {
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', required: true, index: true },
    name: { type: String, required: true, trim: true },
    startTime: { type: String, required: true },
    endTime: { type: String, required: true },
    durationHours: { type: Number, required: true },
    monthlyFee: { type: Number, required: true },
    quarterlyFee: { type: Number },
    colorCode: { type: String, default: '#3B82F6' },
    description: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export const Shift = mongoose.model<IShift>('Shift', ShiftSchema);
