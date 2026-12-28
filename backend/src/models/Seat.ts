import mongoose, { Document, Schema } from 'mongoose';

export type SeatCategory = 'GENERAL' | 'GIRLS_ONLY' | 'PREMIUM_CABIN' | 'WITH_LOCKER';

export interface ISeat extends Document {
  libraryId: mongoose.Types.ObjectId;
  seatNumber: string; // e.g. "A-01", "B-12"
  hallName: string; // "Hall 1 - AC Silence Zone"
  floorName: string; // "1st Floor", "2nd Floor", "Ground Floor"
  buildingWing: string; // "Main Block", "East Wing", "Branch 2"
  row: number;
  column: number;
  category: SeatCategory;
  hasSocket: boolean;
  isUnderMaintenance: boolean;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SeatSchema = new Schema<ISeat>(
  {
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', required: true, index: true },
    seatNumber: { type: String, required: true, trim: true },
    hallName: { type: String, default: 'Main Study Hall' },
    floorName: { type: String, default: '1st Floor' },
    buildingWing: { type: String, default: 'Main Building' },
    row: { type: Number, required: true, default: 1 },
    column: { type: Number, required: true, default: 1 },
    category: {
      type: String,
      enum: ['GENERAL', 'GIRLS_ONLY', 'PREMIUM_CABIN', 'WITH_LOCKER'],
      default: 'GENERAL',
    },
    hasSocket: { type: Boolean, default: true },
    isUnderMaintenance: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Unique seat number per library
SeatSchema.index({ libraryId: 1, seatNumber: 1 }, { unique: true });

export const Seat = mongoose.model<ISeat>('Seat', SeatSchema);
