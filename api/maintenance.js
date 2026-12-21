const crypto = require('crypto');
const URL_ = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN || process.env.KV_REST_API_TOKEN;
const KEY = 'mq:maintenance';

async function redis(cmd) {
  if (!URL_ || !TOKEN) throw new Error('Chưa cấu hình Redis REST URL/TOKEN trong Vercel Environment Variables');
  let parsed;
  try { parsed = new URL(URL_); } catch (_) { throw new Error('Redis REST URL không hợp lệ'); }
  if (parsed.protocol !== 'https:') throw new Error('Redis REST URL phải dùng HTTPS');
  const r = await fetch(parsed.toString(), {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + TOKEN, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd)
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}
const h = s => crypto.createHash('sha256').update(String(s)).digest();
const same = (a, b) => crypto.timingSafeEqual(h(a), h(b));

const ADMIN_PASSWORD = 'concac11@'; // <-- đổi mật khẩu của bạn ở đây

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const on = URL_ ? (await redis(['GET', KEY])) === '1' : false;
      return res.status(200).json({ on });
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
    body = body || {};

    const password = body.password;
    if (!password || !same(password, ADMIN_PASSWORD)) {
      return res.status(401).json({ error: 'Sai mật khẩu' });
    }

    if (typeof body.on !== 'boolean') {
      const on = URL_ ? (await redis(['GET', KEY])) === '1' : false;
      return res.status(200).json({ ok: true, on });
    }

    await redis(['SET', KEY, body.on ? '1' : '0']);
    return res.status(200).json({ ok: true, on: body.on });

  } catch (e) {
    return res.status(500).json({ error: e.message });
  }
};
