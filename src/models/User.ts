import mongoose, { Schema, Document, Model } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: 'admin' | 'cook' | 'user';
  status: 'active' | 'inactive';
  balance: number;
  location: 'none' | 'UK Guest' | 'UK Guest 2' | 'Kadana Guest';
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema: Schema<IUser> = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ['admin', 'cook', 'user'], required: true },
    status: { type: String, enum: ['active', 'inactive'], default: 'active', required: true },
    balance: { type: Number, default: 0, required: true },
    location: {
      type: String,
      enum: ['none', 'UK Guest', 'UK Guest 2', 'Kadana Guest'],
      default: 'none',
    },
  },
  { timestamps: true }
);

const User: Model<IUser> = mongoose.models.User || mongoose.model<IUser>('User', UserSchema);

export default User;
