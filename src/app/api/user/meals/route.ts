import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import MealRequest from '@/models/MealRequest';
import User from '@/models/User';
import Setting from '@/models/Setting';
import Payment from '@/models/Payment';
import MonthlySummary from '@/models/MonthlySummary';
import HistoryLog from '@/models/HistoryLog';

// Helper to get formatted date string (YYYY-MM-DD)
function getFormattedDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

// Helper to get local time string (HH:MM)
function getLocalTimeStr(): string {
  const d = new Date();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${hours}:${minutes}`;
}

export async function GET(request: Request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const today = new Date();
    const todayStr = getFormattedDate(today);

    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowStr = getFormattedDate(tomorrow);

    // 1. Fetch today & tomorrow selections
    const todaySelection = await MealRequest.findOne({ userId, date: todayStr });
    const tomorrowSelection = await MealRequest.findOne({ userId, date: tomorrowStr });

    // 2. Fetch meal history (last 50 requests)
    const mealHistory = await MealRequest.find({ userId })
      .sort({ date: -1 })
      .limit(50);

    // 3. Current month stats
    const currentMonthStr = todayStr.substring(0, 7); // YYYY-MM
    const currentMonthMeals = await MealRequest.find({
      userId,
      date: { $regex: `^${currentMonthStr}` },
    });

    let breakfastCount = 0;
    let lunchCount = 0;
    let dinnerCount = 0;
    let totalPoints = 0;

    currentMonthMeals.forEach((meal) => {
      if (meal.breakfast) {
        breakfastCount++;
        totalPoints += 1;
      }
      if (meal.lunch) {
        lunchCount++;
        totalPoints += 2;
      }
      if (meal.dinner) {
        dinnerCount++;
        totalPoints += 1;
      }
    });

    // Point Price calculation
    let pointPrice = 0;
    let isEstimated = true;
    let allocatedAmount = 0;

    // Check finalized summary
    const summary = await MonthlySummary.findOne({ month: currentMonthStr });
    if (summary) {
      allocatedAmount = summary.allocatedAmount;
      if (summary.finalized) {
        pointPrice = summary.pointPrice;
        isEstimated = false;
      } else if (summary.allocatedAmount > 0) {
        // Calculate estimated point price from all meal points in DB this month
        const totalPointsAllUsersResult = await MealRequest.aggregate([
          { $match: { date: { $regex: `^${currentMonthStr}` } } },
          { $group: { _id: null, total: { $sum: '$points' } } },
        ]);
        const totalPointsAllUsers = totalPointsAllUsersResult[0]?.total || 0;
        pointPrice = totalPointsAllUsers > 0 ? summary.allocatedAmount / totalPointsAllUsers : 0;
      }
    }

    const totalCost = totalPoints * pointPrice;
    
    // Fetch latest user details to get actual balance
    const user = await User.findById(userId);
    const balance = user ? user.balance : 0;
    const estimatedRemainingBalance = balance - totalCost;

    // 4. Payments
    const currentMonthPayments = await Payment.find({
      userId,
      month: currentMonthStr,
    }).sort({ date: -1 });

    const paymentHistory = await Payment.find({ userId })
      .sort({ date: -1 })
      .limit(50);

    // Load settings for display
    const cutoffBreakfast = (await Setting.findOne({ key: 'cutoff_breakfast' }))?.value || '07:30';
    const cutoffLunch = (await Setting.findOne({ key: 'cutoff_lunch' }))?.value || '10:00';
    const cutoffDinner = (await Setting.findOne({ key: 'cutoff_dinner' }))?.value || '18:00';

    return NextResponse.json({
      success: true,
      todaySelection,
      tomorrowSelection,
      mealHistory,
      stats: {
        month: currentMonthStr,
        breakfastCount,
        lunchCount,
        dinnerCount,
        totalPoints,
        pointPrice,
        isEstimated,
        totalCost,
        balance,
        estimatedRemainingBalance,
        allocatedAmount,
      },
      currentMonthPayments,
      paymentHistory,
      cutoffs: {
        breakfast: cutoffBreakfast,
        lunch: cutoffLunch,
        dinner: cutoffDinner,
      },
    });
  } catch (error: any) {
    console.error('Fetch user meals error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const userId = request.headers.get('x-user-id');
    const userName = request.headers.get('x-user-name') || 'User';
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { date, breakfast, lunch, dinner } = await request.json();

    if (!date) {
      return NextResponse.json({ error: 'Date is required' }, { status: 400 });
    }

    const today = new Date();
    const todayStr = getFormattedDate(today);

    // 1. Block past dates
    if (date < todayStr) {
      return NextResponse.json({ error: 'Cannot update bookings for past dates' }, { status: 400 });
    }

    // Check if month is finalized
    const targetMonthStr = date.substring(0, 7);
    const summary = await MonthlySummary.findOne({ month: targetMonthStr });
    if (summary && summary.finalized) {
      return NextResponse.json({ error: 'This month has been finalized and locked' }, { status: 400 });
    }

    // 2. Cutoff validation
    const existing = await MealRequest.findOne({ userId, date });
    const existingBreakfast = existing?.breakfast || false;
    const existingLunch = existing?.lunch || false;
    const existingDinner = existing?.dinner || false;

    if (date === todayStr) {
      const nowStr = getLocalTimeStr();

      // Retrieve cut-off settings
      const cutoffBreakfast = (await Setting.findOne({ key: 'cutoff_breakfast' }))?.value || '07:30';
      const cutoffLunch = (await Setting.findOne({ key: 'cutoff_lunch' }))?.value || '10:00';
      const cutoffDinner = (await Setting.findOne({ key: 'cutoff_dinner' }))?.value || '18:00';

      if (breakfast !== existingBreakfast && nowStr > cutoffBreakfast) {
        return NextResponse.json({ error: `Breakfast booking update is closed (cutoff: ${cutoffBreakfast})` }, { status: 400 });
      }
      if (lunch !== existingLunch && nowStr > cutoffLunch) {
        return NextResponse.json({ error: `Lunch booking update is closed (cutoff: ${cutoffLunch})` }, { status: 400 });
      }
      if (dinner !== existingDinner && nowStr > cutoffDinner) {
        return NextResponse.json({ error: `Dinner booking update is closed (cutoff: ${cutoffDinner})` }, { status: 400 });
      }
    }

    // 3. Upsert meal request
    // We fetch and update or save to trigger Mongoose pre-save hook for points
    let mealRequest = await MealRequest.findOne({ userId, date });
    if (!mealRequest) {
      mealRequest = new MealRequest({
        userId,
        date,
        breakfast,
        lunch,
        dinner,
      });
    } else {
      mealRequest.breakfast = breakfast;
      mealRequest.lunch = lunch;
      mealRequest.dinner = dinner;
    }

    await mealRequest.save();

    // 4. Log in HistoryLog
    await HistoryLog.create({
      userId,
      action: 'Meal Booking',
      details: `${userName} updated booking for ${date}: Breakfast=${breakfast}, Lunch=${lunch}, Dinner=${dinner}`,
    });

    return NextResponse.json({
      success: true,
      mealRequest,
    });
  } catch (error: any) {
    console.error('Update meal booking error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
