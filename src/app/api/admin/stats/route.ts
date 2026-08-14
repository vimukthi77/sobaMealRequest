import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import MealRequest from '@/models/MealRequest';
import Payment from '@/models/Payment';
import MonthlySummary from '@/models/MonthlySummary';

function getFormattedDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function GET() {
  try {
    await dbConnect();

    const today = new Date();
    const todayStr = getFormattedDate(today);
    const currentMonthStr = todayStr.substring(0, 7); // YYYY-MM

    // 1. Month-to-date collection (Sum of payments in current month)
    const paymentsThisMonth = await Payment.aggregate([
      { $match: { month: currentMonthStr, status: 'paid' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]);
    const mtdCollection = paymentsThisMonth[0]?.total || 0;

    // 2. Current month's allocated budget
    const summary = await MonthlySummary.findOne({ month: currentMonthStr });
    const allocatedBudget = summary?.allocatedAmount || 0;

    // 3. Meal counts for current month
    const mealsThisMonth = await MealRequest.find({
      date: { $regex: `^${currentMonthStr}` },
    }).populate('userId', 'location');

    let breakfastCount = 0;
    let lunchCount = 0;
    let dinnerCount = 0;
    let totalPoints = 0;

    let dinnerOffice = 0;
    let dinnerUkGuest = 0;
    let dinnerUkGuest2 = 0;
    let dinnerKadanaGuest = 0;

    mealsThisMonth.forEach((meal) => {
      const user = meal.userId as any;
      const location = user?.location || 'none';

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
        if (location === 'UK Guest') dinnerUkGuest++;
        else if (location === 'UK Guest 2') dinnerUkGuest2++;
        else if (location === 'Kadana Guest') dinnerKadanaGuest++;
        else dinnerOffice++;
      }
    });

    // Point Price calculation
    let pointPrice = 0;
    if (summary && summary.finalized) {
      pointPrice = summary.pointPrice;
    } else if (allocatedBudget > 0 && totalPoints > 0) {
      pointPrice = allocatedBudget / totalPoints;
    }

    // 4. Pending payment counts
    const pendingPaymentCount = await Payment.countDocuments({ status: 'unpaid' });

    // 5. Due balance counts (users with balance <= 0)
    const dueBalanceCount = await User.countDocuments({ balance: { $lt: 0 }, role: 'user' });

    // 6. Registered users count
    const registeredUsersCount = await User.countDocuments({ role: 'user' });

    // --- CHART DATA GENERATION ---

    // 6.1. Daily requests (last 15 days)
    const dailyRequestsChart = [];
    for (let i = 14; i >= 0; i--) {
      const d = new Date();
      d.setDate(today.getDate() - i);
      const dateStr = getFormattedDate(d);

      const count = await MealRequest.countDocuments({
        date: dateStr,
        $or: [{ breakfast: true }, { lunch: true }, { dinner: true }],
      });

      dailyRequestsChart.push({
        date: dateStr.substring(5), // MM-DD format
        count,
      });
    }

    // Helper for generating months list (last 6 months)
    const last6Months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date();
      d.setMonth(today.getMonth() - i);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      last6Months.push(`${y}-${m}`);
    }

    // 6.2. Monthly points (last 6 months)
    const monthlyPointsChart = [];
    for (const month of last6Months) {
      const result = await MealRequest.aggregate([
        { $match: { date: { $regex: `^${month}` } } },
        { $group: { _id: null, total: { $sum: '$points' } } },
      ]);
      monthlyPointsChart.push({
        month,
        points: result[0]?.total || 0,
      });
    }

    // 6.3. Monthly collections (last 6 months)
    const monthlyCollectionsChart = [];
    for (const month of last6Months) {
      const result = await Payment.aggregate([
        { $match: { month, status: 'paid' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]);
      monthlyCollectionsChart.push({
        month,
        amount: result[0]?.total || 0,
      });
    }

    // 6.4. Top 10 consumers (ranking by points) in current month
    const topConsumersAggregate = await MealRequest.aggregate([
      { $match: { date: { $regex: `^${currentMonthStr}` } } },
      { $group: { _id: '$userId', points: { $sum: '$points' } } },
      { $sort: { points: -1 } },
      { $limit: 10 },
    ]);

    const topConsumersChart = [];
    for (const entry of topConsumersAggregate) {
      const user = await User.findById(entry._id).select('name');
      if (user) {
        topConsumersChart.push({
          name: user.name,
          points: entry.points,
        });
      }
    }

    return NextResponse.json({
      success: true,
      stats: {
        registeredUsersCount,
        mtdCollection,
        allocatedBudget,
        pointPrice,
        breakfastCount,
        lunchCount,
        dinnerCount,
        dinnerOffice,
        dinnerUkGuest,
        dinnerUkGuest2,
        dinnerKadanaGuest,
        pendingPaymentCount,
        dueBalanceCount,
      },
      charts: {
        dailyRequests: dailyRequestsChart,
        monthlyPoints: monthlyPointsChart,
        monthlyCollections: monthlyCollectionsChart,
        topConsumers: topConsumersChart,
      },
    });
  } catch (error: any) {
    console.error('Admin stats error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
