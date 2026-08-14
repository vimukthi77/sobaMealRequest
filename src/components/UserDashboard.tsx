'use client';

import React, { useState, useEffect } from 'react';
import { 
  Utensils, History, Bell, User as UserIcon, LogOut, Check, AlertTriangle, 
  Clock, DollarSign, ArrowUpRight, ShieldAlert, Key, MapPin, CheckCheck, Lock, AlertCircle, BarChart3
} from 'lucide-react';
import Preloader from './Preloader';
import Logo from './Logo';

interface UserDashboardProps {
  user: any;
  onLogout: () => void;
}

export default function UserDashboard({ user, onLogout }: UserDashboardProps) {
  // Navigation Tabs: 'order' | 'history' | 'overview' | 'notifications' | 'settings'
  const [activeTab, setActiveTab] = useState<'order' | 'history' | 'overview' | 'notifications' | 'settings'>('order');
  // Order Sub-Day: 'today' | 'tomorrow'
  const [orderDay, setOrderDay] = useState<'today' | 'tomorrow'>('today');
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Booking states
  const [todaySelection, setTodaySelection] = useState<any>(null);
  const [tomorrowSelection, setTomorrowSelection] = useState<any>(null);
  const [mealHistory, setMealHistory] = useState<any[]>([]);
  const [currentMonthPayments, setCurrentMonthPayments] = useState<any[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [cutoffs, setCutoffs] = useState({ breakfast: '07:30', lunch: '10:00', dinner: '18:00' });

  // Notifications
  const [notifications, setNotifications] = useState<any[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState(0);

  // Change Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwLoading, setPwLoading] = useState(false);
  const [pwError, setPwError] = useState('');
  const [pwSuccess, setPwSuccess] = useState('');

  // Daily orders (who ordered what)
  const [dailyOrders, setDailyOrders] = useState<any>(null);

  // Local temp selection states for modern submit button workflow
  const [tempSelection, setTempSelection] = useState({ breakfast: false, lunch: false, dinner: false });
  const [savingBookings, setSavingBookings] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);



  function isCutoffPassed(mealType: 'breakfast' | 'lunch' | 'dinner') {
    if (orderDay !== 'today') return false;
    const now = new Date();
    const nowStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const cutoffTime = cutoffs[mealType];
    return nowStr > cutoffTime;
  }

  // Toggle meal selection in local state
  const toggleTempMeal = (mealType: 'breakfast' | 'lunch' | 'dinner') => {
    if (isCutoffPassed(mealType)) return;
    setTempSelection(prev => ({
      ...prev,
      [mealType]: !prev[mealType]
    }));
  };

  const activeDbSelection = orderDay === 'today' ? todaySelection : tomorrowSelection;
  
  // Sync local tempSelection with database state when active selection changes
  useEffect(() => {
    setTempSelection({
      breakfast: activeDbSelection?.breakfast || false,
      lunch: activeDbSelection?.lunch || false,
      dinner: activeDbSelection?.dinner || false,
    });
  }, [orderDay, todaySelection, tomorrowSelection]);

  const isChanged = 
    (tempSelection.breakfast !== (activeDbSelection?.breakfast || false)) ||
    (tempSelection.lunch !== (activeDbSelection?.lunch || false)) ||
    (tempSelection.dinner !== (activeDbSelection?.dinner || false));

  // Fetch all user dashboard details
  const fetchData = async () => {
    try {
      setError('');
      // 1. Fetch user meals, stats, history
      const resMeals = await fetch('/api/user/meals');
      const dataMeals = await resMeals.json();
      if (!resMeals.ok) throw new Error(dataMeals.error || 'Failed to fetch meals');

      setTodaySelection(dataMeals.todaySelection || { breakfast: false, lunch: false, dinner: false });
      setTomorrowSelection(dataMeals.tomorrowSelection || { breakfast: false, lunch: false, dinner: false });
      setMealHistory(dataMeals.mealHistory || []);
      setCurrentMonthPayments(dataMeals.currentMonthPayments || []);
      setPaymentHistory(dataMeals.paymentHistory || []);
      setStats(dataMeals.stats);
      if (dataMeals.cutoffs) setCutoffs(dataMeals.cutoffs);

      // 2. Fetch notifications
      const resNotif = await fetch('/api/user/notifications');
      const dataNotif = await resNotif.json();
      if (resNotif.ok) {
        setNotifications(dataNotif.notifications || []);
        setUnreadNotificationsCount(dataNotif.unreadCount || 0);
      }

      // 3. Fetch daily overall orders
      const resDaily = await fetch('/api/user/daily-orders');
      const dataDaily = await resDaily.json();
      if (resDaily.ok) {
        setDailyOrders(dataDaily);
      }

      setLoading(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error loading dashboard data');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // Save all bookings (submits local tempSelection to the database)
  const handleSaveBookings = async () => {
    setError('');
    setSuccess('');
    setSavingBookings(true);

    const targetDate = orderDay === 'today' 
      ? new Date().toLocaleDateString('en-CA') 
      : (() => {
          const d = new Date();
          d.setDate(d.getDate() + 1);
          return d.toLocaleDateString('en-CA');
        })();

    try {
      const res = await fetch('/api/user/meals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: targetDate,
          breakfast: tempSelection.breakfast,
          lunch: tempSelection.lunch,
          dinner: tempSelection.dinner,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to update selection');
      }

      // Update state locally
      if (orderDay === 'today') {
        setTodaySelection(data.mealRequest);
      } else {
        setTomorrowSelection(data.mealRequest);
      }

      setSavingBookings(false);
      setShowSuccessModal(true);
      
      // Refresh stats and lists in background
      fetchData();
    } catch (err: any) {
      setSavingBookings(false);
      setError(err.message || 'Cut-off time check failed or connection error.');
    }
  };

  // Mark all notifications as read
  const handleMarkAllNotificationsRead = async () => {
    try {
      const res = await fetch('/api/user/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ all: true }),
      });
      if (res.ok) {
        setNotifications(prev => prev.map(n => ({ ...n, read: true })));
        setUnreadNotificationsCount(0);
      }
    } catch (err) {
      console.error('Mark read failed', err);
    }
  };

  // Change password submit
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) {
      setPwError('Please fill in all fields.');
      return;
    }
    setPwLoading(true);
    setPwError('');
    setPwSuccess('');

    try {
      const res = await fetch('/api/user/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to update password');
      }

      setPwSuccess('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      setPwError(err.message || 'Incorrect current password');
    } finally {
      setPwLoading(false);
    }
  };

  if (loading) {
    return <Preloader text="Fetching your meal records..." />;
  }

  return (
    <div className="dashboard-wrapper">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-brand">
          <Logo className="header-logo-svg" style={{ width: '38px', height: '38px' }} />
          <div className="header-title-wrapper">
            <span className="header-title" style={{ fontSize: '1.05rem' }}>Meal Request &amp; Management</span>
            <span className="header-subtitle">Meal Hub</span>
          </div>
        </div>
        
        <div className="header-actions">
          <button 
            className="icon-btn" 
            onClick={() => setActiveTab('notifications')}
            title="Notifications"
          >
            <Bell size={20} />
            {unreadNotificationsCount > 0 && (
              <span className="icon-badge">{unreadNotificationsCount}</span>
            )}
          </button>
          <button className="icon-btn" onClick={onLogout} title="Logout">
            <LogOut size={20} />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="dashboard-content user-dashboard-content">
        
        {/* Top Image Banner (Only shown on Request page) */}
        {activeTab === 'order' && (
          <div className="dashboard-top-banner">
            <div className="banner-slide" style={{ backgroundImage: `url('/images/food_carousel_1.png')`, width: '100%' }}></div>
            <div className="banner-overlay"></div>
          </div>
        )}

        <div className={activeTab === 'order' ? 'dashboard-main-content' : 'dashboard-tab-content'}>
          {/* Sticky Profile and Wallet balance card (Only shown on Request page) */}
          {activeTab === 'order' && (
            <div className="user-profile-sticky">
              <div className="profile-info">
                <span className="profile-greeting">Hello,</span>
                <span className="profile-name">{user.name}</span>
                <span className="profile-location">
                  <MapPin size={10} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                  {user.location === 'none' ? 'Head Office' : user.location}
                </span>
              </div>
              <div className="profile-wallet">
                <span className="wallet-label">Wallet Balance</span>
                <span className={`wallet-value ${stats?.balance < 0 ? 'wallet-value-negative' : ''}`}>
                  LKR {stats?.balance?.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                </span>
              </div>
            </div>
          )}

          {/* Global Alert Banners */}
          {error && (
            <div className="alert-banner alert-error">
              <AlertTriangle size={18} />
              <span>{error}</span>
            </div>
          )}
          {success && (
            <div className="alert-banner alert-success">
              <Check size={18} />
              <span>{success}</span>
            </div>
          )}

          {/* TAB 1: ORDER SECTION */}
          {activeTab === 'order' && (
          <div>
            {/* Today / Tomorrow selector */}
            <div className="day-tabs">
              <button 
                className={`day-tab-btn ${orderDay === 'today' ? 'active' : ''}`}
                onClick={() => { setOrderDay('today'); setError(''); setSuccess(''); }}
              >
                Today
              </button>
              <button 
                className={`day-tab-btn ${orderDay === 'tomorrow' ? 'active' : ''}`}
                onClick={() => { setOrderDay('tomorrow'); setError(''); setSuccess(''); }}
              >
                Tomorrow
              </button>
            </div>

            {/* Toggle bookings list */}
            <div className="booking-grid">
              
              {/* Breakfast Card */}
              <div 
                className={`booking-card ${tempSelection.breakfast ? 'booking-card-selected' : ''} ${isCutoffPassed('breakfast') ? 'booking-card-disabled' : ''}`}
                onClick={() => toggleTempMeal('breakfast')}
              >
                <div className="booking-card-info">
                  <span className="booking-card-title">Breakfast</span>
                  <span className="booking-card-points">Worth 1 Point</span>
                  <span className="booking-card-cutoff">
                    <Clock size={12} />
                    Cutoff: {cutoffs.breakfast}
                  </span>
                </div>
                <div className={`booking-status-indicator ${isCutoffPassed('breakfast') ? 'disabled' : tempSelection.breakfast ? 'selected' : 'unselected'}`}>
                  {isCutoffPassed('breakfast') ? <Lock size={13} /> : tempSelection.breakfast ? <Check size={13} strokeWidth={3} /> : null}
                </div>
              </div>

              {/* Lunch Card */}
              <div 
                className={`booking-card ${tempSelection.lunch ? 'booking-card-selected' : ''} ${isCutoffPassed('lunch') ? 'booking-card-disabled' : ''}`}
                onClick={() => toggleTempMeal('lunch')}
              >
                <div className="booking-card-info">
                  <span className="booking-card-title">Lunch</span>
                  <span className="booking-card-points">Worth 2 Points</span>
                  <span className="booking-card-cutoff">
                    <Clock size={12} />
                    Cutoff: {cutoffs.lunch}
                  </span>
                </div>
                <div className={`booking-status-indicator ${isCutoffPassed('lunch') ? 'disabled' : tempSelection.lunch ? 'selected' : 'unselected'}`}>
                  {isCutoffPassed('lunch') ? <Lock size={13} /> : tempSelection.lunch ? <Check size={13} strokeWidth={3} /> : null}
                </div>
              </div>

              {/* Dinner Card */}
              <div 
                className={`booking-card ${tempSelection.dinner ? 'booking-card-selected' : ''} ${isCutoffPassed('dinner') ? 'booking-card-disabled' : ''}`}
                onClick={() => toggleTempMeal('dinner')}
              >
                <div className="booking-card-info">
                  <span className="booking-card-title">Dinner</span>
                  <span className="booking-card-points">Worth 1 Point</span>
                  <span className="booking-card-cutoff">
                    <Clock size={12} />
                    Cutoff: {cutoffs.dinner}
                  </span>
                </div>
                <div className={`booking-status-indicator ${isCutoffPassed('dinner') ? 'disabled' : tempSelection.dinner ? 'selected' : 'unselected'}`}>
                  {isCutoffPassed('dinner') ? <Lock size={13} /> : tempSelection.dinner ? <Check size={13} strokeWidth={3} /> : null}
                </div>
              </div>

            </div>

            <div style={{
              display: 'flex', 
              justifyContent: 'center', 
              marginTop: '20px', 
              transition: 'all 0.3s ease',
              opacity: isChanged ? 1 : 0.6,
              pointerEvents: isChanged ? 'auto' : 'none'
            }}>
              <button 
                className="btn btn-primary" 
                onClick={handleSaveBookings}
                style={{ 
                  padding: '12px 36px', 
                  fontSize: '0.92rem', 
                  fontWeight: 800, 
                  borderRadius: '24px', 
                  boxShadow: isChanged ? '0 8px 25px rgba(231,111,81,0.2)' : 'none',
                  backgroundColor: isChanged ? 'var(--accent)' : '#9CA3AF'
                }}
                disabled={!isChanged || savingBookings}
              >
                {savingBookings ? 'Updating...' : 'Save Requests'}
              </button>
            </div>



            {/* Daily Overall Orders list */}
            {dailyOrders && (
              <div>
                <div className="section-title">
                  <span>Daily Order Lists ({orderDay === 'today' ? 'Today' : 'Tomorrow'})</span>
                </div>

                <div className="compact-list" style={{ marginBottom: '20px' }}>
                  <div className="compact-list-item">
                    <div className="item-left">
                      <span className="item-title">Breakfast Orders</span>
                      <span className="item-subtitle" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {orderDay === 'today' 
                          ? dailyOrders.today.breakfast.users.join(', ') || 'No orders yet'
                          : dailyOrders.tomorrow.breakfast.users.join(', ') || 'No orders yet'}
                      </span>
                    </div>
                    <span className="item-right">
                      {orderDay === 'today' ? dailyOrders.today.breakfast.count : dailyOrders.tomorrow.breakfast.count}
                    </span>
                  </div>

                  <div className="compact-list-item">
                    <div className="item-left">
                      <span className="item-title">Lunch Orders</span>
                      <span className="item-subtitle" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {orderDay === 'today' 
                          ? dailyOrders.today.lunch.users.join(', ') || 'No orders yet'
                          : dailyOrders.tomorrow.lunch.users.join(', ') || 'No orders yet'}
                      </span>
                    </div>
                    <span className="item-right">
                      {orderDay === 'today' ? dailyOrders.today.lunch.count : dailyOrders.tomorrow.lunch.count}
                    </span>
                  </div>

                  <div className="compact-list-item">
                    <div className="item-left">
                      <span className="item-title">Dinner Orders</span>
                      <span className="item-subtitle" style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {orderDay === 'today' 
                          ? `Office: ${dailyOrders.today.dinner.office.length}, UK Guest: ${dailyOrders.today.dinner.ukGuest.length}, UK Guest 2: ${dailyOrders.today.dinner.ukGuest2.length}, Kadana Guest: ${dailyOrders.today.dinner.kadanaGuest.length}`
                          : `Office: ${dailyOrders.tomorrow.dinner.office.length}, UK Guest: ${dailyOrders.tomorrow.dinner.ukGuest.length}, UK Guest 2: ${dailyOrders.tomorrow.dinner.ukGuest2.length}, Kadana Guest: ${dailyOrders.tomorrow.dinner.kadanaGuest.length}`}
                      </span>
                    </div>
                    <span className="item-right">
                      {orderDay === 'today' ? dailyOrders.today.dinner.count : dailyOrders.tomorrow.dinner.count}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2.5: OVERVIEW PANEL */}
        {activeTab === 'overview' && (
          <div>
            <div className="section-title">
              <span>This Month Overview</span>
            </div>

            <div className="user-kpi-grid" style={{ marginBottom: '24px' }}>
              <div className="kpi-card">
                <span className="kpi-label">Points Eaten</span>
                <span className="kpi-value">{stats?.totalPoints || 0} pts</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Point Cost</span>
                <span className="kpi-value">
                  LKR {stats?.pointPrice?.toFixed(2)}
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', display: 'block', fontWeight: 500 }}>
                    {stats?.isEstimated ? '(Estimated)' : '(Finalized)'}
                  </span>
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Meals Total Cost</span>
                <span className="kpi-value">LKR {stats?.totalCost?.toFixed(2)}</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Est. Remaining</span>
                <span className={`kpi-value ${stats?.estimatedRemainingBalance < 0 ? 'wallet-value-negative' : ''}`}>
                  LKR {stats?.estimatedRemainingBalance?.toFixed(2)}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Breakfasts Eaten</span>
                <span className="kpi-value">{stats?.breakfastCount || 0} meals</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Lunches Eaten</span>
                <span className="kpi-value">{stats?.lunchCount || 0} meals</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Dinners Eaten</span>
                <span className="kpi-value">{stats?.dinnerCount || 0} meals</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Monthly Budget Pool</span>
                <span className="kpi-value">LKR {(stats?.allocatedAmount || 0).toLocaleString()}</span>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: REPORTS & BOOKINGS HISTORY */}
        {activeTab === 'history' && (
          <div>
            <div className="section-title">
              <span>Current Month Request Details</span>
            </div>

            <div className="compact-list" style={{ marginBottom: '24px', maxHeight: '300px', overflowY: 'auto' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid #E5E7EB', padding: '8px 12px', fontWeight: 'bold', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span style={{ flex: 1.5 }}>Date</span>
                <span style={{ flex: 1, textAlign: 'center' }}>Bf (1)</span>
                <span style={{ flex: 1, textAlign: 'center' }}>Lu (2)</span>
                <span style={{ flex: 1, textAlign: 'center' }}>Dn (1)</span>
                <span style={{ flex: 1, textAlign: 'right' }}>Pts</span>
              </div>
              {mealHistory.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No meal history found.</div>
              ) : (
                mealHistory.map((h, i) => (
                  <div key={i} style={{ display: 'flex', padding: '10px 12px', fontSize: '0.82rem', borderBottom: '1px solid #F3F4F6' }}>
                    <span style={{ flex: 1.5, fontWeight: 600 }}>{h.date}</span>
                    <span style={{ flex: 1, textAlign: 'center' }}>{h.breakfast ? '✅' : '—'}</span>
                    <span style={{ flex: 1, textAlign: 'center' }}>{h.lunch ? '✅' : '—'}</span>
                    <span style={{ flex: 1, textAlign: 'center' }}>{h.dinner ? '✅' : '—'}</span>
                    <span style={{ flex: 1, textAlign: 'right', fontWeight: 'bold', color: 'var(--primary)' }}>{h.points}</span>
                  </div>
                ))
              )}
            </div>

            <div className="section-title">
              <span>Deposit & Wallet Ledger</span>
            </div>
            
            <div className="compact-list" style={{ maxHeight: '300px', overflowY: 'auto' }}>
              <div style={{ display: 'flex', borderBottom: '1px solid #E5E7EB', padding: '8px 12px', fontWeight: 'bold', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span style={{ flex: 1 }}>Date</span>
                <span style={{ flex: 1 }}>Month</span>
                <span style={{ flex: 1, textAlign: 'center' }}>Status</span>
                <span style={{ flex: 1, textAlign: 'right' }}>Amount</span>
              </div>
              {paymentHistory.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>No deposit records.</div>
              ) : (
                paymentHistory.map((p, i) => (
                  <div key={i} style={{ display: 'flex', padding: '10px 12px', fontSize: '0.82rem', borderBottom: '1px solid #F3F4F6', alignItems: 'center' }}>
                    <span style={{ flex: 1 }}>{new Date(p.date).toLocaleDateString()}</span>
                    <span style={{ flex: 1, color: 'var(--text-muted)' }}>{p.month}</span>
                    <span style={{ flex: 1, textAlign: 'center' }}>
                      <span style={{
                        padding: '1px 6px',
                        borderRadius: '4px',
                        fontSize: '0.65rem',
                        fontWeight: 700,
                        backgroundColor: p.status === 'paid' ? '#D1FAE5' : '#FEF3C7',
                        color: p.status === 'paid' ? '#065F46' : '#D97706',
                        textTransform: 'uppercase'
                      }}>
                        {p.status}
                      </span>
                    </span>
                    <span style={{ flex: 1, textAlign: 'right', fontWeight: 'bold', color: '#059669' }}>
                      +LKR {p.amount.toFixed(2)}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 3: NOTIFICATIONS PANEL */}
        {activeTab === 'notifications' && (
          <div>
            <div className="section-title">
              <span>System Notifications</span>
              {unreadNotificationsCount > 0 && (
                <span className="section-subtitle-link" onClick={handleMarkAllNotificationsRead}>
                  <CheckCheck size={14} style={{ display: 'inline', marginRight: '4px', verticalAlign: 'middle' }} />
                  Mark all as read
                </span>
              )}
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {notifications.length === 0 ? (
                <div style={{ background: 'white', borderRadius: '16px', padding: '40px 20px', textAlign: 'center', color: 'var(--text-muted)', boxShadow: 'var(--shadow)', fontSize: '0.9rem' }}>
                  No notifications yet.
                </div>
              ) : (
                notifications.map((n, i) => (
                  <div 
                    key={i} 
                    style={{ 
                      background: n.read ? 'white' : 'rgba(6, 78, 59, 0.05)', 
                      borderRadius: '16px', 
                      padding: '14px 16px', 
                      boxShadow: 'var(--shadow)', 
                      borderLeft: n.read ? '1.5px solid transparent' : '4px solid var(--accent)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '4px',
                      position: 'relative'
                    }}
                  >
                    <span style={{ fontWeight: 'bold', color: 'var(--primary)', fontSize: '0.92rem' }}>{n.title}</span>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text)' }}>{n.message}</span>
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'right', marginTop: '4px' }}>
                      {new Date(n.createdAt).toLocaleString()}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* TAB 4: PROFILE & SETTINGS */}
        {activeTab === 'settings' && (
          <div>
            <div className="section-title">
              <span>Account Credentials</span>
            </div>

            <div className="kpi-card" style={{ gap: '12px', padding: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '48px', height: '48px', borderRadius: '50%', backgroundColor: 'var(--primary)', color: 'white', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '1.2rem', fontWeight: 800 }}>
                  {user.name.charAt(0)}
                </div>
                <div>
                  <h3 style={{ fontSize: '1rem', fontWeight: 'bold' }}>{user.name}</h3>
                  <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{user.email}</p>
                </div>
              </div>
              
              <div style={{ borderTop: '1px solid #F3F4F6', paddingTop: '12px', display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '0.85rem' }}>
                <div><strong>Role Access:</strong> <span style={{ textTransform: 'capitalize' }}>{user.role}</span></div>
                <div><strong>Status:</strong> <span style={{ color: user.status === 'active' ? '#10B981' : '#EF4444', fontWeight: 'bold' }}>{user.status}</span></div>
                <div><strong>Base Delivery:</strong> {user.location === 'none' ? 'Head Office' : user.location}</div>
              </div>
            </div>

            <div className="section-title">
              <span>Change Password</span>
            </div>

            <div className="kpi-card" style={{ padding: '20px' }}>
              {pwError && (
                <div className="alert-banner alert-error" style={{ fontSize: '0.82rem' }}>
                  <ShieldAlert size={16} />
                  <span>{pwError}</span>
                </div>
              )}
              {pwSuccess && (
                <div className="alert-banner alert-success" style={{ fontSize: '0.82rem' }}>
                  <Check size={16} />
                  <span>{pwSuccess}</span>
                </div>
              )}

              <form onSubmit={handleChangePassword}>
                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label className="form-label">Current Password</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="••••••••"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={pwLoading}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '18px' }}>
                  <label className="form-label">New Password</label>
                  <input
                    type="password"
                    className="form-input"
                    placeholder="•••••••• (min 6 chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    disabled={pwLoading}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={pwLoading} style={{ padding: '10px' }}>
                  <Key size={16} />
                  {pwLoading ? 'Updating Password...' : 'Update Password'}
                </button>
              </form>
            </div>
          </div>
        )}
        </div>

      </main>

      {/* Reusable Bottom Navigation Tabs */}
      <nav className="bottom-nav">
        <button 
          className={`nav-item ${activeTab === 'order' ? 'active' : ''}`}
          onClick={() => setActiveTab('order')}
        >
          <Utensils size={20} />
          <span>Request</span>
        </button>

        <button 
          className={`nav-item ${activeTab === 'history' ? 'active' : ''}`}
          onClick={() => setActiveTab('history')}
        >
          <History size={20} />
          <span>Request Details</span>
        </button>

        <button 
          className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => setActiveTab('overview')}
        >
          <BarChart3 size={20} />
          <span>Overview</span>
        </button>

        <button 
          className={`nav-item ${activeTab === 'notifications' ? 'active' : ''}`}
          onClick={() => setActiveTab('notifications')}
        >
          <Bell size={20} />
          <span>Alerts</span>
        </button>

        <button 
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
          onClick={() => setActiveTab('settings')}
        >
          <UserIcon size={20} />
          <span>Profile</span>
        </button>
      </nav>

      {/* Success Modal Popup with Cut-off notice */}
      {showSuccessModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ textAlign: 'center', maxWidth: '380px', background: 'rgba(255,255,255,0.92)', backdropFilter: 'blur(25px)', border: '1px solid rgba(255,255,255,0.4)', borderRadius: '32px', boxShadow: '0 20px 40px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '16px' }}>
              <div style={{
                width: '60px',
                height: '60px',
                borderRadius: '50%',
                backgroundColor: 'rgba(5, 150, 105, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#059669'
              }}>
                <Check size={32} strokeWidth={3} />
              </div>
            </div>
             <h3 style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--primary)', marginBottom: '8px' }}>
              Request Updated!
             </h3>
            <p style={{ fontSize: '0.85rem', color: 'var(--text-muted-dark)', lineHeight: '1.5', marginBottom: '20px' }}>
              Your meal requests for <strong style={{ color: 'var(--primary)' }}>{orderDay === 'today' ? 'Today' : 'Tomorrow'}</strong> have been saved successfully in the ledger.
            </p>
            
            {/* Notice block */}
            <div style={{
              background: 'rgba(245, 158, 11, 0.08)',
              border: '1.5px solid rgba(245, 158, 11, 0.2)',
              borderRadius: '16px',
              padding: '12px 14px',
              fontSize: '0.78rem',
              color: '#92400E',
              textAlign: 'left',
              lineHeight: '1.4',
              marginBottom: '20px',
              display: 'flex',
              gap: '8px',
              alignItems: 'flex-start',
              boxShadow: 'inset 0 1px 0 rgba(255, 255, 255, 0.4)'
            }}>
              <AlertCircle size={16} style={{ color: '#D97706', flexShrink: 0, marginTop: '2px' }} />
              <span>
                <strong>Notice:</strong> You can modify or cancel your requests at any time before the cutoff time of each meal.
              </span>
            </div>

            <button 
              className="btn btn-primary" 
              onClick={() => setShowSuccessModal(false)}
              style={{ width: '100%', padding: '12px', borderRadius: '16px', fontWeight: 800 }}
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
