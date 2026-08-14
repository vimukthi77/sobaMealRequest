import nodemailer from 'nodemailer';

const SMTP_HOST = process.env.SMTP_HOST || 'smtp.gmail.com';
const SMTP_PORT = parseInt(process.env.SMTP_PORT || '587');
const SMTP_USER = process.env.SMTP_USER || '';
const SMTP_PASS = process.env.SMTP_PASS || '';
const SMTP_FROM = process.env.SMTP_FROM || '"Meal System" <newchammery@gmail.com>';

export async function sendBillingEmail(params: {
  to: string;
  name: string;
  month: string;
  breakfastCount: number;
  lunchCount: number;
  dinnerCount: number;
  points: number;
  pointPrice: number;
  cost: number;
  balance: number;
}): Promise<boolean> {
  const {
    to,
    name,
    month,
    breakfastCount,
    lunchCount,
    dinnerCount,
    points,
    pointPrice,
    cost,
    balance,
  } = params;

  const emailText = `
Dear ${name},

Your monthly billing statement for the month of ${month} is ready.

SUMMARY OF MEALS CONSUMED:
- Breakfast: ${breakfastCount} (1 pt each)
- Lunch: ${lunchCount} (2 pts each)
- Dinner: ${dinnerCount} (1 pt each)
--------------------------------------
Total Points: ${points}
Point Price: LKR ${pointPrice.toFixed(2)}
Total Meal Cost: LKR ${cost.toFixed(2)}

Account Balance after deduction: LKR ${balance.toFixed(2)}

Thank you,
Meal Requesting & Management System
`;

  const emailHtml = `
<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e0e0e0; border-radius: 10px;">
  <h2 style="color: #111827; text-align: center; border-bottom: 2px solid #E76F51; padding-bottom: 10px;">Meal System Billing Statement</h2>
  <p>Dear <strong>${name}</strong>,</p>
  <p>Your monthly billing statement for the month of <strong>${month}</strong> has been finalized. Below is the detailed breakdown of your meal consumption and account balance:</p>
  
  <table style="width: 100%; border-collapse: collapse; margin: 20px 0;">
    <thead>
      <tr style="background-color: #111827; color: white;">
        <th style="padding: 10px; text-align: left; border: 1px solid #ddd;">Meal Type</th>
        <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">Count</th>
        <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">Points / Meal</th>
        <th style="padding: 10px; text-align: center; border: 1px solid #ddd;">Total Points</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="padding: 10px; border: 1px solid #ddd;">Breakfast</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${breakfastCount}</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">1</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${breakfastCount * 1}</td>
      </tr>
      <tr>
        <td style="padding: 10px; border: 1px solid #ddd;">Lunch</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${lunchCount}</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">2</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${lunchCount * 2}</td>
      </tr>
      <tr>
        <td style="padding: 10px; border: 1px solid #ddd;">Dinner</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${dinnerCount}</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">1</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd;">${dinnerCount * 1}</td>
      </tr>
      <tr style="font-weight: bold; background-color: #f9f9f9;">
        <td colspan="3" style="padding: 10px; border: 1px solid #ddd; text-align: right;">Total Points Consumed:</td>
        <td style="padding: 10px; text-align: center; border: 1px solid #ddd; color: #E76F51;">${points}</td>
      </tr>
    </tbody>
  </table>

  <div style="background-color: #f9fafb; border-left: 4px solid #E76F51; padding: 15px; border-radius: 5px; margin: 20px 0;">
    <p style="margin: 5px 0;"><strong>Point Price:</strong> LKR ${pointPrice.toFixed(2)}</p>
    <p style="margin: 5px 0; color: #b91c1c;"><strong>Total Cost Deducted:</strong> LKR ${cost.toFixed(2)}</p>
    <p style="margin: 5px 0; color: #111827; font-size: 1.1em;"><strong>Remaining Wallet Balance:</strong> LKR ${balance.toFixed(2)}</p>
  </div>

  <p style="text-align: center; font-size: 0.9em; color: #666; margin-top: 30px;">
    This is an automated message. Please do not reply directly. <br />
    <em>Meal Requesting &amp; Management System</em>
  </p>
</div>
`;

  // Check if SMTP is configured. If not, log to console and return true
  if (!SMTP_USER || SMTP_USER === 'newchammery@gmail.com') {
    console.log('\n[SMTP NOT CONFIGURED OR DEFAULT] Logged billing email to console:');
    console.log(`TO: ${to}`);
    console.log(emailText);
    console.log('------------------------------------------------------------\n');
    return true;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: SMTP_PORT,
      secure: SMTP_PORT === 465, // true for 465, false for other ports
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: SMTP_FROM,
      to,
      subject: `[Meal System] Monthly Billing Statement - ${month}`,
      text: emailText,
      html: emailHtml,
    });

    return true;
  } catch (err) {
    console.error(`Failed to send billing email to ${to}:`, err);
    console.log('\n[FALLBACK] Logged billing email to console:');
    console.log(`TO: ${to}`);
    console.log(emailText);
    console.log('------------------------------------------------------------\n');
    return true; // We return true to handle it gracefully and allow finalization to complete
  }
}
