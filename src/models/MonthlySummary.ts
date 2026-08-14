import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMonthlySummary extends Document {
  month: string; // Format: YYYY-MM
  totalCollection: number;
  totalPoints: number;
  pointPrice: number;
  allocatedAmount: number;
  finalized: boolean;
  finalizedAt?: Date;
  finalizedBy?: mongoose.Types.ObjectId;
}

const MonthlySummarySchema: Schema<IMonthlySummary> = new Schema({
  month: { type: String, required: true, unique: true },
  totalCollection: { type: Number, default: 0, required: true },
  totalPoints: { type: Number, default: 0, required: true },
  pointPrice: { type: Number, default: 0, required: true },
  allocatedAmount: { type: Number, default: 0, required: true },
  finalized: { type: Boolean, default: false, required: true },
  finalizedAt: { type: Date },
  finalizedBy: { type: Schema.Types.ObjectId, ref: 'User' },
});

const MonthlySummary: Model<IMonthlySummary> = mongoose.models.MonthlySummary || mongoose.model<IMonthlySummary>('MonthlySummary', MonthlySummarySchema);

export default MonthlySummary;
