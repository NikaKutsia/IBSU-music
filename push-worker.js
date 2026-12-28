// Addresses the site is served from; requests from anywhere else are refused
const ORIGINS = [
  'https://ibsu-music.ilovebatsxx.workers.dev',
  'https://nikakutsia.github.io'
];
const SITE = 'https://nikakutsia.github.io/IBSU-music/';
const PIN = '171911';

const b64 = (data) => btoa(String.fromCharCode(...new Uint8Array(data))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (s) => new TextEncoder().encode(s);
const ALG = { name: 'ECDSA', namedCurve: 'P-256' };

// Push keys are created once and kept in KV
async function keys(env) {
  let k = await env.KV.get('vapid', 'json');
  if (!k) {
    const pair = await crypto.subtle.generateKey(ALG, true, ['sign', 'verify']);
    k = {
      publicKey: b64(await crypto.subtle.exportKey('raw', pair.publicKey)),
      privateKey: await crypto.subtle.exportKey('jwk', pair.privateKey)
    };
    await env.KV.put('vapid', JSON.stringify(k));
  }
  return k;
}

const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...parts) => new Uint8Array(parts.flatMap((p) => [...new Uint8Array(p)]));
async function hkdf(salt, ikm, info, length) {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, length * 8);
}
// Web Push message encryption (RFC 8291)
async function encrypt(sub, message) {
  const curve = { name: 'ECDH', namedCurve: 'P-256' };
  const theirs = unb64(sub.keys.p256dh);
  const theirKey = await crypto.subtle.importKey('raw', theirs, curve, false, []);
  const mine = await crypto.subtle.generateKey(curve, true, ['deriveBits']);
  const myPublic = await crypto.subtle.exportKey('raw', mine.publicKey);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirKey }, mine.privateKey, 256);
  const ikm = await hkdf(unb64(sub.keys.auth), shared, join(text('WebPush: info\0'), theirs, myPublic), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, text('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, text('Content-Encoding: nonce\0'), 12);
  const sealed = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cek, join(text(message), [2]));
  return join(salt, [0, 0, 16, 0, 65], myPublic, sealed);
}

async function push(endpoint, k, body) {
  const head = b64(text(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64(text(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 43200, sub: SITE })));
  const key = await crypto.subtle.importKey('jwk', k.privateKey, ALG, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(`${head}.${claims}`));
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      TTL: '86400', Urgency: 'high', Authorization: `vapid t=${head}.${claims}.${b64(sig)}, k=${k.publicKey}`,
      ...(body && { 'Content-Encoding': 'aes128gcm' })
    },
    body
  });
}

export default {
  async fetch(request, env) {
        const origin = request.headers.get('Origin');
    const allowOrigin = ORIGINS.includes(origin) ? origin : ORIGINS[0];
    const headers = {
      'Access-Control-Allow-Origin': allowOrigin,
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin'
    };
    const reply = (data, status = 200) => new Response(JSON.stringify(data), { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { headers });
    if (!ORIGINS.includes(origin)) return reply('forbidden', 403);

    const path = new URL(request.url).pathname;

    if (path === '/key') return reply((await keys(env)).publicKey);

    const subs = (await env.KV.get('subs', 'json')) || [];
    if (path === '/subscribe' && request.method === 'POST') {
      const { pin, endpoint } = await request.json();
      if (pin !== PIN || !String(endpoint).startsWith('https://')) return reply('forbidden', 403);
      if (!subs.includes(endpoint)) await env.KV.put('subs', JSON.stringify([...subs, endpoint]));
      return reply('ok');
    }
    if (path === '/send' && request.method === 'POST') {
      const { pin, push: sub, type, when } = await request.json();
      const titles = { approved: 'Booking approved', rejected: 'Booking request declined', cancelled: 'Booking cancelled by admin' };
      if (pin !== PIN || !titles[type] || !String(sub?.endpoint).startsWith('https://')) return reply('forbidden', 403);
      const message = JSON.stringify({ title: titles[type], body: String(when).slice(0, 60) });
      const res = await push(sub.endpoint, await keys(env), await encrypt(sub, message));
      return reply({ sent: res.status });
    }
    if (path === '/notify' && request.method === 'POST') {
      const k = await keys(env);
      const results = await Promise.allSettled(subs.map((e) => push(e, k)));
      const alive = subs.filter((e, i) => ![404, 410].includes(results[i].value?.status));
      if (alive.length !== subs.length) await env.KV.put('subs', JSON.stringify(alive));
      return reply({ sent: results.map((r) => r.value?.status || 'failed') });
    }
    return reply('not found', 404);
  }
};
