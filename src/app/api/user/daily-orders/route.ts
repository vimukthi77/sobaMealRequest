import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import MealRequest from '@/models/MealRequest';
import User from '@/models/User';

function getFormattedDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function getOrdersForDate(dateStr: string) {
  const requests = await MealRequest.find({ date: dateStr }).populate('userId', 'name location');

  const result = {
    breakfast: { count: 0, users: [] as string[] },
    lunch: { count: 0, users: [] as string[] },
    dinner: {
      count: 0,
      office: [] as string[],      // location = 'none'
      ukGuest: [] as string[],     // location = 'UK Guest'
      ukGuest2: [] as string[],    // location = 'UK Guest 2'
      kadanaGuest: [] as string[],  // location = 'Kadana Guest'
    },
  };

  requests.forEach((req) => {
    const user = req.userId as any;
    if (!user) return;

    const name = user.name;
    const location = user.location || 'none';

    if (req.breakfast) {
      result.breakfast.count++;
      result.breakfast.users.push(name);
    }
    if (req.lunch) {
      result.lunch.count++;
      result.lunch.users.push(name);
    }
    if (req.dinner) {
      result.dinner.count++;
      if (location === 'UK Guest') {
        result.dinner.ukGuest.push(name);
      } else if (location === 'UK Guest 2') {
        result.dinner.ukGuest2.push(name);
      } else if (location === 'Kadana Guest') {
        result.dinner.kadanaGuest.push(name);
      } else {
        result.dinner.office.push(name);
      }
    }
  });

  return result;
}

export async function GET() {
  try {
    await dbConnect();

    const today = new Date();
    const todayStr = getFormattedDate(today);

    const tomorrow = new Date();
    tomorrow.setDate(today.getDate() + 1);
    const tomorrowStr = getFormattedDate(tomorrow);

    const todayOrders = await getOrdersForDate(todayStr);
    const tomorrowOrders = await getOrdersForDate(tomorrowStr);

    return NextResponse.json({
      success: true,
      today: todayOrders,
      tomorrow: tomorrowOrders,
    });
  } catch (error: any) {
    console.error('Fetch daily orders error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
