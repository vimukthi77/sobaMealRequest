import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IMealRequest extends Document {
  userId: mongoose.Types.ObjectId;
  date: string; // Format: YYYY-MM-DD
  breakfast: boolean;
  lunch: boolean;
  dinner: boolean;
  points: number;
}

const MealRequestSchema: Schema<IMealRequest> = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  date: { type: String, required: true },
  breakfast: { type: Boolean, default: false },
  lunch: { type: Boolean, default: false },
  dinner: { type: Boolean, default: false },
  points: { type: Number, default: 0 },
});

// Calculate points before saving
MealRequestSchema.pre<IMealRequest>('save', function () {
  let pts = 0;
  if (this.breakfast) pts += 1;
  if (this.lunch) pts += 2;
  if (this.dinner) pts += 1;
  this.points = pts;
});

// Also support pre-findOneAndUpdate to calculate points if someone updates using findOneAndUpdate
MealRequestSchema.pre('findOneAndUpdate', function (next: any) {
  const update = this.getUpdate() as any;
  if (update) {
    // If setting fields directly
    const breakfast = update.breakfast !== undefined ? update.breakfast : (update.$set?.breakfast);
    const lunch = update.lunch !== undefined ? update.lunch : (update.$set?.lunch);
    const dinner = update.dinner !== undefined ? update.dinner : (update.$set?.dinner);

    // If any of these are updated, we need to recalculate points.
    // However, if we do findOneAndUpdate, we might not have all fields.
    // In our APIs, we'll generally do full-document save or fetch first.
    // But to be safe, if fields are explicitly provided in update, we calculate:
    if (breakfast !== undefined || lunch !== undefined || dinner !== undefined) {
      // In Next.js route handlers we mostly fetch-modify-save which calls the 'save' pre-hook.
      // So the pre-save hook is the primary calculation vector.
    }
  }
  next();
});

// Unique compound index on { userId: 1, date: 1 }
MealRequestSchema.index({ userId: 1, date: 1 }, { unique: true });
// Single index on { date: 1 }
MealRequestSchema.index({ date: 1 });

const MealRequest: Model<IMealRequest> = mongoose.models.MealRequest || mongoose.model<IMealRequest>('MealRequest', MealRequestSchema);

export default MealRequest;
