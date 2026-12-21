const crypto = require('crypto');
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = 'mq:maintenance';

async function redis(cmd) {
  const r = await fetch(URL_, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}
const h = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(h(a), h(b));
const sleep = ms => new Promise(r => setTimeout(r, ms));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const on = URL_ ? (await redis(['GET', KEY])) === '1' : false;
      return res.status(200).json({ on });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    body = body || {};

    if (!process.env.ADMIN_PASSWORD)
      return res.status(503).json({ error: 'Chưa đặt biến ADMIN_PASSWORD trên Vercel' });
        const ADMIN_PASSWORD = 'minhquan123@'; // mật khẩu admin, đổi ở đây

    const action = body.action; // 'on' hoặc 'off'
    const password = body.password;

    if (!password || !same(password, ADMIN_PASSWORD)) {
      return res.status(401).json({ error: 'Sai mật khẩu' });
    }

    if (action !== 'on' && action !== 'off') {
      return res.status(400).json({ error: 'action phải là "on" hoặc "off"' });
    }

    await redis(['SET', KEY, action === 'on' ? '1' : '0']);
    return res.status(200).json({ ok: true, on: action === 'on' });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
