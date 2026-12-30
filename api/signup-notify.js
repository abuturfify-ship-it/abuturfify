const fs = require('fs');
const path = require('path');

// Load .env if running locally
try {
  const envPath = path.join(__dirname, '..', '.env');
  if (fs.existsSync(envPath)) {
    fs.readFileSync(envPath, 'utf8').split('\n').forEach(l => {
      const idx = l.indexOf('=');
      if (idx > 0) {
        const k = l.substring(0, idx).trim();
        let v = l.substring(idx + 1).trim();
        if (v.startsWith('"') && v.endsWith('"')) v = v.slice(1, -1);
        if (k && !process.env[k]) process.env[k] = v;
      }
    });
  }
} catch (e) {}

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch (e) { body = {}; }
  }
  body = body || {};

  const name = (body.name || 'User').trim();
  const email = (body.email || '').trim();
  const phone = (body.phone || 'Not provided').trim();
  const role = (body.role || 'player').toLowerCase() === 'owner' ? 'owner' : 'player';
  const roleLabel = role === 'owner' ? 'Turf Owner' : 'Player';
  const timestamp = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  const gmailUser = process.env.GMAIL_USER || 'sajaruthmahjabeen@gmail.com';
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD || 'hglkhikgbznwagpr';
  const adminEmail = process.env.TURFIFY_TARGET_EMAIL || 'abu.turfify@gmail.com';

  if (!gmailUser || !gmailAppPassword || gmailAppPassword === 'your_16_char_app_password_here') {
    return res.status(200).json({ success: false, error: 'Email service not configured' });
  }

  const adminSubject = `[Turfify New ${roleLabel} Signup] ${name} (${email})`;
  const adminHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 2px solid #10B981; border-radius: 14px; background: #0B1329; color: #F8FAFC;">
      <h2 style="color: #10B981; margin: 0 0 12px; font-size: 22px;">New ${esc(roleLabel)} Registration</h2>
      <p style="color: #94A3B8; font-size: 14px; margin-top: 0;">A new user completed Sign Up and OTP verification on Turfify.</p>
      <div style="background: rgba(255,255,255,0.06); padding: 16px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #10B981; line-height: 1.8;">
        <div><strong>Role:</strong> ${esc(roleLabel)}</div>
        <div><strong>Full Name:</strong> ${esc(name)}</div>
        <div><strong>Email:</strong> <a href="mailto:${esc(email)}" style="color: #38BDF8; text-decoration: none;">${esc(email)}</a></div>
        <div><strong>Phone / WhatsApp:</strong> ${esc(phone)}</div>
        <div><strong>Registered At:</strong> ${esc(timestamp)}</div>
      </div>
      <p style="font-size: 12px; color: #64748B; margin: 0;">Turfify Registration Notification</p>
    </div>
  `;

  const userSubject = `Welcome to Turfify, ${name}! Your ${roleLabel} account is active`;
  const userHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 2px solid #10B981; border-radius: 14px; background: #0B1329; color: #F8FAFC;">
      <h2 style="color: #10B981; margin: 0 0 12px; font-size: 22px;">Welcome to Turfify!</h2>
      <p style="color: #E2E8F0; font-size: 14px;">Hi ${esc(name)}, your ${esc(roleLabel)} account has been created with the following details:</p>
      <div style="background: rgba(255,255,255,0.06); padding: 16px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #10B981; line-height: 1.8;">
        <div><strong>Account Type:</strong> ${esc(roleLabel)}</div>
        <div><strong>Full Name:</strong> ${esc(name)}</div>
        <div><strong>Email:</strong> ${esc(email)}</div>
        <div><strong>Phone / WhatsApp:</strong> ${esc(phone)}</div>
        <div><strong>Registered At:</strong> ${esc(timestamp)}</div>
      </div>
      <p style="color: #94A3B8; font-size: 13px;">You can now sign in using your email &amp; password or with Google using this email address.</p>
      <p style="font-size: 12px; color: #64748B; margin: 0;">Turfify Team</p>
    </div>
  `;

  let adminSent = false;
  let userSent = false;
  let errorMsg = null;

  try {
    const nodemailer = require('nodemailer');
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: gmailUser, pass: gmailAppPassword }
    });

    await transporter.sendMail({
      from: `"Turfify Signups" <${gmailUser}>`,
      to: adminEmail,
      subject: adminSubject,
      html: adminHtml
    });
    adminSent = true;

    if (email && email.toLowerCase() !== adminEmail.toLowerCase()) {
      await transporter.sendMail({
        from: `"Turfify" <${gmailUser}>`,
        to: email,
        subject: userSubject,
        html: userHtml
      });
      userSent = true;
    }
  } catch (err) {
    errorMsg = err.message;
    console.warn('Signup notify email error:', err.message);
  }

  return res.status(200).json({ success: adminSent, adminSent, userSent, error: errorMsg });
};
