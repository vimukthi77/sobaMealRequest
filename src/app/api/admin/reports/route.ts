import { NextResponse } from 'next/server';
import dbConnect from '@/lib/db';
import User from '@/models/User';
import MealRequest from '@/models/MealRequest';
import Payment from '@/models/Payment';
import MonthlySummary from '@/models/MonthlySummary';

function getFormattedDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export async function GET(request: Request) {
  try {
    await dbConnect();
    const { searchParams } = new URL(request.url);
    const month = searchParams.get('month') || getFormattedDate(new Date());
    const format = searchParams.get('format') || 'json';

    // 1. Fetch MonthlySummary
    const summary = await MonthlySummary.findOne({ month });
    const allocatedAmount = summary?.allocatedAmount || 0;
    const finalized = summary?.finalized || false;

    // 2. Fetch Users (role: 'user')
    const users = await User.find({ role: 'user' }).sort({ name: 1 });

    // 3. Fetch all meal requests for the month
    const mealRequests = await MealRequest.find({
      date: { $regex: `^${month}` },
    });

    // 4. Fetch all payments for the month
    const payments = await Payment.find({
      month,
      status: 'paid',
    });

    // Calculate total points consumed by all users this month
    const totalPointsAllUsers = mealRequests.reduce((acc, req) => acc + (req.points || 0), 0);

    // Calculate point price
    let pointPrice = 0;
    if (finalized) {
      pointPrice = summary?.pointPrice || 0;
    } else if (allocatedAmount > 0 && totalPointsAllUsers > 0) {
      pointPrice = allocatedAmount / totalPointsAllUsers;
    }

    // Build rows
    const rows = [];
    let grandPayment = 0;
    let grandAfterBalance = 0;
    let grandBreakfast = 0;
    let grandLunch = 0;
    let grandDinner = 0;
    let grandPoints = 0;
    let grandCost = 0;
    let grandNowBalance = 0;

    for (const user of users) {
      const userMeals = mealRequests.filter((req) => req.userId.toString() === user._id.toString());
      const userPayments = payments.filter((p) => p.userId.toString() === user._id.toString());

      const paymentSum = userPayments.reduce((acc, p) => acc + p.amount, 0);

      let breakfastCount = 0;
      let lunchCount = 0;
      let dinnerCount = 0;
      let pointsSum = 0;

      userMeals.forEach((meal) => {
        if (meal.breakfast) {
          breakfastCount++;
          pointsSum += 1;
        }
        if (meal.lunch) {
          lunchCount++;
          pointsSum += 2;
        }
        if (meal.dinner) {
          dinnerCount++;
          pointsSum += 1;
        }
      });

      const cost = pointsSum * pointPrice;

      let afterBalance = 0;
      let nowBalance = 0;

      if (finalized) {
        // If finalized, user's current balance already has the cost deducted
        // So AfterBalance = current balance + cost (assuming no subsequent activity in other months)
        nowBalance = user.balance;
        afterBalance = user.balance + cost;
      } else {
        // If not finalized, current balance is their after balance (pre-deduction)
        afterBalance = user.balance;
        nowBalance = user.balance - cost;
      }

      rows.push({
        id: user._id.toString(),
        name: user.name,
        payment: paymentSum,
        afterBalance,
        breakfastCount,
        lunchCount,
        dinnerCount,
        points: pointsSum,
        cost,
        nowBalance,
      });

      grandPayment += paymentSum;
      grandAfterBalance += afterBalance;
      grandBreakfast += breakfastCount;
      grandLunch += lunchCount;
      grandDinner += dinnerCount;
      grandPoints += pointsSum;
      grandCost += cost;
      grandNowBalance += nowBalance;
    }

    // Append totals row
    const totals = {
      name: 'TOTALS',
      payment: grandPayment,
      afterBalance: grandAfterBalance,
      breakfastCount: grandBreakfast,
      lunchCount: grandLunch,
      dinnerCount: grandDinner,
      points: grandPoints,
      cost: grandCost,
      nowBalance: grandNowBalance,
    };

    if (format === 'csv') {
      // Build CSV
      const csvHeaders = 'Name,Payment,After Balance,Breakfast Count,Lunch Count,Dinner Count,Points,Cost,Now Balance\n';
      const csvRows = rows
        .map((r) => {
          return `"${r.name}",${r.payment.toFixed(2)},${r.afterBalance.toFixed(2)},${r.breakfastCount},${r.lunchCount},${r.dinnerCount},${r.points},${r.cost.toFixed(2)},${r.nowBalance.toFixed(2)}`;
        })
        .join('\n');
      const csvTotals = `\n"TOTALS",${totals.payment.toFixed(2)},${totals.afterBalance.toFixed(2)},${totals.breakfastCount},${totals.lunchCount},${totals.dinnerCount},${totals.points},${totals.cost.toFixed(2)},${totals.nowBalance.toFixed(2)}`;

      const csvContent = csvHeaders + csvRows + csvTotals;

      return new Response(csvContent, {
        headers: {
          'Content-Disposition': `attachment; filename="ukchammery_report_${month}.csv"`,
          'Content-Type': 'text/csv; charset=utf-8',
        },
      });
    } else if (format === 'pdf' || format === 'html') {
      // Build beautiful printable report page that launches print to PDF
      const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Monthly Ledger Report - ${month}</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #111827;
      padding: 40px 30px;
      margin: 0;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .header {
      margin-bottom: 25px;
      border-bottom: 2px solid #E5E7EB;
      padding-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
    }
    .brand-title {
      font-size: 1.65rem;
      font-weight: 900;
      color: #111827;
      margin: 0 0 4px 0;
      letter-spacing: -0.5px;
    }
    .report-subtitle {
      font-size: 0.92rem;
      color: #4B5563;
      margin: 0;
      font-weight: 600;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 20px;
      margin-bottom: 30px;
      background: #F9FAFB;
      padding: 18px;
      border-radius: 12px;
      border: 1px solid #E5E7EB;
    }
    .meta-item {
      display: flex;
      flex-direction: column;
    }
    .meta-label {
      font-size: 0.72rem;
      color: #6B7280;
      text-transform: uppercase;
      font-weight: 800;
      letter-spacing: 0.8px;
      margin-bottom: 4px;
    }
    .meta-value {
      font-size: 1.2rem;
      font-weight: 900;
      color: #111827;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
    }
    th {
      background-color: #111827;
      color: #ffffff;
      font-weight: 800;
      font-size: 0.75rem;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      padding: 12px 10px;
      text-align: left;
      border: 1px solid #111827;
    }
    td {
      padding: 11px 10px;
      font-size: 0.84rem;
      border: 1px solid #E5E7EB;
      color: #374151;
    }
    tr:nth-child(even) td {
      background-color: #F9FAFB;
    }
    .totals-row td {
      font-weight: 900;
      background-color: #F3F4F6 !important;
      border-top: 2.5px solid #111827;
      color: #111827;
      font-size: 0.88rem;
    }
    .text-right {
      text-align: right;
    }
    .text-center {
      text-align: center;
    }
    .badge-negative {
      color: #DC2626;
      font-weight: 700;
    }
    .badge-positive {
      color: #059669;
      font-weight: 700;
    }
    @media print {
      body {
        padding: 20px;
      }
      .no-print {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1 class="brand-title">Meal Requesting and Management System</h1>
      <p class="report-subtitle">Monthly Financial & Booking Ledger Report</p>
    </div>
    <div style="text-align: right;">
      <span style="font-size: 1.15rem; color: #E76F51; font-weight: 900; background: #FFF3F0; padding: 6px 14px; border-radius: 20px; border: 1px solid #FFD3C4;">Month: ${month}</span>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-item">
      <span class="meta-label">Allocated Budget</span>
      <span class="meta-value">LKR ${allocatedAmount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Total Meal Points</span>
      <span class="meta-value">${totalPointsAllUsers} pts</span>
    </div>
    <div class="meta-item">
      <span class="meta-label">Points Unit Price</span>
      <span class="meta-value">LKR ${pointPrice.toFixed(4)}</span>
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th>Staff Member</th>
        <th class="text-right">Payment</th>
        <th class="text-right">After Balance</th>
        <th class="text-center">Breakfasts</th>
        <th class="text-center">Lunches</th>
        <th class="text-center">Dinners</th>
        <th class="text-center">Total Points</th>
        <th class="text-right">Meals Cost</th>
        <th class="text-right">Now Balance</th>
      </tr>
    </thead>
    <tbody>
      ${rows
        .map(
          (r) => `
        <tr>
          <td style="font-weight: 700; color: #111827;">${r.name}</td>
          <td class="text-right">LKR ${r.payment.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td class="text-right">LKR ${r.afterBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td class="text-center">${r.breakfastCount}</td>
          <td class="text-center">${r.lunchCount}</td>
          <td class="text-center">${r.dinnerCount}</td>
          <td class="text-center" style="font-weight: 700; color: #4B5563;">${r.points}</td>
          <td class="text-right" style="font-weight: 700; color: #E76F51;">LKR ${r.cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
          <td class="text-right ${r.nowBalance < 0 ? 'badge-negative' : 'badge-positive'}">LKR ${r.nowBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        </tr>
      `
        )
        .join('')}
      <tr class="totals-row">
        <td>TOTALS</td>
        <td class="text-right">LKR ${totals.payment.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td class="text-right">LKR ${totals.afterBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td class="text-center">${totals.breakfastCount}</td>
        <td class="text-center">${totals.lunchCount}</td>
        <td class="text-center">${totals.dinnerCount}</td>
        <td class="text-center">${totals.points}</td>
        <td class="text-right" style="color: #E76F51;">LKR ${totals.cost.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
        <td class="text-right ${totals.nowBalance < 0 ? 'badge-negative' : 'badge-positive'}">LKR ${totals.nowBalance.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>

  <div class="no-print" style="margin-top: 40px; text-align: center;">
    <button onclick="window.print()" style="padding: 12px 28px; background: #E76F51; color: white; border: none; border-radius: 8px; font-size: 0.95rem; font-weight: 800; cursor: pointer; box-shadow: 0 4px 12px rgba(231,111,81,0.25);">
      Print / Save PDF Report
    </button>
  </div>

  <script>
    window.onload = () => {
      setTimeout(() => {
        window.print();
      }, 500);
    };
  </script>
</body>
</html>`;

      return new Response(htmlContent, {
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
        },
      });
    }

    return NextResponse.json({
      success: true,
      month,
      allocatedAmount,
      pointPrice,
      finalized,
      rows,
      totals,
    });
  } catch (error: any) {
    console.error('Reports endpoint error:', error);
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 });
  }
}
