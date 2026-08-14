'use client';

import React, { useState, useEffect } from 'react';
import { 
  Users, DollarSign, Settings as SettingsIcon, FileText, BarChart2, Plus, 
  Search, Edit2, Trash2, Calendar, AlertTriangle, ArrowRight, Save, Clock, 
  MapPin, Check, UserPlus, RefreshCw, X, Download, ShieldAlert, LogOut, Loader2 
} from 'lucide-react';
import Preloader from './Preloader';
import Logo from './Logo';

interface AdminDashboardProps {
  user: any;
  onLogout: () => void;
}

export default function AdminDashboard({ user, onLogout }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<'stats' | 'users' | 'payments' | 'reports' | 'settings'>('stats');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Core Data
  const [statsData, setStatsData] = useState<any>(null);
  const [usersList, setUsersList] = useState<any[]>([]);
  const [paymentsList, setPaymentsList] = useState<any[]>([]);
  const [historyList, setHistoryList] = useState<any[]>([]);
  
  // Cutoff settings
  const [cutoffs, setCutoffs] = useState({ cutoff_breakfast: '07:30', cutoff_lunch: '10:00', cutoff_dinner: '18:00' });
  const [savingSettings, setSavingSettings] = useState(false);

  // Search filters
  const [userSearch, setUserSearch] = useState('');
  const [paymentSearch, setPaymentSearch] = useState('');
  
  // Expanded user ID in user directory list
  const [expandedUserId, setExpandedUserId] = useState<string | null>(null);

  // Budget allocation (allocation tab / stats tab quick)
  const [targetMonth, setTargetMonth] = useState(new Date().toLocaleDateString('en-CA').substring(0, 7));
  const [budgetAllocation, setBudgetAllocation] = useState<number>(0);
  const [finalizedMonth, setFinalizedMonth] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  // Modals state
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [showAddPaymentModal, setShowAddPaymentModal] = useState(false);
  const [showEditPaymentModal, setShowEditPaymentModal] = useState(false);
  const [showOverrideMealModal, setShowOverrideMealModal] = useState(false);

  // Form states
  const [userForm, setUserForm] = useState({
    userId: '',
    name: '',
    email: '',
    password: '',
    role: 'user',
    status: 'active',
    location: 'none',
    balance: 0
  });

  const [paymentForm, setPaymentForm] = useState({
    paymentId: '',
    userId: '',
    amount: '',
    month: new Date().toLocaleDateString('en-CA').substring(0, 7),
    status: 'paid',
    notes: ''
  });

  const [overrideMealForm, setOverrideMealForm] = useState({
    userId: '',
    userName: '',
    date: new Date().toLocaleDateString('en-CA'),
    breakfast: false,
    lunch: false,
    dinner: false
  });

  // Report state
  const [reportMonth, setReportMonth] = useState(new Date().toLocaleDateString('en-CA').substring(0, 7));
  const [reportData, setReportData] = useState<any>(null);
  const [reportLoading, setReportLoading] = useState(false);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      setError('');

      // Fetch stats
      const resStats = await fetch('/api/admin/stats');
      const dataStats = await resStats.json();
      if (!resStats.ok) throw new Error(dataStats.error || 'Failed to load statistics');
      setStatsData(dataStats);

      // Fetch users
      const resUsers = await fetch(`/api/admin/users?search=${encodeURIComponent(userSearch)}`);
      const dataUsers = await resUsers.json();
      if (resUsers.ok) setUsersList(dataUsers.users || []);

      // Fetch payments
      const resPayments = await fetch('/api/admin/payments');
      const dataPayments = await resPayments.json();
      if (resPayments.ok) setPaymentsList(dataPayments.payments || []);

      // Fetch settings
      const resSettings = await fetch('/api/admin/settings');
      const dataSettings = await resSettings.json();
      if (resSettings.ok) setCutoffs(dataSettings.settings);

      // Fetch allocation
      const resAlloc = await fetch(`/api/admin/allocation?month=${targetMonth}`);
      const dataAlloc = await resAlloc.json();
      if (resAlloc.ok) {
        setBudgetAllocation(dataAlloc.allocatedAmount || 0);
        setFinalizedMonth(dataAlloc.finalized || false);
      }

      // Fetch audit logs
      const resHistory = await fetch('/api/admin/history');
      const dataHistory = await resHistory.json();
      if (resHistory.ok) setHistoryList(dataHistory.history || []);

      setLoading(false);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'Error fetching dashboard stats');
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, [userSearch]);

  // Fetch report details
  const fetchReport = async () => {
    setReportLoading(true);
    try {
      const res = await fetch(`/api/admin/reports?month=${reportMonth}`);
      const data = await res.json();
      if (res.ok) {
        setReportData(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'reports') {
      fetchReport();
    }
  }, [activeTab, reportMonth]);

  // Handle allocation save
  const handleSaveAllocation = async () => {
    try {
      setError('');
      setSuccess('');
      const res = await fetch('/api/admin/allocation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: targetMonth, amount: budgetAllocation }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save budget allocation.');
      
      setSuccess(`Budget of LKR ${budgetAllocation} allocated for ${targetMonth}.`);
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'Failed to save allocation');
    }
  };

  // Trigger Monthly Finalization
  const handleFinalizeMonth = async () => {
    if (!window.confirm(`Are you absolutely sure you want to finalize billing for ${targetMonth}? This will deduct meal costs from all users and lock the ledger.`)) {
      return;
    }

    setFinalizing(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/admin/finalize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ month: targetMonth }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to finalize month.');

      setSuccess(`Billing for ${targetMonth} finalized! In-app notifications and email summaries sent to users.`);
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'Finalization failed.');
    } finally {
      setFinalizing(false);
    }
  };

  // User Actions (Create / Update / Delete)
  const handleUserFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const isEdit = !!userForm.userId;
    const url = '/api/admin/users';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userForm),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to submit user form.');

      setSuccess(`User ${userForm.name} ${isEdit ? 'updated' : 'registered'} successfully.`);
      setShowAddUserModal(false);
      setShowEditUserModal(false);
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'User action failed.');
    }
  };

  const handleDeleteUser = async (userId: string, userName: string) => {
    if (!window.confirm(`Are you sure you want to delete user "${userName}"? All database entries for this user will remain but their account will be removed.`)) {
      return;
    }
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`/api/admin/users?id=${userId}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete user.');

      setSuccess(`User ${userName} deleted.`);
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'Delete failed.');
    }
  };

  // Admin Override Past Selections
  const handleOverrideMealSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/admin/users', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: overrideMealForm.userId,
          overrideMeal: true,
          date: overrideMealForm.date,
          breakfast: overrideMealForm.breakfast,
          lunch: overrideMealForm.lunch,
          dinner: overrideMealForm.dinner
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to override bookings.');

      setSuccess(`Booking overridden successfully for ${overrideMealForm.userName} on ${overrideMealForm.date}.`);
      setShowOverrideMealModal(false);
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'Meal override failed.');
    }
  };

  // Payment Actions (Create / Update)
  const handlePaymentFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const isEdit = !!paymentForm.paymentId;
    const url = '/api/admin/payments';
    const method = isEdit ? 'PUT' : 'POST';

    try {
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId: paymentForm.paymentId || undefined,
          userId: paymentForm.userId,
          amount: parseFloat(paymentForm.amount),
          month: paymentForm.month,
          status: paymentForm.status,
          notes: paymentForm.notes
        }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || 'Failed to submit payment.');

      setSuccess(`Payment ${isEdit ? 'updated' : 'recorded'} successfully.`);
      setShowAddPaymentModal(false);
      setShowEditPaymentModal(false);
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'Payment processing failed.');
    }
  };

  // Settings Save (Cutoffs)
  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/admin/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cutoff_breakfast: cutoffs.cutoff_breakfast,
          cutoff_lunch: cutoffs.cutoff_lunch,
          cutoff_dinner: cutoffs.cutoff_dinner,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update settings.');

      setSuccess('Cut-off times updated successfully!');
      fetchDashboardStats();
    } catch (err: any) {
      setError(err.message || 'Failed to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const openOverrideMealModal = (user: any) => {
    setOverrideMealForm({
      userId: user._id,
      userName: user.name,
      date: new Date().toLocaleDateString('en-CA'),
      breakfast: false,
      lunch: false,
      dinner: false
    });
    setShowOverrideMealModal(true);
  };

  const openEditUserModal = (user: any) => {
    setUserForm({
      userId: user._id,
      name: user.name,
      email: user.email,
      password: '', // blank password unless modifying
      role: user.role,
      status: user.status,
      location: user.location,
      balance: user.balance
    });
    setShowEditUserModal(true);
  };

  const openEditPaymentModal = (pay: any) => {
    setPaymentForm({
      paymentId: pay._id,
      userId: pay.userId?._id || '',
      amount: String(pay.amount),
      month: pay.month,
      status: pay.status,
      notes: pay.notes || ''
    });
    setShowEditPaymentModal(true);
  };

  const openAddPaymentModal = () => {
    setPaymentForm({
      paymentId: '',
      userId: usersList.filter(u => u.role === 'user')[0]?._id || '',
      amount: '',
      month: new Date().toLocaleDateString('en-CA').substring(0, 7),
      status: 'paid',
      notes: ''
    });
    setShowAddPaymentModal(true);
  };

  const openAddUserModal = () => {
    setUserForm({
      userId: '',
      name: '',
      email: '',
      password: '',
      role: 'user',
      status: 'active',
      location: 'none',
      balance: 0
    });
    setShowAddUserModal(true);
  };

  // CSV Trigger Download
  const handleDownloadCSV = () => {
    window.open(`/api/admin/reports?month=${reportMonth}&format=csv`, '_blank');
  };

  // PDF Trigger Download - Directly generates PDF and downloads
  const handleDownloadPDF = async () => {
    setError('');
    try {
      const res = await fetch(`/api/admin/reports?month=${reportMonth}&format=json`);
      if (!res.ok) throw new Error('Failed to fetch report data');
      const data = await res.json();
      
      const html2pdf = (window as any).html2pdf;
      if (!html2pdf) {
        const script = document.createElement('script');
        script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
        script.onload = () => {
          generateAndSavePDF(data);
        };
        script.onerror = () => {
          setError('Failed to load PDF generation library. Please check your network connection.');
        };
        document.head.appendChild(script);
      } else {
        generateAndSavePDF(data);
      }
    } catch (err: any) {
      setError(err.message || 'An error occurred while generating PDF');
    }
  };

  const generateAndSavePDF = (data: any) => {
    const { month, allocatedAmount, pointPrice, rows, totals } = data;
    const totalPointsAllUsers = rows.reduce((acc: number, r: any) => acc + r.points, 0);

    const container = document.createElement('div');
    container.style.padding = '30px';
    container.style.fontFamily = '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif';
    container.style.color = '#111827';
    container.style.backgroundColor = '#ffffff';

    container.innerHTML = `
      <div style="margin-bottom: 25px; border-bottom: 2px solid #E5E7EB; padding-bottom: 20px; display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <h1 style="font-size: 1.5rem; font-weight: 900; color: #111827; margin: 0 0 4px 0; letter-spacing: -0.5px;">Meal Requesting and Management System</h1>
          <p style="font-size: 0.85rem; color: #4B5563; margin: 0; font-weight: 600;">Monthly Financial & Booking Ledger Report</p>
        </div>
        <div style="text-align: right;">
          <span style="font-size: 1rem; color: #E76F51; font-weight: 900; background: #FFF3F0; padding: 6px 14px; border-radius: 20px; border: 1px solid #FFD3C4;">Month: ${month}</span>
        </div>
      </div>

      <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-bottom: 25px; background: #F9FAFB; padding: 16px; border-radius: 12px; border: 1px solid #E5E7EB;">
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 0.68rem; color: #6B7280; text-transform: uppercase; font-weight: 800; letter-spacing: 0.8px; margin-bottom: 4px;">Allocated Budget</span>
          <span style="font-size: 1.1rem; font-weight: 900; color: #111827;">LKR ${allocatedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
        </div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 0.68rem; color: #6B7280; text-transform: uppercase; font-weight: 800; letter-spacing: 0.8px; margin-bottom: 4px;">Total Meal Points</span>
          <span style="font-size: 1.1rem; font-weight: 900; color: #111827;">${totalPointsAllUsers} pts</span>
        </div>
        <div style="display: flex; flex-direction: column;">
          <span style="font-size: 0.68rem; color: #6B7280; text-transform: uppercase; font-weight: 800; letter-spacing: 0.8px; margin-bottom: 4px;">Points Unit Price</span>
          <span style="font-size: 1.1rem; font-weight: 900; color: #111827;">LKR ${pointPrice.toFixed(4)}</span>
        </div>
      </div>

      <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
        <thead>
          <tr>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: left; border: 1px solid #111827;">Staff Member</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: right; border: 1px solid #111827;">Payment</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: right; border: 1px solid #111827;">After Bal</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: center; border: 1px solid #111827;">B-Count</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: center; border: 1px solid #111827;">L-Count</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: center; border: 1px solid #111827;">D-Count</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: center; border: 1px solid #111827;">Points</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: right; border: 1px solid #111827;">Cost</th>
            <th style="background-color: #111827; color: #ffffff; font-weight: 800; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.6px; padding: 10px 8px; text-align: right; border: 1px solid #111827;">Now Bal</th>
          </tr>
        </thead>
        <tbody>
          ${rows.map((r: any, idx: number) => `
            <tr style="background-color: ${idx % 2 === 1 ? '#F9FAFB' : '#ffffff'};">
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; font-weight: 700; color: #111827;">${r.name}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: right;">LKR ${r.payment.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: right;">LKR ${r.afterBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: center;">${r.breakfastCount}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: center;">${r.lunchCount}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: center;">${r.dinnerCount}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: center; font-weight: 700; color: #4B5563;">${r.points}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: right; font-weight: 700; color: #E76F51;">LKR ${r.cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
              <td style="padding: 8px; font-size: 0.78rem; border: 1px solid #E5E7EB; text-align: right; font-weight: 700; color: ${r.nowBalance < 0 ? '#DC2626' : '#059669'};">LKR ${r.nowBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            </tr>
          `).join('')}
          <tr style="font-weight: 900; background-color: #F3F4F6; border-top: 2px solid #111827; color: #111827;">
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB;">TOTALS</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: right;">LKR ${totals.payment.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: right;">LKR ${totals.afterBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: center;">${totals.breakfastCount}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: center;">${totals.lunchCount}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: center;">${totals.dinnerCount}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: center;">${totals.points}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: right; color: #E76F51;">LKR ${totals.cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
            <td style="padding: 10px 8px; font-size: 0.8rem; border: 1px solid #E5E7EB; text-align: right; color: ${totals.nowBalance < 0 ? '#DC2626' : '#059669'};">LKR ${totals.nowBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          </tr>
        </tbody>
      </table>
    `;

    const opt = {
      margin:       10,
      filename:     `ledger_report_${month}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2, useCORS: true, logging: false },
      jsPDF:        { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    container.style.position = 'fixed';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = '1120px'; // Fits A4 landscape aspect ratio perfectly

    document.body.appendChild(container);

    (window as any).html2pdf().from(container).set(opt).save().then(() => {
      document.body.removeChild(container);
    }).catch((err: any) => {
      console.error('PDF Generation Error:', err);
      try {
        document.body.removeChild(container);
      } catch (e) {}
    });
  };

  if (loading && !statsData) {
    return <Preloader text="Loading administrative suite..." />;
  }

  // Filter payments list
  const filteredPayments = paymentsList.filter((p) => {
    const term = paymentSearch.toLowerCase();
    const userName = p.userId?.name?.toLowerCase() || '';
    const userEmail = p.userId?.email?.toLowerCase() || '';
    const month = p.month?.toLowerCase() || '';
    return userName.includes(term) || userEmail.includes(term) || month.includes(term);
  });

  return (
    <div className="dashboard-wrapper">
      {/* Header */}
      <header className="dashboard-header">
        <div className="header-brand">
          <Logo className="header-logo-svg" />
          <div className="header-title-wrapper">
            <span className="header-title" style={{ fontSize: '1.05rem' }}>Meal Request &amp; Management</span>
            <span className="header-subtitle">Admin Control Panel</span>
          </div>
        </div>
        
        <div className="header-actions">
          <button className="icon-btn" onClick={fetchDashboardStats} title="Refresh Stats">
            <RefreshCw size={18} />
          </button>
          <button className="icon-btn" onClick={onLogout} title="Logout">
            <LogOut size={18} />
          </button>
        </div>
      </header>

      {/* Navigation tabs moved to bottom-nav */}

      {/* Main Body */}
      <main className="dashboard-content">
        
        {/* Global alerts */}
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

        {/* ==================== TAB 1: STATS TAB ==================== */}
        {activeTab === 'stats' && statsData && (
          <div>
            {/* KPI Metric Grid */}
            <div className="admin-kpi-grid">
              <div className="kpi-card">
                <span className="kpi-label">Registered Staff</span>
                <span className="kpi-value">{statsData.stats.registeredUsersCount} users</span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Collections MTD</span>
                <span className="kpi-value" style={{ color: '#059669' }}>
                  LKR {statsData.stats.mtdCollection.toLocaleString()}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Overdue Users (Negative Bal)</span>
                <span className="kpi-value" style={{ color: statsData.stats.dueBalanceCount > 0 ? '#EF4444' : 'var(--text)' }}>
                  {statsData.stats.dueBalanceCount} users
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Pending Reviews (Deposits)</span>
                <span className="kpi-value" style={{ color: statsData.stats.pendingPaymentCount > 0 ? '#D97706' : 'var(--text)' }}>
                  {statsData.stats.pendingPaymentCount} deposits
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Allocated Budget</span>
                <span className="kpi-value">
                  LKR {statsData.stats.allocatedBudget.toLocaleString()}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Points Unit Price</span>
                <span className="kpi-value" style={{ color: 'var(--accent)' }}>
                  LKR {statsData.stats.pointPrice.toFixed(2)}
                </span>
              </div>
              <div className="kpi-card">
                <span className="kpi-label">Total Meal Bookings</span>
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center' }}>
                  <span className="kpi-value" style={{ margin: 0 }}>
                    {statsData.stats.breakfastCount + statsData.stats.lunchCount + statsData.stats.dinnerCount} meals
                  </span>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-muted-dark)', marginTop: '2px', fontWeight: 500 }}>
                    B: {statsData.stats.breakfastCount} | L: {statsData.stats.lunchCount} | D: {statsData.stats.dinnerCount}
                  </span>
                </div>
              </div>

              {/* Budget Allocation Panel */}
              <div className="kpi-card admin-kpi-card-full" style={{ gap: '10px' }}>
                <span className="kpi-label">Budget Allocation & Ledger finalizer</span>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="month"
                    className="form-input"
                    style={{ flex: 1, padding: '8px 12px', fontSize: '0.85rem' }}
                    value={targetMonth}
                    onChange={async (e) => {
                      setTargetMonth(e.target.value);
                      setError('');
                      setSuccess('');
                      // Fetch allocation for that target month
                      try {
                        const res = await fetch(`/api/admin/allocation?month=${e.target.value}`);
                        const data = await res.json();
                        if (res.ok) {
                          setBudgelAllocation(data.allocatedAmount || 0);
                          setFinalizedMonth(data.finalized || false);
                        }
                      } catch (err) {}
                    }}
                  />
                  <input
                    type="number"
                    className="form-input"
                    placeholder="Budget LKR"
                    style={{ flex: 1, padding: '8px 12px', fontSize: '0.85rem' }}
                    value={budgetAllocation}
                    onChange={(e) => setBudgetAllocation(parseFloat(e.target.value) || 0)}
                    disabled={finalizedMonth}
                  />
                  {!finalizedMonth && (
                    <button className="btn btn-primary" onClick={handleSaveAllocation} style={{ padding: '10px' }}>
                      <Save size={16} />
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem', borderTop: '1px solid #F3F4F6', paddingTop: '8px' }}>
                  <span>
                    Status: {finalizedMonth ? (
                      <span style={{ color: 'var(--primary)', fontWeight: 'bold' }}>🔒 Locked & Finalized</span>
                    ) : (
                      <span style={{ color: '#D97706', fontWeight: 'bold' }}>🔓 Open Draft</span>
                    )}
                  </span>
                  {!finalizedMonth && budgetAllocation > 0 && (
                    <button 
                      className="btn btn-accent" 
                      onClick={handleFinalizeMonth}
                      disabled={finalizing}
                      style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                    >
                      {finalizing ? 'Processing...' : 'Finalize Ledger'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Warning Alert Cards */}
            {statsData.stats.pendingPaymentCount > 0 && (
              <div className="warning-card">
                <AlertTriangle size={20} />
                <div>
                  <strong>Pending Collections:</strong> There are {statsData.stats.pendingPaymentCount} unpaid deposits in the ledger. Review payments to approve balances.
                </div>
              </div>
            )}
            
            {statsData.stats.dueBalanceCount > 0 && (
              <div className="warning-card warning-card-danger">
                <ShieldAlert size={20} />
                <div>
                  <strong>Negative Balance Accounts:</strong> There are {statsData.stats.dueBalanceCount} users with negative wallet balances. Please request top-ups.
                </div>
              </div>
            )}

            {/* Custom SVG Donut Chart */}
            <div className="chart-container">
              <span className="chart-title">Meal Types Distribution (Current Month)</span>
              {(() => {
                const b = statsData.stats.breakfastCount || 0;
                const l = statsData.stats.lunchCount || 0;
                const d = statsData.stats.dinnerCount || 0;
                const total = b + l + d;
                
                if (total === 0) {
                  return (
                    <div style={{ padding: '30px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                      No meal requests recorded for this month.
                    </div>
                  );
                }
                
                const pctB = (b / total) * 100;
                const pctL = (l / total) * 100;
                const pctD = (d / total) * 100;
                
                const circ = 2 * Math.PI * 40; // 251.32
                const bStroke = (b / total) * circ;
                const lStroke = (l / total) * circ;
                const dStroke = (d / total) * circ;
                
                const bOffset = 0;
                const lOffset = -bStroke;
                const dOffset = -(bStroke + lStroke);
                
                return (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '24px', flexWrap: 'wrap', padding: '10px 0' }}>
                    {/* SVG Donut */}
                    <div style={{ position: 'relative', width: '120px', height: '120px' }}>
                      <svg width="100%" height="100%" viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
                        <circle cx="50" cy="50" r="40" fill="transparent" stroke="#E5E7EB" strokeWidth="12" />
                        {/* Breakfast */}
                        {b > 0 && (
                          <circle 
                            cx="50" 
                            cy="50" 
                            r="40" 
                            fill="transparent" 
                            stroke="var(--accent)" 
                            strokeWidth="12" 
                            strokeDasharray={`${bStroke} ${circ}`} 
                            strokeDashoffset={bOffset}
                            strokeLinecap="round"
                          />
                        )}
                        {/* Lunch */}
                        {l > 0 && (
                          <circle 
                            cx="50" 
                            cy="50" 
                            r="40" 
                            fill="transparent" 
                            stroke="var(--primary)" 
                            strokeWidth="12" 
                            strokeDasharray={`${lStroke} ${circ}`} 
                            strokeDashoffset={lOffset}
                            strokeLinecap="round"
                          />
                        )}
                        {/* Dinner */}
                        {d > 0 && (
                          <circle 
                            cx="50" 
                            cy="50" 
                            r="40" 
                            fill="transparent" 
                            stroke="var(--accent-light)" 
                            strokeWidth="12" 
                            strokeDasharray={`${dStroke} ${circ}`} 
                            strokeDashoffset={dOffset}
                            strokeLinecap="round"
                          />
                        )}
                      </svg>
                      {/* Center total count text */}
                      <div style={{
                        position: 'absolute',
                        top: '50%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center'
                      }}>
                        <span style={{ fontSize: '1.25rem', fontWeight: 900, color: 'var(--primary)' }}>{total}</span>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted-dark)', fontWeight: 700, textTransform: 'uppercase' }}>Meals</span>
                      </div>
                    </div>
                    
                    {/* Legend */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '150px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                        <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '4px', backgroundColor: 'var(--accent)' }}></span>
                        <span style={{ fontWeight: 600, flex: 1 }}>Breakfast:</span>
                        <span style={{ fontWeight: 800 }}>{b} ({pctB.toFixed(0)}%)</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                        <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '4px', backgroundColor: 'var(--primary)' }}></span>
                        <span style={{ fontWeight: 600, flex: 1 }}>Lunch:</span>
                        <span style={{ fontWeight: 800 }}>{l} ({pctL.toFixed(0)}%)</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.85rem' }}>
                        <span style={{ display: 'inline-block', width: '12px', height: '12px', borderRadius: '4px', backgroundColor: 'var(--accent-light)' }}></span>
                        <span style={{ fontWeight: 600, flex: 1 }}>Dinner:</span>
                        <span style={{ fontWeight: 800 }}>{d} ({pctD.toFixed(0)}%)</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>

          </div>
        )}

        {/* ==================== TAB 2: USERS DIRECTORY ==================== */}
        {activeTab === 'users' && (
          <div>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
              <div className="search-container" style={{ flex: 1, marginBottom: 0 }}>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search user email or name..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <div className="search-icon-wrapper">
                  <Search size={16} />
                </div>
              </div>
              <button className="btn btn-primary" onClick={openAddUserModal} style={{ borderRadius: '12px' }}>
                <UserPlus size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
              {usersList.length === 0 ? (
                <div style={{ background: 'white', padding: '30px', borderRadius: '16px', textAlign: 'center', color: 'var(--text-muted)' }}>No staff registered.</div>
              ) : (
                usersList.map((usr) => (
                  <div 
                    key={usr._id} 
                    className="user-list-item"
                    onClick={() => setExpandedUserId(expandedUserId === usr._id ? null : usr._id)}
                  >
                    <div className="user-row-header">
                      <div className="user-info-left">
                        <div className="user-name-role">
                          <span>{usr.name}</span>
                          <span className={`user-badge user-badge-${usr.role}`}>{usr.role}</span>
                          {usr.status === 'inactive' && (
                            <span className="user-badge" style={{ backgroundColor: '#E5E7EB', color: '#374151' }}>inactive</span>
                          )}
                        </div>
                        <div className="user-email-loc">
                          {usr.email} • {usr.location === 'none' ? 'Office' : usr.location}
                        </div>
                      </div>
                      
                      <div className="user-bal-action">
                        <span className={`user-bal-val ${usr.balance < 0 ? 'wallet-value-negative' : ''}`}>
                          LKR {usr.balance.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    {/* Expandable options drawer */}
                    {expandedUserId === usr._id && (
                      <div className="user-expanded-actions" onClick={(e) => e.stopPropagation()}>
                        <button className="btn btn-outline" onClick={() => openEditUserModal(usr)} style={{ padding: '6px 10px', fontSize: '0.75rem' }}>
                          <Edit2 size={12} /> Edit Profile
                        </button>
                        {usr.role === 'user' && (
                          <button className="btn btn-accent" onClick={() => openOverrideMealModal(usr)} style={{ padding: '6px 10px', fontSize: '0.75rem' }}>
                            <Calendar size={12} /> Override Bookings
                          </button>
                        )}
                        <button className="btn btn-danger" onClick={() => handleDeleteUser(usr._id, usr.name)} style={{ padding: '6px 10px', fontSize: '0.75rem', marginLeft: 'auto' }}>
                          <Trash2 size={12} /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 3: PAYMENTS LEDGER ==================== */}
        {activeTab === 'payments' && (
          <div>
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
              <div className="search-container" style={{ flex: 1, marginBottom: 0 }}>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Filter by user or month..."
                  value={paymentSearch}
                  onChange={(e) => setPaymentSearch(e.target.value)}
                />
                <div className="search-icon-wrapper">
                  <Search size={16} />
                </div>
              </div>
              <button className="btn btn-primary" onClick={openAddPaymentModal} style={{ borderRadius: '12px' }}>
                <Plus size={18} />
              </button>
            </div>

            <div className="payment-list-container">
              <div className="payment-list-header">
                <span className="payment-header-staff">Staff Name</span>
                <span className="payment-header-month">Month</span>
                <span className="payment-header-amount">Amount</span>
                <span className="payment-header-actions"></span>
              </div>
              {filteredPayments.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>No deposits recorded.</div>
              ) : (
                filteredPayments.map((pay) => (
                  <div key={pay._id} className="payment-row">
                    <div className="payment-staff-cell">
                      <span className="payment-staff-name">{pay.userId?.name || 'Deleted User'}</span>
                      <span className="payment-staff-recorder">Rec by: {pay.recordedBy?.name || 'Admin'}</span>
                    </div>
                    <span className="payment-month-cell">{pay.month}</span>
                    <span className={`payment-amount-cell payment-status-${pay.status}`}>
                      LKR {pay.amount.toFixed(2)}
                    </span>
                    <button 
                      className="icon-btn payment-action-btn" 
                      onClick={() => openEditPaymentModal(pay)} 
                    >
                      <Edit2 size={12} />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* ==================== TAB 4: REPORTS GENERATOR ==================== */}
        {activeTab === 'reports' && (
          <div>
            <div className="kpi-card" style={{ gap: '10px', padding: '16px', marginBottom: '16px' }}>
              <span className="kpi-label">Generate Ledger Reports & Downloads</span>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  type="month"
                  className="form-input"
                  style={{ flex: 1, minWidth: '120px', padding: '8px 12px', fontSize: '0.85rem' }}
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                />
                <button className="btn btn-primary" onClick={handleDownloadPDF} style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                  <FileText size={16} />
                  Download PDF
                </button>
                <button className="btn btn-accent" onClick={handleDownloadCSV} style={{ padding: '10px 14px', whiteSpace: 'nowrap' }}>
                  <Download size={16} />
                  Export CSV
                </button>
              </div>
            </div>

            {reportLoading ? (
              <div style={{ padding: '40px 0', textAlign: 'center' }}>
                <Loader2 className="animate-spin text-primary" style={{ margin: '0 auto' }} />
                <span style={{ display: 'block', fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '8px' }}>Generating report table...</span>
              </div>
            ) : reportData ? (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px', padding: '0 4px' }}>
                  <span>Price / Point: LKR {reportData.pointPrice.toFixed(2)}</span>
                  <span>Ledger Status: {reportData.finalized ? '🔒 Finalized' : '🔓 Unlocked (Draft)'}</span>
                </div>
                
                <div className="report-container">
                  <div className="report-header-row">
                    <span className="report-field-name">Staff Name</span>
                    <span className="report-field-deposit">Deposit</span>
                    <span className="report-field-bld">B/L/D</span>
                    <span className="report-field-pts">Points</span>
                    <span className="report-field-cost">Cost</span>
                    <span className="report-field-balance">Balance</span>
                  </div>
                  {reportData.rows.map((r: any) => (
                    <div key={r.id} className="report-data-row">
                      <span className="report-field-name">{r.name}</span>
                      <span className="report-field-deposit">LKR {r.payment.toFixed(0)}</span>
                      <span className="report-field-bld">{r.breakfastCount}/{r.lunchCount}/{r.dinnerCount}</span>
                      <span className="report-field-pts">{r.points}</span>
                      <span className="report-field-cost">LKR {r.cost.toFixed(0)}</span>
                      <span className="report-field-balance">LKR {r.nowBalance.toFixed(0)}</span>
                    </div>
                  ))}

                  {/* Totals Row */}
                  <div className="report-totals-row">
                    <span className="report-field-name">{reportData.totals.name}</span>
                    <span className="report-field-deposit">LKR {reportData.totals.payment.toFixed(0)}</span>
                    <span className="report-field-bld">{reportData.totals.breakfastCount}/{reportData.totals.lunchCount}/{reportData.totals.dinnerCount}</span>
                    <span className="report-field-pts">{reportData.totals.points}</span>
                    <span className="report-field-cost">LKR {reportData.totals.cost.toFixed(0)}</span>
                    <span className="report-field-balance">LKR {reportData.totals.nowBalance.toFixed(0)}</span>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}

        {/* ==================== TAB 5: SYSTEM CONFIG ==================== */}
        {activeTab === 'settings' && (
          <div>
            <div className="section-title">
              <span>Meal Booking Cut-off Times</span>
            </div>

            <div className="kpi-card" style={{ padding: '20px' }}>
              <form onSubmit={handleSaveSettings}>
                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label className="form-label">Breakfast Cut-off</label>
                  <input
                    type="time"
                    className="form-input"
                    value={cutoffs.cutoff_breakfast}
                    onChange={(e) => setCutoffs({ ...cutoffs, cutoff_breakfast: e.target.value })}
                    disabled={savingSettings}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '14px' }}>
                  <label className="form-label">Lunch Cut-off</label>
                  <input
                    type="time"
                    className="form-input"
                    value={cutoffs.cutoff_lunch}
                    onChange={(e) => setCutoffs({ ...cutoffs, cutoff_lunch: e.target.value })}
                    disabled={savingSettings}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '20px' }}>
                  <label className="form-label">Dinner Cut-off</label>
                  <input
                    type="time"
                    className="form-input"
                    value={cutoffs.cutoff_dinner}
                    onChange={(e) => setCutoffs({ ...cutoffs, cutoff_dinner: e.target.value })}
                    disabled={savingSettings}
                    required
                  />
                </div>

                <button type="submit" className="btn btn-primary btn-full" disabled={savingSettings}>
                  <Clock size={16} />
                  {savingSettings ? 'Saving Times...' : 'Save Settings'}
                </button>
              </form>
            </div>

            <div className="section-title">
              <span>System Activity Audit Logs</span>
            </div>

            <div className="compact-list" style={{ maxHeight: '350px', overflowY: 'auto' }}>
              {historyList.length === 0 ? (
                <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-muted)' }}>No logs recorded.</div>
              ) : (
                historyList.map((log) => (
                  <div key={log._id} style={{ display: 'flex', flexDirection: 'column', gap: '2px', borderBottom: '1px solid #F3F4F6', padding: '8px 10px', fontSize: '0.78rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                      <span style={{ color: 'var(--primary)' }}>{log.action}</span>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                        {new Date(log.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <span style={{ color: 'var(--text)' }}>{log.details}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

      </main>

      {/* ==================== MODALS & DRAWERS ==================== */}
      
      {/* 1. Modal: Add/Register User */}
      {showAddUserModal && (
        <div className="modal-overlay" onClick={() => setShowAddUserModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Register New User</h2>
              <button className="icon-btn" onClick={() => setShowAddUserModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={handleUserFormSubmit}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. John Doe"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-input"
                  placeholder="e.g. john@ukchammery.com"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Min 6 characters"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Role Access</label>
                  <select
                    className="form-input"
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  >
                    <option value="user">Office Staff</option>
                    <option value="cook">Kitchen Cook</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Office Location</label>
                  <select
                    className="form-input"
                    value={userForm.location}
                    onChange={(e) => setUserForm({ ...userForm, location: e.target.value as any })}
                  >
                    <option value="none">Head Office</option>
                    <option value="UK Guest">UK Guest</option>
                    <option value="UK Guest 2">UK Guest 2</option>
                    <option value="Kadana Guest">Kadana Guest</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Starting Wallet Balance</label>
                  <input
                    type="number"
                    className="form-input"
                    value={userForm.balance}
                    onChange={(e) => setUserForm({ ...userForm, balance: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Profile Status</label>
                  <select
                    className="form-input"
                    value={userForm.status}
                    onChange={(e) => setUserForm({ ...userForm, status: e.target.value as any })}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Register User
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 2. Modal: Edit User */}
      {showEditUserModal && (
        <div className="modal-overlay" onClick={() => setShowEditUserModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Edit User: {userForm.name}</h2>
              <button className="icon-btn" onClick={() => setShowEditUserModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={handleUserFormSubmit}>
              <div className="form-group">
                <label className="form-label">Full Name</label>
                <input
                  type="text"
                  className="form-input"
                  value={userForm.name}
                  onChange={(e) => setUserForm({ ...userForm, name: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Email Address</label>
                <input
                  type="email"
                  className="form-input"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Password (Leave blank to keep unchanged)</label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Min 6 characters"
                  value={userForm.password}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Role Access</label>
                  <select
                    className="form-input"
                    value={userForm.role}
                    onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  >
                    <option value="user">Office Staff</option>
                    <option value="cook">Kitchen Cook</option>
                    <option value="admin">Administrator</option>
                  </select>
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Office Location</label>
                  <select
                    className="form-input"
                    value={userForm.location}
                    onChange={(e) => setUserForm({ ...userForm, location: e.target.value as any })}
                  >
                    <option value="none">Head Office</option>
                    <option value="UK Guest">UK Guest</option>
                    <option value="UK Guest 2">UK Guest 2</option>
                    <option value="Kadana Guest">Kadana Guest</option>
                  </select>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Adjust Wallet Balance</label>
                  <input
                    type="number"
                    className="form-input"
                    value={userForm.balance}
                    onChange={(e) => setUserForm({ ...userForm, balance: parseFloat(e.target.value) || 0 })}
                  />
                </div>
                
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Profile Status</label>
                  <select
                    className="form-input"
                    value={userForm.status}
                    onChange={(e) => setUserForm({ ...userForm, status: e.target.value as any })}
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Save Profile Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 3. Modal: Override Meal Bookings */}
      {showOverrideMealModal && (
        <div className="modal-overlay" onClick={() => setShowOverrideMealModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Override Booking: {overrideMealForm.userName}</h2>
              <button className="icon-btn" onClick={() => setShowOverrideMealModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={handleOverrideMealSubmit}>
              <div className="form-group">
                <label className="form-label">Target Date</label>
                <input
                  type="date"
                  className="form-input"
                  value={overrideMealForm.date}
                  onChange={async (e) => {
                    setOverrideMealForm({ ...overrideMealForm, date: e.target.value });
                    // Fetch existing booking for this user & date to pre-populate
                    try {
                      const res = await fetch(`/api/user/meals`); // wait, standard GET fetches my meals, let's write user search
                      // Or simply perform inline fetch for user's past selection.
                      // Let's call the reports details or inline meal requests. Actually we can do it via a quick check:
                      const resMeals = await fetch(`/api/cook/meals?date=${e.target.value}`);
                      const dataMeals = await resMeals.json();
                      if (resMeals.ok) {
                        const requests = dataMeals.data?.lists;
                        // But wait! We populate them as boolean
                        // To keep it simple: we can query the target user's selection directly:
                      }
                    } catch (err) {}
                  }}
                  required
                />
              </div>

              <div className="booking-grid" style={{ marginBottom: '20px' }}>
                <div className="booking-card" style={{ padding: '12px 16px' }}>
                  <span style={{ fontWeight: 'bold' }}>Breakfast (1 pt)</span>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={overrideMealForm.breakfast}
                      onChange={(e) => setOverrideMealForm({ ...overrideMealForm, breakfast: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="booking-card" style={{ padding: '12px 16px' }}>
                  <span style={{ fontWeight: 'bold' }}>Lunch (2 pts)</span>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={overrideMealForm.lunch}
                      onChange={(e) => setOverrideMealForm({ ...overrideMealForm, lunch: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>

                <div className="booking-card" style={{ padding: '12px 16px' }}>
                  <span style={{ fontWeight: 'bold' }}>Dinner (1 pt)</span>
                  <label className="switch">
                    <input
                      type="checkbox"
                      checked={overrideMealForm.dinner}
                      onChange={(e) => setOverrideMealForm({ ...overrideMealForm, dinner: e.target.checked })}
                    />
                    <span className="slider"></span>
                  </label>
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Apply Override Booking
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 4. Modal: Record Deposit Payment */}
      {showAddPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowAddPaymentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Record Staff Deposit</h2>
              <button className="icon-btn" onClick={() => setShowAddPaymentModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={handlePaymentFormSubmit}>
              <div className="form-group">
                <label className="form-label">Select Staff User</label>
                <select
                  className="form-input"
                  value={paymentForm.userId}
                  onChange={(e) => setPaymentForm({ ...paymentForm, userId: e.target.value })}
                  required
                >
                  {usersList.filter(u => u.role === 'user').map(u => (
                    <option key={u._id} value={u._id}>{u.name} (Bal: LKR {u.balance})</option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Deposit Amount (LKR)</label>
                  <input
                    type="number"
                    className="form-input"
                    placeholder="e.g. 5000"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Target Month</label>
                  <input
                    type="month"
                    className="form-input"
                    value={paymentForm.month}
                    onChange={(e) => setPaymentForm({ ...paymentForm, month: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Deposit Status</label>
                <select
                  className="form-input"
                  value={paymentForm.status}
                  onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value })}
                >
                  <option value="paid">Paid & Approved</option>
                  <option value="unpaid">Unpaid / Pending Verification</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Notes (optional)</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Bank Transfer Ref: 102930"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Record Payment & Add Balance
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 5. Modal: Edit Deposit Payment */}
      {showEditPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowEditPaymentModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Edit Deposit Payment Record</h2>
              <button className="icon-btn" onClick={() => setShowEditPaymentModal(false)}>
                <X size={18} />
              </button>
            </div>
            
            <form onSubmit={handlePaymentFormSubmit}>
              <div className="form-group">
                <label className="form-label">Staff User</label>
                <input
                  type="text"
                  className="form-input"
                  value={usersList.find(u => u._id === paymentForm.userId)?.name || 'User'}
                  disabled
                />
              </div>

              <div style={{ display: 'flex', gap: '10px' }}>
                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Deposit Amount (LKR)</label>
                  <input
                    type="number"
                    className="form-input"
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                    required
                  />
                </div>

                <div className="form-group" style={{ flex: 1 }}>
                  <label className="form-label">Target Month</label>
                  <input
                    type="month"
                    className="form-input"
                    value={paymentForm.month}
                    disabled
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Deposit Status</label>
                <select
                  className="form-input"
                  value={paymentForm.status}
                  onChange={(e) => setPaymentForm({ ...paymentForm, status: e.target.value })}
                >
                  <option value="paid">Paid & Approved</option>
                  <option value="unpaid">Unpaid / Pending Verification</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Notes (optional)</label>
                <input
                  type="text"
                  className="form-input"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                />
              </div>

              <button type="submit" className="btn btn-primary btn-full">
                Save Payment Changes
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Floating Bottom Navigation Bar */}
      <nav className="bottom-nav">
        <button 
          className={`nav-item ${activeTab === 'stats' ? 'active' : ''}`} 
          onClick={() => setActiveTab('stats')}
          title="Dashboard"
        >
          <BarChart2 size={22} />
          <span>Dashboard</span>
        </button>
        <button 
          className={`nav-item ${activeTab === 'users' ? 'active' : ''}`} 
          onClick={() => setActiveTab('users')}
          title="Users"
        >
          <Users size={22} />
          <span>Users</span>
        </button>
        <button 
          className={`nav-item ${activeTab === 'payments' ? 'active' : ''}`} 
          onClick={() => setActiveTab('payments')}
          title="Payments"
        >
          <DollarSign size={22} />
          <span>Payments</span>
        </button>
        <button 
          className={`nav-item ${activeTab === 'reports' ? 'active' : ''}`} 
          onClick={() => setActiveTab('reports')}
          title="Reports"
        >
          <FileText size={22} />
          <span>Reports</span>
        </button>
        <button 
          className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} 
          onClick={() => setActiveTab('settings')}
          title="Settings"
        >
          <SettingsIcon size={22} />
          <span>Settings</span>
        </button>
      </nav>

    </div>
  );
}
