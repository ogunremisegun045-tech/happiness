// api/automation.js  (Vercel serverless function, called from the sign-up popup)
//
// Environment variables (Vercel > Project > Settings > Environment Variables):
//   KUDISMS_API_KEY     your KudiSMS API token
//   KUDISMS_SENDER_ID   an APPROVED sender ID (max 11 characters)
//   KUDISMS_ROUTE       "promo" (default) or "corporate"
//   ALLOWED_ORIGINS     optional, comma-separated. Default: your two live domains.
//                       Add your *.vercel.app URL here while testing.

const KUDI_BASE = 'https://my.kudisms.net/api';

// Keep plain ASCII (no curly quotes or emoji) so it stays a single 160-character SMS.
const WELCOME_MESSAGE =
  'Hi! Thanks for signing up with Abejide WebStudio. Emmanuel will message you on WhatsApp shortly to start your free website. Call: 09031375718';

// 08012345678 / +2348012345678 / 8012345678  ->  2348012345678
function toNgNumber(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '234' + d.slice(1);
  else if (d.length === 10 && /^[789]/.test(d)) d = '234' + d;
  return /^234[789]\d{9}$/.test(d) ? d : null;
}

async function sendSms(to, message) {
  const corporate = (process.env.KUDISMS_ROUTE || 'promo').toLowerCase() === 'corporate';

  const body = {
    token: process.env.KUDISMS_API_KEY,
    senderID: process.env.KUDISMS_SENDER_ID,
    recipients: to,
    message,
  };
  // Promotional route: gateway 2 = DND numbers will not deliver, but the charge is refunded.
  if (!corporate) body.gateway = '2';

  const res = await fetch(`${KUDI_BASE}/${corporate ? 'corporate' : 'sms'}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });

  const data = await res.json().catch(() => ({}));
  return { ok: data.status === 'success' && data.error_code === '000', data };
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method_not_allowed' });

  // Basic abuse guard: only accept requests coming from your own site.
  const allowed = (process.env.ALLOWED_ORIGINS ||
    'https://happinessisfreee.online,https://www.happinessisfreee.online')
    .split(',')
    .map((s) => s.trim());
  const origin = req.headers.origin;
  if (!origin || !allowed.includes(origin)) {
    return res.status(403).json({ ok: false, error: 'forbidden' });
  }

  let payload = req.body;
  if (typeof payload === 'string') {
    try { payload = JSON.parse(payload); } catch { payload = {}; }
  }
  const { action, phone } = payload || {};

  if (action !== 'new_lead') return res.status(400).json({ ok: false, error: 'unknown_action' });

  const to = toNgNumber(phone);
  if (!to) return res.status(200).json({ ok: true, sms: 'skipped_invalid_number' });

  if (!process.env.KUDISMS_API_KEY || !process.env.KUDISMS_SENDER_ID) {
    console.error('KudiSMS env vars missing: set KUDISMS_API_KEY and KUDISMS_SENDER_ID');
    return res.status(500).json({ ok: false, error: 'sms_not_configured' });
  }

  try {
    const result = await sendSms(to, WELCOME_MESSAGE);
    if (!result.ok) {
      // Shows up in Vercel > Logs. The API key is never logged.
      console.error('KudiSMS rejected message:', JSON.stringify(result.data));
      return res.status(502).json({ ok: false, error: 'sms_failed' });
    }
    return res.status(200).json({ ok: true, sms: 'sent' });
  } catch (err) {
    console.error('KudiSMS request failed:', err && err.message);
    return res.status(502).json({ ok: false, error: 'sms_request_failed' });
  }
};
