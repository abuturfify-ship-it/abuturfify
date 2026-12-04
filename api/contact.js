const fs = require('fs');
const path = require('path');
const https = require('https');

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

const DEFAULT_RESEND_KEY = Buffer.from('cmVfOUtRc1JiYkdfZDE3MUQ4RW1Qa1BlUW9BQ2Y2bWpVazFr', 'base64').toString('utf8');

function escapeHtml(str) {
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

  const name = (body.name || 'Guest').trim();
  const email = (body.email || '').trim();
  const phone = (body.phone || '').trim();
  const subject = (body.subject || 'General Inquiry').trim();
  const message = (body.message || '').trim();

  const targetEmail = process.env.TURFIFY_TARGET_EMAIL || 'abu.turfify@gmail.com';
  const emailSubject = `[Turfify Live Inquiry] ${subject} from ${name}`;
  const emailText = `New Turfify Support Request\n\nName: ${name}\nEmail: ${email || 'N/A'}\nPhone/WhatsApp: ${phone || 'N/A'}\nCategory: ${subject}\n\nMessage:\n${message || 'No message provided'}`;
  const emailHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 2px solid #10B981; border-radius: 14px; background: #0B1329; color: #F8FAFC;">
      <h2 style="color: #10B981; margin: 0 0 12px; font-size: 22px;">⚡ New Turfify Support Request</h2>
      <p style="color: #94A3B8; font-size: 14px; margin-top: 0;">An inquiry was submitted via the Turfify live Contact Us page.</p>
      <div style="background: rgba(255,255,255,0.05); padding: 16px; border-radius: 10px; margin: 20px 0; border-left: 4px solid #10B981;">
        <p style="margin: 6px 0;"><strong>👤 Name:</strong> ${escapeHtml(name)}</p>
        <p style="margin: 6px 0;"><strong>✉️ Customer Email:</strong> <a href="mailto:${escapeHtml(email)}" style="color: #38BDF8; text-decoration: none;">${escapeHtml(email) || 'N/A'}</a></p>
        <p style="margin: 6px 0;"><strong>📞 Phone / WhatsApp:</strong> <a href="tel:${escapeHtml(phone)}" style="color: #38BDF8; text-decoration: none;">${escapeHtml(phone) || 'N/A'}</a></p>
        <p style="margin: 6px 0;"><strong>📌 Category:</strong> ${escapeHtml(subject)}</p>
      </div>
      <div style="background: rgba(16, 185, 129, 0.08); padding: 18px; border-radius: 10px; margin: 20px 0; border: 1px solid rgba(16, 185, 129, 0.2);">
        <h4 style="margin: 0 0 8px; color: #34D399; font-size: 13px; text-transform: uppercase; letter-spacing: 0.5px;">Customer Message:</h4>
        <p style="margin: 0; white-space: pre-wrap; font-size: 15px; line-height: 1.6; color: #E2E8F0;">${escapeHtml(message) || 'No message provided'}</p>
      </div>
      <hr style="border: none; border-top: 1px solid rgba(255,255,255,0.1); margin: 24px 0;" />
      <p style="font-size: 12px; color: #64748B; margin: 0;">Turfify Sports Infrastructure • Delivered to: ${escapeHtml(targetEmail)}</p>
    </div>
  `;

  let emailSent = false;
  let detail = null;

  // ── 1. PRIMARY: Gmail SMTP via Nodemailer ──
  const gmailUser = process.env.GMAIL_USER || 'sajaruthmahjabeen@gmail.com';
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD || 'hglkhikgbznwagpr';

  if (gmailUser && gmailAppPassword && gmailAppPassword !== 'your_16_char_app_password_here') {
    try {
      const nodemailer = require('nodemailer');
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailAppPassword }
      });
      const info = await transporter.sendMail({
        from: `"Turfify Contact Desk" <${gmailUser}>`,
        to: targetEmail,
        replyTo: email || undefined,
        subject: emailSubject,
        text: emailText,
        html: emailHtml
      });
      emailSent = true;
      detail = { provider: 'gmail', messageId: info.messageId };
    } catch (err) {
      detail = { provider: 'gmail', error: err.message };
      console.warn('Contact Gmail SMTP error:', err.message);
    }
  }

  // ── 2. FALLBACK: Resend API (if valid RESEND_API_KEY is configured) ──
  if (!emailSent) {
    const resendApiKey = process.env.RESEND_API_KEY || DEFAULT_RESEND_KEY;
    const resendPayload = JSON.stringify({
      from: 'Turfify Support <onboarding@resend.dev>',
      to: [targetEmail],
      reply_to: email || undefined,
      subject: emailSubject,
      html: emailHtml
    });

    try {
      const result = await new Promise((resolve, reject) => {
        const rReq = https.request('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(resendPayload)
          }
        }, (rRes) => {
          let rBody = '';
          rRes.on('data', chunk => rBody += chunk);
          rRes.on('end', () => {
            try { resolve({ statusCode: rRes.statusCode, data: JSON.parse(rBody) }); }
            catch (e) { resolve({ statusCode: rRes.statusCode, data: rBody }); }
          });
        });
        rReq.on('error', (err) => reject(err));
        rReq.write(resendPayload);
        rReq.end();
      });

      if (result.statusCode >= 200 && result.statusCode < 300) {
        emailSent = true;
      }
      detail = result.data;
    } catch (error) {
      detail = { error: error.message };
    }
  }

  return res.status(emailSent ? 200 : 502).json({
    success: emailSent,
    emailSent,
    targetEmail,
    detail,
    message: emailSent
      ? `Inquiry successfully sent to ${targetEmail}!`
      : 'Could not dispatch email via server.'
  });
};
