export interface Env {
  ADMIN_PASSWORD?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string; // e.g. "hijosamaa/Eric-houvenagel-art"
  GITHUB_BRANCH?: string; // e.g. "main" or "refonte-v2"
  SESSION_SECRET?: string; // optional dedicated HMAC secret (falls back to derived password hash)
}

export interface CFContext {
  request: Request;
  env: Env;
}

const COOKIE_NAME = 'eha_admin_session';
const SESSION_TTL_SEC = 60 * 60 * 24 * 14; // 14 days
const GITHUB_API = 'https://api.github.com';

export function json(data: unknown, init?: ResponseInit): Response {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json; charset=utf-8');
  }
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify(data), { ...init, headers });
}

export function isConfigured(env: Env): boolean {
  return Boolean(
    env.ADMIN_PASSWORD?.trim() &&
      env.GITHUB_TOKEN?.trim() &&
      env.GITHUB_REPO?.trim() &&
      env.GITHUB_REPO.includes('/'),
  );
}

export function getBranch(env: Env): string {
  return (env.GITHUB_BRANCH ?? 'main').trim() || 'main';
}

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array<ArrayBuffer> {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + pad;
  const bin = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function utf8(str: string): Uint8Array<ArrayBuffer> {
  const encoded = new TextEncoder().encode(str);
  const copy = new Uint8Array(new ArrayBuffer(encoded.byteLength));
  copy.set(encoded);
  return copy;
}

export function timingSafeEqual(a: string, b: string): boolean {
  const ab = utf8(a);
  const bb = utf8(b);
  const len = Math.max(ab.length, bb.length);
  let diff = ab.length ^ bb.length;
  for (let i = 0; i < len; i++) {
    diff |= (ab[i] ?? 0) ^ (bb[i] ?? 0);
  }
  return diff === 0;
}

async function getSigningKey(env: Env): Promise<CryptoKey> {
  const raw = env.SESSION_SECRET?.trim() || `eha-v1:${env.ADMIN_PASSWORD?.trim() ?? ''}`;
  const hash = await crypto.subtle.digest('SHA-256', utf8(raw));
  return crypto.subtle.importKey(
    'raw',
    hash,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function createSessionCookie(env: Env, request: Request): Promise<string> {
  const exp = Math.floor(Date.now() / 1000) + SESSION_TTL_SEC;
  const payload = toBase64Url(utf8(JSON.stringify({ exp, v: 1 })));
  const key = await getSigningKey(env);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', key, utf8(payload)));
  const token = `${payload}.${toBase64Url(sig)}`;
  const isHttps = new URL(request.url).protocol === 'https:';
  return [
    `${COOKIE_NAME}=${token}`,
    `Max-Age=${SESSION_TTL_SEC}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    isHttps ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

export function clearSessionCookie(request: Request): string {
  const isHttps = new URL(request.url).protocol === 'https:';
  return [
    `${COOKIE_NAME}=`,
    'Max-Age=0',
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
    isHttps ? 'Secure' : '',
  ]
    .filter(Boolean)
    .join('; ');
}

function getCookieValue(request: Request, name: string): string | null {
  const header = request.headers.get('Cookie');
  if (!header) return null;
  for (const part of header.split(';')) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name) return rest.join('=');
  }
  return null;
}

export async function isAuthenticated(request: Request, env: Env): Promise<boolean> {
  if (!isConfigured(env)) return false;
  const token = getCookieValue(request, COOKIE_NAME);
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, sigB64] = parts;
  try {
    const key = await getSigningKey(env);
    const ok = await crypto.subtle.verify('HMAC', key, fromBase64Url(sigB64), utf8(payload));
    if (!ok) return false;
    const data = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as { exp?: number };
    return typeof data.exp === 'number' && data.exp > Math.floor(Date.now() / 1000);
  } catch {
    return false;
  }
}

export async function githubFetch(
  env: Env,
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const repo = env.GITHUB_REPO!.trim();
  const headers = new Headers(init?.headers);
  headers.set('Authorization', `Bearer ${env.GITHUB_TOKEN!.trim()}`);
  headers.set('Accept', 'application/vnd.github+json');
  headers.set('X-GitHub-Api-Version', '2022-11-28');
  headers.set('User-Agent', 'eric-houvenagel-art-admin');
  if (init?.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(`${GITHUB_API}/repos/${repo}${path}`, { ...init, headers });
}

export function decodeGitHubBase64Utf8(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const bin = atob(clean);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

export function encodeUtf8ToBase64(text: string): string {
  const bytes = utf8(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

export function sanitizeId(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}
