import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IPayment extends Document {
  userId: mongoose.Types.ObjectId;
  amount: number;
  month: string; // Format: YYYY-MM
  date: Date;
  recordedBy: mongoose.Types.ObjectId;
  status: 'paid' | 'unpaid';
  notes?: string;
}

const PaymentSchema: Schema<IPayment> = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  amount: { type: Number, required: true, min: [0.01, 'Amount must be positive'] },
  month: { type: String, required: true },
  date: { type: Date, default: Date.now, required: true },
  recordedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  status: { type: String, enum: ['paid', 'unpaid'], default: 'paid', required: true },
  notes: { type: String },
});

PaymentSchema.index({ userId: 1, month: 1 });

const Payment: Model<IPayment> = mongoose.models.Payment || mongoose.model<IPayment>('Payment', PaymentSchema);

export default Payment;
