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

  const ownerEmail = (body.ownerEmail || '').trim();
  const ownerName = (body.ownerName || 'Turf Partner').trim();
  const turfName = (body.turfName || 'Your Turf').trim();
  const status = (body.status || 'pending').toLowerCase();
  const reason = (body.reason || '').trim();

  if (!ownerEmail || !ownerEmail.includes('@')) {
    return res.status(400).json({ success: false, error: 'Valid owner email is required.' });
  }

  let subject = `[Turfify] Turf Submitted for Admin Review — ${turfName}`;
  let heading = '⏳ Turf Submitted for Admin Review';
  let accent = '#F59E0B';
  let bodyMsg = `Hi <strong>${esc(ownerName)}</strong>,<br><br>Thank you for registering <strong>${esc(turfName)}</strong> on Turfify! Our Admin team is currently reviewing your Turf Registration Certificate and facility details. Once approved, your turf will go live on the Turfify marketplace and we will notify you here.`;

  if (status === 'approved') {
    subject = `[Turfify] 🎉 Your Turf "${turfName}" Is Approved & Live!`;
    heading = '🎉 Congratulations! Your Turf Is Live';
    accent = '#10B981';
    bodyMsg = `Hi <strong>${esc(ownerName)}</strong>,<br><br>Great news! Your facility <strong>${esc(turfName)}</strong> has been verified and <strong>approved</strong> by Turfify Admin. Players across Tamil Nadu can now discover and book slots at your venue!`;
  } else if (status === 'rejected') {
    subject = `[Turfify] Update Needed for "${turfName}"`;
    heading = '⚠️ Turf Submission Requires Attention';
    accent = '#EF4444';
    bodyMsg = `Hi <strong>${esc(ownerName)}</strong>,<br><br>Your turf submission <strong>${esc(turfName)}</strong> was not approved at this time.${reason ? `<br><br><strong>Reason:</strong> ${esc(reason)}` : ''}<br><br>Please review your details or contact Turfify Support for assistance.`;
  }

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 580px; margin: 0 auto; padding: 24px; border: 2px solid ${accent}; border-radius: 14px; background: #0B1329; color: #F8FAFC;">
      <h2 style="color: ${accent}; margin: 0 0 12px; font-size: 20px;">${heading}</h2>
      <p style="color: #E2E8F0; font-size: 14.5px; line-height: 1.65; margin: 0 0 18px;">${bodyMsg}</p>
      <div style="background: rgba(255,255,255,0.05); padding: 12px 16px; border-radius: 10px; font-size: 13px; color: #94A3B8;">
        <div><strong>Facility:</strong> ${esc(turfName)}</div>
        <div><strong>Status:</strong> ${esc(status.toUpperCase())}</div>
      </div>
      <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.1); margin: 20px 0;" />
      <p style="font-size: 12px; color: #64748B; margin: 0;">Turfify Partner Onboarding • Tamil Nadu, India</p>
    </div>
  `;

  const gmailUser = process.env.GMAIL_USER || 'sajaruthmahjabeen@gmail.com';
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD || 'hglkhikgbznwagpr';

  let emailSent = false;
  let errorMsg = null;

  if (gmailUser && gmailAppPassword && gmailAppPassword !== 'your_16_char_app_password_here') {
    try {
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailAppPassword }
      });
      await transporter.sendMail({
        from: `"Turfify Partner Desk" <${gmailUser}>`,
        to: ownerEmail,
        subject,
        html
      });
      emailSent = true;
    } catch (err) {
      errorMsg = err.message;
      console.warn('Turf status email error:', err.message);
    }
  }

  return res.status(200).json({ success: emailSent, emailSent, error: errorMsg });
};
