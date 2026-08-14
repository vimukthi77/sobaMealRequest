import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import MealRequest from '@/models/MealRequest';
import MonthlySummary from '@/models/MonthlySummary';
import Notification from '@/models/Notification';
import HistoryLog from '@/models/HistoryLog';
import { sendBillingEmail } from '@/lib/email';

export async function POST(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { month } = await request.json();

    if (!month) {
      return NextResponse.json({ error: 'Month (YYYY-MM) is required' }, { status: 400 });
    }

    // 1. Fetch MonthlySummary for checking allocation
    let summary = await MonthlySummary.findOne({ month });
    if (!summary || summary.allocatedAmount <= 0) {
      return NextResponse.json(
        { error: 'Please allocate a budget for this month before finalization.' },
        { status: 400 }
      );
    }

    if (summary.finalized) {
      return NextResponse.json({ error: 'This month is already finalized and locked.' }, { status: 400 });
    }

    const allocatedAmount = summary.allocatedAmount;

    // 2. Fetch all active users
    const activeUsers = await User.find({ status: 'active' });

    // 3. Fetch all meal requests for the month
    const mealRequests = await MealRequest.find({
      date: { $regex: `^${month}` },
    });

    // 4. Calculate total points
    const totalPointsConsumed = mealRequests.reduce((acc, req) => acc + (req.points || 0), 0);

    if (totalPointsConsumed === 0) {
      return NextResponse.json(
        { error: 'No meal bookings found for this month. Finalization aborted.' },
        { status: 400 }
      );
    }

    // Calculate point price
    const pointPrice = allocatedAmount / totalPointsConsumed;

    // Sum user balances before deduction (for records)
    // Only sum balances of role 'user'
    const totalCollection = activeUsers
      .filter((u) => u.role === 'user')
      .reduce((acc, u) => acc + u.balance, 0);

    // 5. Deduct points and notify users
    for (const user of activeUsers) {
      if (user.role === 'user') {
        const userMeals = mealRequests.filter((req) => req.userId.toString() === user._id.toString());

        let breakfastCount = 0;
        let lunchCount = 0;
        let dinnerCount = 0;
        let userPoints = 0;

        userMeals.forEach((meal) => {
          if (meal.breakfast) {
            breakfastCount++;
            userPoints += 1;
          }
          if (meal.lunch) {
            lunchCount++;
            userPoints += 2;
          }
          if (meal.dinner) {
            dinnerCount++;
            userPoints += 1;
          }
        });

        const cost = userPoints * pointPrice;

        // Deduct from wallet balance
        user.balance -= cost;
        await user.save();

        // Create notification
        await Notification.create({
          userId: user._id,
          title: `Monthly Billing Finalized - ${month}`,
          message: `Billing for ${month} has been finalized. Points: ${userPoints}, Cost: $${cost.toFixed(2)}. Remaining balance: $${user.balance.toFixed(2)}.`,
        });

        // Send Statement Email
        await sendBillingEmail({
          to: user.email,
          name: user.name,
          month,
          breakfastCount,
          lunchCount,
          dinnerCount,
          points: userPoints,
          pointPrice,
          cost,
          balance: user.balance,
        });
      } else if (user.role === 'cook') {
        // Reset cook balance to 0
        user.balance = 0;
        await user.save();
      }
    }

    // 6. Update MonthlySummary
    summary.totalCollection = totalCollection;
    summary.totalPoints = totalPointsConsumed;
    summary.pointPrice = pointPrice;
    summary.finalized = true;
    summary.finalizedAt = new Date();
    summary.finalizedBy = adminId as any;
    await summary.save();

    // 7. Audit log
    await HistoryLog.create({
      userId: adminId,
      action: 'Finalize Month',
      details: `${adminName} finalized billing for month ${month}. Budget: ${allocatedAmount}, Total Points: ${totalPointsConsumed}, Point Price: ${pointPrice.toFixed(4)}, Collections pre-deduction: ${totalCollection}.`,
    });

    return NextResponse.json({
      success: true,
      message: `Billing for ${month} finalized successfully.`,
      summary: {
        month,
        allocatedAmount,
        totalPoints: totalPointsConsumed,
        pointPrice,
        totalCollection,
      },
    });
  } catch (error: any) {
    console.error('Finalize month error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
