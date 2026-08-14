import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import HistoryLog from '@/models/HistoryLog';

export async function GET() {
  try {
    await dbConnect();
    const history = await HistoryLog.find({})
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(200);

    return NextResponse.json({ success: true, history });
  } catch (error: any) {
    console.error('Fetch history error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
