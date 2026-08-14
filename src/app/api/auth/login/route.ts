import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import Setting from '@/models/Setting';
import bcrypt from 'bcryptjs';
import { signToken } from '@/lib/auth';

export async function POST(request: Request) {
  try {
    await dbConnect();

    // Check if seeding is needed
    const userCount = await User.countDocuments();
    if (userCount === 0) {
      // Hash passwords
      const adminHash = await bcrypt.hash('admin123', 10);
      const cookHash = await bcrypt.hash('cook123', 10);
      const staffHash = await bcrypt.hash('staff123', 10);

      // Create users
      await User.create([
        {
          name: 'System Admin',
          email: 'admin@ukchammery.com',
          passwordHash: adminHash,
          role: 'admin',
          status: 'active',
          balance: 0,
          location: 'none',
        },
        {
          name: 'Kitchen Chef',
          email: 'cook@ukchammery.com',
          passwordHash: cookHash,
          role: 'cook',
          status: 'active',
          balance: 0,
          location: 'none',
        },
        {
          name: 'Office Staff',
          email: 'staff@ukchammery.com',
          passwordHash: staffHash,
          role: 'user',
          status: 'active',
          balance: 12000,
          location: 'none',
        },
      ]);

      // Seed settings
      await Setting.findOneAndUpdate(
        { key: 'cutoff_breakfast' },
        { value: '07:30' },
        { upsert: true, new: true }
      );
      await Setting.findOneAndUpdate(
        { key: 'cutoff_lunch' },
        { value: '10:00' },
        { upsert: true, new: true }
      );
      await Setting.findOneAndUpdate(
        { key: 'cutoff_dinner' },
        { value: '18:00' },
        { upsert: true, new: true }
      );
    }

    const { email, password } = await request.json();

    if (!email || !password) {
      return NextResponse.json({ error: 'Email and password are required' }, { status: 400 });
    }

    const user = await User.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    if (user.status !== 'active') {
      return NextResponse.json({ error: 'Account is inactive' }, { status: 403 });
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Sign token
    const token = await signToken({
      userId: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    });

    const response = NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
        balance: user.balance,
        location: user.location,
      },
    });

    // Set JWT in HTTP-Only Cookie
    response.cookies.set('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 30 * 24 * 60 * 60, // 30 days
      path: '/',
    });

    return response;
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
