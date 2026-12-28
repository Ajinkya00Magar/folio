import mongoose, { Document, Schema } from 'mongoose';

export type CellType = 'SEAT' | 'AISLE' | 'DOOR' | 'FACILITY' | 'WALL';
export type DeskOrientation =
  | 'SINGLE_NORTH'
  | 'SINGLE_SOUTH'
  | 'SINGLE_WEST'
  | 'SINGLE_EAST'
  | 'DOUBLE_TOP'
  | 'DOUBLE_BOTTOM'
  | 'SINGLE';

export type SeatCategory = 'GENERAL' | 'GIRLS_ONLY' | 'PREMIUM_CABIN' | 'WITH_LOCKER';

export interface IGridCell {
  row: number;
  col: number;
  type: CellType;
  seatNumber?: string;
  orientation?: DeskOrientation;
  facilityType?: 'WATER' | 'BOOKSHELF' | 'RESTROOM' | 'STAIRS' | 'RECEPTION';
  category?: SeatCategory;
  hasSocket?: boolean;
  label?: string;
}

export interface IRoomMatrix extends Document {
  libraryId: mongoose.Types.ObjectId;
  buildingName: string; // e.g. "Main Building", "Annex Block"
  roomName: string; // e.g. "Main Silent Hall", "First Floor Study Zone"
  floorName: string; // "Ground Floor", "1st Floor"
  totalRows: number;
  totalCols: number;
  grid: IGridCell[];
  createdAt: Date;
  updatedAt: Date;
}

const GridCellSchema = new Schema<IGridCell>(
  {
    row: { type: Number, required: true },
    col: { type: Number, required: true },
    type: {
      type: String,
      enum: ['SEAT', 'AISLE', 'DOOR', 'FACILITY', 'WALL'],
      default: 'SEAT',
    },
    seatNumber: { type: String },
    orientation: {
      type: String,
      enum: ['SINGLE_NORTH', 'SINGLE_SOUTH', 'SINGLE_WEST', 'SINGLE_EAST', 'DOUBLE_TOP', 'DOUBLE_BOTTOM', 'SINGLE'],
      default: 'SINGLE',
    },
    facilityType: {
      type: String,
      enum: ['WATER', 'BOOKSHELF', 'RESTROOM', 'STAIRS', 'RECEPTION'],
    },
    category: {
      type: String,
      enum: ['GENERAL', 'GIRLS_ONLY', 'PREMIUM_CABIN', 'WITH_LOCKER'],
      default: 'GENERAL',
    },
    hasSocket: { type: Boolean, default: true },
    label: { type: String },
  },
  { _id: false }
);

const RoomMatrixSchema = new Schema<IRoomMatrix>(
  {
    libraryId: { type: Schema.Types.ObjectId, ref: 'Library', required: true, index: true },
    buildingName: { type: String, default: 'Main Building', trim: true },
    roomName: { type: String, required: true, trim: true },
    floorName: { type: String, default: 'Ground Floor' },
    totalRows: { type: Number, required: true, default: 8 },
    totalCols: { type: Number, required: true, default: 10 },
    grid: [GridCellSchema],
  },
  { timestamps: true }
);

RoomMatrixSchema.index({ libraryId: 1, buildingName: 1, roomName: 1 }, { unique: true });

export const RoomMatrix = mongoose.model<IRoomMatrix>('RoomMatrix', RoomMatrixSchema);
