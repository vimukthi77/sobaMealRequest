import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Payment from '@/models/Payment';
import User from '@/models/User';
import HistoryLog from '@/models/HistoryLog';

export async function GET() {
  try {
    await dbConnect();
    const payments = await Payment.find({})
      .populate('userId', 'name email balance')
      .populate('recordedBy', 'name')
      .sort({ date: -1 });

    return NextResponse.json({ success: true, payments });
  } catch (error: any) {
    console.error('Fetch payments error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { userId, amount, month, status, notes } = await request.json();

    if (!userId || !amount || !month) {
      return NextResponse.json({ error: 'User ID, amount, and month are required' }, { status: 400 });
    }

    if (amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than zero' }, { status: 400 });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Create payment
    const payment = await Payment.create({
      userId,
      amount,
      month,
      status: status || 'paid',
      notes,
      recordedBy: adminId,
    });

    // Update user balance: add amount
    targetUser.balance += amount;
    await targetUser.save();

    await HistoryLog.create({
      userId: adminId,
      action: 'Record Payment',
      details: `${adminName} recorded payment of ${amount} for ${targetUser.name} for month ${month}.`,
    });

    return NextResponse.json({ success: true, payment });
  } catch (error: any) {
    console.error('Record payment error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { paymentId, amount, status, notes } = await request.json();

    if (!paymentId) {
      return NextResponse.json({ error: 'Payment ID is required' }, { status: 400 });
    }

    const payment = await Payment.findById(paymentId);
    if (!payment) {
      return NextResponse.json({ error: 'Payment record not found' }, { status: 404 });
    }

    const targetUser = await User.findById(payment.userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User associated with payment not found' }, { status: 404 });
    }

    let delta = 0;
    const oldAmount = payment.amount;

    if (amount !== undefined) {
      if (amount <= 0) {
        return NextResponse.json({ error: 'Amount must be greater than zero' }, { status: 400 });
      }
      delta = amount - oldAmount;
      payment.amount = amount;
    }

    if (status !== undefined) {
      payment.status = status;
    }

    if (notes !== undefined) {
      payment.notes = notes;
    }

    // Adjust user balance by delta (newAmount - oldAmount)
    if (delta !== 0) {
      targetUser.balance += delta;
      await targetUser.save();
    }

    await payment.save();

    await HistoryLog.create({
      userId: adminId,
      action: 'Edit Payment',
      details: `${adminName} edited payment ID ${paymentId} for ${targetUser.name}: old amount ${oldAmount}, new amount ${payment.amount}.`,
    });

    return NextResponse.json({ success: true, payment });
  } catch (error: any) {
    console.error('Edit payment error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
