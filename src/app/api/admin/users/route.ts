import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import MealRequest from '@/models/MealRequest';
import HistoryLog from '@/models/HistoryLog';
import MonthlySummary from '@/models/MonthlySummary';
import bcrypt from 'bcryptjs';

export async function GET(request: Request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    let filter = {};
    if (search) {
      filter = {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
        ],
      };
    }

    const users = await User.find(filter).select('-passwordHash').sort({ createdAt: -1 });

    return NextResponse.json({ success: true, users });
  } catch (error: any) {
    console.error('Fetch users admin error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { name, email, password, role, status, location, balance } = await request.json();

    if (!name || !email || !password || !role) {
      return NextResponse.json({ error: 'Name, email, password, and role are required' }, { status: 400 });
    }

    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      return NextResponse.json({ error: 'Email already in use' }, { status: 400 });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const newUser = await User.create({
      name,
      email: email.toLowerCase().trim(),
      passwordHash,
      role,
      status: status || 'active',
      location: location || 'none',
      balance: balance || 0,
    });

    await HistoryLog.create({
      userId: adminId,
      action: 'Create User',
      details: `${adminName} registered new user ${name} (${email}) with role ${role}.`,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: newUser._id.toString(),
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        status: newUser.status,
        balance: newUser.balance,
        location: newUser.location,
      },
    });
  } catch (error: any) {
    console.error('Create user admin error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const body = await request.json();
    const { overrideMeal, userId } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // 1. Admin Override Meal Booking Action
    if (overrideMeal) {
      const { date, breakfast, lunch, dinner } = body;
      if (!date) {
        return NextResponse.json({ error: 'Date is required for meal override' }, { status: 400 });
      }

      // Check if month finalized
      const monthStr = date.substring(0, 7);
      const isLocked = await MealRequest.exists({ date: { $regex: `^${monthStr}` } }); // just safety, let's look up finalization
      const summary = await MonthlySummary.findOne({ month: monthStr });
      if (summary && summary.finalized) {
        return NextResponse.json({ error: 'This month has been finalized and locked. Bookings cannot be overridden.' }, { status: 400 });
      }

      let mealReq = await MealRequest.findOne({ userId, date });
      if (!mealReq) {
        mealReq = new MealRequest({
          userId,
          date,
          breakfast,
          lunch,
          dinner,
        });
      } else {
        mealReq.breakfast = breakfast;
        mealReq.lunch = lunch;
        mealReq.dinner = dinner;
      }

      await mealReq.save();

      await HistoryLog.create({
        userId: adminId,
        action: 'Admin Override Booking',
        details: `${adminName} overrode booking for ${targetUser.name} on ${date}: Breakfast=${breakfast}, Lunch=${lunch}, Dinner=${dinner}`,
      });

      return NextResponse.json({ success: true, message: 'Meal booking overridden successfully', mealRequest: mealReq });
    }

    // 2. Standard User Profile Update Action
    const { name, email, password, role, status, location, balance } = body;

    // Check email uniqueness if email changed
    if (email && email.toLowerCase().trim() !== targetUser.email) {
      const emailUsed = await User.findOne({ email: email.toLowerCase().trim() });
      if (emailUsed) {
        return NextResponse.json({ error: 'Email already in use' }, { status: 400 });
      }
      targetUser.email = email.toLowerCase().trim();
    }

    if (name) targetUser.name = name;
    if (role) targetUser.role = role;
    if (status) targetUser.status = status;
    if (location) targetUser.location = location;

    // Manage password change
    if (password) {
      targetUser.passwordHash = await bcrypt.hash(password, 10);
    }

    // Handle balance delta log if changed
    if (balance !== undefined && balance !== targetUser.balance) {
      const oldBal = targetUser.balance;
      targetUser.balance = balance;
      await HistoryLog.create({
        userId: adminId,
        action: 'Admin Adjust Balance',
        details: `${adminName} updated ${targetUser.name} balance from ${oldBal} to ${balance}.`,
      });
    }

    await targetUser.save();

    await HistoryLog.create({
      userId: adminId,
      action: 'Update User Profile',
      details: `${adminName} updated profile fields for user ${targetUser.name}.`,
    });

    return NextResponse.json({
      success: true,
      user: {
        id: targetUser._id.toString(),
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
        status: targetUser.status,
        balance: targetUser.balance,
        location: targetUser.location,
      },
    });
  } catch (error: any) {
    console.error('Update user admin error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    await dbConnect();
    const adminId = request.headers.get('x-user-id') || '';
    const adminName = request.headers.get('x-user-name') || 'Admin';

    const { searchParams } = new URL(request.url);
    let userId = searchParams.get('id');

    if (!userId) {
      const body = await request.json().catch(() => ({}));
      userId = body.userId;
    }

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const targetUser = await User.findById(userId);
    if (!targetUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Prevent deleting oneself
    if (userId === adminId) {
      return NextResponse.json({ error: 'Cannot delete your own admin account' }, { status: 400 });
    }

    // Clean up related records (optional or mandatory? Let's just remove user)
    await User.findByIdAndDelete(userId);

    // Write log
    await HistoryLog.create({
      userId: adminId,
      action: 'Delete User',
      details: `${adminName} deleted user ${targetUser.name} (${targetUser.email}).`,
    });

    return NextResponse.json({ success: true, message: `User ${targetUser.name} deleted successfully` });
  } catch (error: any) {
    console.error('Delete user admin error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
