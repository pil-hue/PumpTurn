const enc = new TextEncoder()
const dec = new TextDecoder()
const COOKIE = 'pumpturn_session'
const ITERATIONS = 100000
const SESSION_TTL_SEC = 30 * 86400

const toHex = buf => Array.from(new Uint8Array(buf), b => b.toString(16).padStart(2, '0')).join('')
const fromHex = hex => new Uint8Array(hex.match(/.{2}/g).map(h => parseInt(h, 16)))

function toB64Url(bytes) {
 return btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromB64Url(str) {
 const pad = str.length % 4 ? '='.repeat(4 - (str.length % 4)) : ''
 return Uint8Array.from(atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad), c => c.charCodeAt(0))
}

async function pbkdf2(password, salt) {
 const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
 return crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, key, 256)
}

export async function hashPassword(password) {
 const salt = crypto.getRandomValues(new Uint8Array(16))
 const bits = await pbkdf2(password, salt)
 return `pbkdf2_sha256$${ITERATIONS}$${toHex(salt)}$${toHex(bits)}`
}

export async function verifyPassword(password, stored) {
 const parts = String(stored || '').split('$')
 if (parts.length !== 4 || parts[0] !== 'pbkdf2_sha256') return false
 const salt = fromHex(parts[2])
 const expected = fromHex(parts[3])
 const actual = new Uint8Array(await pbkdf2(password, salt))
 if (actual.length !== expected.length) return false
 let diff = 0
 for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i]
 return diff === 0
}

async function hmacKey(secret) {
 return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify'])
}

export async function signSession(userId, secret) {
 const payload = toB64Url(enc.encode(JSON.stringify({ sub: userId, exp: Date.now() + SESSION_TTL_SEC * 1000 })))
 const key = await hmacKey(secret)
 const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload))
 return `${payload}.${toB64Url(sig)}`
}

export async function verifySession(cookieHeader, secret) {
 if (!cookieHeader || !secret) return null
 const pair = cookieHeader.split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='))
 if (!pair) return null
 const token = pair.slice(COOKIE.length + 1)
 const dot = token.indexOf('.')
 if (dot <= 0) return null
 const payload = token.slice(0, dot)
 const sig = token.slice(dot + 1)
 try {
  const key = await hmacKey(secret)
  const ok = await crypto.subtle.verify('HMAC', key, fromB64Url(sig), enc.encode(payload))
  if (!ok) return null
  const data = JSON.parse(dec.decode(fromB64Url(payload)))
  if (!data?.sub || typeof data.exp !== 'number' || data.exp <= Date.now()) return null
  return data.sub
 } catch {
  return null
 }
}

function sessionCookie(value, req, maxAge = SESSION_TTL_SEC) {
 const isHttps = new URL(req.url).protocol === 'https:'
 return `${COOKIE}=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${isHttps ? '; Secure' : ''}`
}

export async function authenticate(req, env) {
 const secret = env?.AUTH_SECRET
 const prod = env?.ENVIRONMENT === 'production'
 if (secret) {
  const user = await verifySession(req.headers.get('cookie'), secret)
  if (user) return { user, mode: 'cookie' }
  if (!prod) {
   const headerUser = req.headers.get('oai-authenticated-user-id')
   if (headerUser) return { user: headerUser, mode: 'header' }
  }
  return { user: null, mode: 'cookie' }
 }
 if (prod) return { user: null, misconfigured: true }
 const headerUser = req.headers.get('oai-authenticated-user-id')
 return { user: headerUser || null, mode: 'header' }
}

const json = (obj, status = 200, headers = {}) =>
 Response.json(obj, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

export async function handleAuth(req, db, env) {
 const url = new URL(req.url)
 const path = url.pathname

 if (path === '/api/auth/me') {
  if (req.method !== 'GET') return json({ error: 'Method not allowed' }, 405)
  const auth = await authenticate(req, env)
  if (auth.misconfigured) return json({ error: 'Server authentication is not configured.' }, 500)
  if (!auth.user) return json({ authenticated: false }, 401)
  return json({ authenticated: true, userId: auth.user, mode: auth.mode })
 }

 if (path === '/api/auth/logout') {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  return json({ ok: true }, 200, { 'Set-Cookie': sessionCookie('', req, 0) })
 }

 if (path === '/api/auth/register' || path === '/api/auth/login') {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  if (!env?.AUTH_SECRET) return json({ error: 'Server authentication is not configured.' }, 500)
  if (!req.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'Expected JSON' }, 415)
  let body
  try {
   const raw = await req.text()
   if (raw.length > 2048) return json({ error: 'Request too large' }, 413)
   body = JSON.parse(raw)
  } catch {
   return json({ error: 'Invalid request' }, 400)
  }
  const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : ''
  const password = typeof body?.password === 'string' ? body.password : ''
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
   return json({ error: 'Username must be 3-40 characters (letters, numbers, ., _, -).' }, 400)
  }
  if (password.length < 8 || password.length > 128) {
   return json({ error: 'Password must be 8-128 characters.' }, 400)
  }

  if (path === '/api/auth/register') {
   const existing = await db.prepare('SELECT id FROM users WHERE username=?').bind(username).first()
   if (existing) return json({ error: 'Username already registered.' }, 409)
   const id = crypto.randomUUID()
   const hash = await hashPassword(password)
   await db.prepare('INSERT INTO users (id,username,password_hash) VALUES (?,?,?)').bind(id, username, hash).run()
   const token = await signSession(id, env.AUTH_SECRET)
   return json({ ok: true, user: { id, username } }, 201, { 'Set-Cookie': sessionCookie(token, req) })
  }

  const row = await db.prepare('SELECT id,username,password_hash FROM users WHERE username=?').bind(username).first()
  if (!row || !(await verifyPassword(password, row.password_hash))) {
   return json({ error: 'Invalid username or password.' }, 401)
  }
  const token = await signSession(row.id, env.AUTH_SECRET)
  return json({ ok: true, user: { id: row.id, username: row.username } }, 200, { 'Set-Cookie': sessionCookie(token, req) })
 }

 return json({ error: 'Not found' }, 404)
}
