import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import MonthlySummary from '@/models/MonthlySummary';
import HistoryLog from '@/models/HistoryLog';

function getFormattedDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export async function GET(request: Request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const monthParam = searchParams.get('month');

    const currentMonth = monthParam || getFormattedDate(new Date());

    const summary = await MonthlySummary.findOne({ month: currentMonth });

    return NextResponse.json({
      success: true,
      month: currentMonth,
      allocatedAmount: summary?.allocatedAmount || 0,
      finalized: summary?.finalized || false,
    });
  } catch (error: any) {
    console.error('Fetch allocation error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { month, amount } = await request.json();

    if (!month || amount === undefined) {
      return NextResponse.json({ error: 'Month and amount are required' }, { status: 400 });
    }

    if (amount < 0) {
      return NextResponse.json({ error: 'Amount must be non-negative' }, { status: 400 });
    }

    let summary = await MonthlySummary.findOne({ month });

    if (summary && summary.finalized) {
      return NextResponse.json({ error: 'This month is finalized and locked. Budget allocation cannot be modified.' }, { status: 400 });
    }

    summary = await MonthlySummary.findOneAndUpdate(
      { month },
      { allocatedAmount: amount },
      { upsert: true, new: true }
    );

    await HistoryLog.create({
      userId: adminId,
      action: 'Allocate Budget',
      details: `${adminName} allocated budget of ${amount} for month ${month}.`,
    });

    return NextResponse.json({
      success: true,
      summary,
    });
  } catch (error: any) {
    console.error('Save allocation error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
