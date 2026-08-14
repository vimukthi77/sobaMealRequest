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

export async function GET(request: Request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const dateParam = searchParams.get('date');
    const searchParam = searchParams.get('search') || '';

    const todayStr = getFormattedDate(new Date());
    const targetDate = dateParam || todayStr;

    // Fetch meal requests for this target date
    const requests = await MealRequest.find({ date: targetDate }).populate('userId', 'name location role');

    // Aggregate counts & lists
    const responseData = {
      date: targetDate,
      totals: {
        breakfast: 0,
        lunch: 0,
        dinner: 0,
        dinnerOffice: 0,
        dinnerUkGuest: 0,
        dinnerUkGuest2: 0,
        dinnerKadanaGuest: 0,
      },
      lists: {
        breakfast: [] as string[],
        lunch: [] as string[],
        dinnerOffice: [] as string[],
        dinnerUkGuest: [] as string[],
        dinnerUkGuest2: [] as string[],
        dinnerKadanaGuest: [] as string[],
      },
    };

    requests.forEach((req) => {
      const user = req.userId as any;
      if (!user) return;

      const name = user.name;
      const location = user.location || 'none';

      // Aggregate counts (overall, unfiltered by search query for kitchen reference)
      if (req.breakfast) responseData.totals.breakfast++;
      if (req.lunch) responseData.totals.lunch++;
      if (req.dinner) {
        responseData.totals.dinner++;
        if (location === 'UK Guest') responseData.totals.dinnerUkGuest++;
        else if (location === 'UK Guest 2') responseData.totals.dinnerUkGuest2++;
        else if (location === 'Kadana Guest') responseData.totals.dinnerKadanaGuest++;
        else responseData.totals.dinnerOffice++;
      }

      // If there is a search filter, skip adding to lists if it doesn't match
      if (searchParam && !name.toLowerCase().includes(searchParam.toLowerCase())) {
        return;
      }

      // Add to lists
      if (req.breakfast) {
        responseData.lists.breakfast.push(name);
      }
      if (req.lunch) {
        responseData.lists.lunch.push(name);
      }
      if (req.dinner) {
        if (location === 'UK Guest') {
          responseData.lists.dinnerUkGuest.push(name);
        } else if (location === 'UK Guest 2') {
          responseData.lists.dinnerUkGuest2.push(name);
        } else if (location === 'Kadana Guest') {
          responseData.lists.dinnerKadanaGuest.push(name);
        } else {
          responseData.lists.dinnerOffice.push(name);
        }
      }
    });

    return NextResponse.json({
      success: true,
      data: responseData,
    });
  } catch (error: any) {
    console.error('Cook meals fetch error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
