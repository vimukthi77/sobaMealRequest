import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import Setting from '@/models/Setting';
import HistoryLog from '@/models/HistoryLog';

export async function GET() {
  try {
    await dbConnect();
    const cutoffBreakfast = (await Setting.findOne({ key: 'cutoff_breakfast' }))?.value || '07:30';
    const cutoffLunch = (await Setting.findOne({ key: 'cutoff_lunch' }))?.value || '10:00';
    const cutoffDinner = (await Setting.findOne({ key: 'cutoff_dinner' }))?.value || '18:00';

    return NextResponse.json({
      success: true,
      settings: {
        cutoff_breakfast: cutoffBreakfast,
        cutoff_lunch: cutoffLunch,
        cutoff_dinner: cutoffDinner,
      },
    });
  } catch (error: any) {
    console.error('Fetch settings error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { cutoff_breakfast, cutoff_lunch, cutoff_dinner } = await request.json();

    if (cutoff_breakfast) {
      await Setting.findOneAndUpdate(
        { key: 'cutoff_breakfast' },
        { value: cutoff_breakfast },
        { upsert: true }
      );
    }
    if (cutoff_lunch) {
      await Setting.findOneAndUpdate(
        { key: 'cutoff_lunch' },
        { value: cutoff_lunch },
        { upsert: true }
      );
    }
    if (cutoff_dinner) {
      await Setting.findOneAndUpdate(
        { key: 'cutoff_dinner' },
        { value: cutoff_dinner },
        { upsert: true }
      );
    }

    await HistoryLog.create({
      userId: adminId,
      action: 'Update Settings',
      details: `${adminName} updated cut-off times: Breakfast=${cutoff_breakfast}, Lunch=${cutoff_lunch}, Dinner=${cutoff_dinner}.`,
    });

    return NextResponse.json({ success: true, message: 'Settings updated successfully' });
  } catch (error: any) {
    console.error('Update settings error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
