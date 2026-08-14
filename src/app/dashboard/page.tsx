'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Preloader from '@/components/Preloader';
import AdminDashboard from '@/components/AdminDashboard';
import CookDashboard from '@/components/CookDashboard';
import UserDashboard from '@/components/UserDashboard';

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchSession = async () => {
    try {
      const res = await fetch('/api/auth/me');
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error('Unauthorized');
      }

      setUser(data.user);
      setLoading(false);
    } catch (err) {
      // Force cookie logout and redirect to login
      router.push('/login');
    }
  };

  useEffect(() => {
    fetchSession();
  }, []);

  const handleLogout = async () => {
    setLoading(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout request failed', err);
    }
    router.push('/login');
    router.refresh();
  };

  if (loading) {
    return <Preloader text="Preparing your dashboard..." />;
  }

  if (!user) {
    return <Preloader text="Redirecting to login..." />;
  }

  // Render role-specific dashboards
  switch (user.role) {
    case 'admin':
      return <AdminDashboard user={user} onLogout={handleLogout} />;
    case 'cook':
      return <CookDashboard user={user} onLogout={handleLogout} />;
    case 'user':
    default:
      return <UserDashboard user={user} onLogout={handleLogout} />;
  }
}
