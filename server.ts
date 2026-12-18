import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

// Ephemeral HMAC key if SESSION_SECRET is not provided in environment
const SESSION_SIGNING_KEY =
  process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');

interface ClaimedAdminRecord {
  username: string;
  saltHex: string;
  passwordHashHex: string;
}

let claimedAdmin: ClaimedAdminRecord | null = null;

interface AttemptWindow {
  count: number;
  resetAt: number;
}
const loginAttempts = new Map<string, AttemptWindow>();

function getEnvCredentials(): { username: string; password: string } | null {
  const username = process.env.ADMIN_USERNAME?.trim();
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (username && password) {
    return { username, password };
  }
  return null;
}

function timingSafeTextEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Compare against dummy buffer of equal length to avoid timing leak
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashPasswordScrypt(password: string, saltHex: string): Promise<string> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, saltHex, 64, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey.toString('hex'));
    });
  });
}

function signToken(username: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: username,
      iat: Date.now(),
      exp: Date.now() + SESSION_TTL_MS,
    }),
    'utf8',
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

function verifyToken(token: string): { username: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  if (!payload || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', SESSION_SIGNING_KEY)
    .update(payload)
    .digest('base64url');

  if (!timingSafeTextEqual(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, 'base64url').toString('utf8'),
    ) as { sub?: unknown; exp?: unknown };
    if (
      typeof decoded.sub !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    return { username: decoded.sub };
  } catch {
    return null;
  }
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 0, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  return entry.count < 15;
}

function recordFailedAttempt(ip: string): void {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 15 * 60 * 1000 });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(ip: string): void {
  loginAttempts.delete(ip);
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/auth/status', (_req: Request, res: Response) => {
    const envCreds = getEnvCredentials();
    if (envCreds || claimedAdmin) {
      res.json({ configured: true, mode: 'login' });
      return;
    }
    res.json({ configured: false, mode: 'claim_required' });
  });

  app.post('/api/auth/claim', async (req: Request, res: Response) => {
    if (getEnvCredentials() || claimedAdmin) {
      res.status(409).json({
        error: 'Admin credentials are already configured.',
      });
      return;
    }

    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (username.length < 3 || username.length > 64) {
      res.status(400).json({
        error: 'Username must be between 3 and 64 characters.',
      });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({
        error: 'Password must be between 6 and 128 characters.',
      });
      return;
    }

    try {
      const saltHex = crypto.randomBytes(16).toString('hex');
      const passwordHashHex = await hashPasswordScrypt(password, saltHex);
      claimedAdmin = { username, saltHex, passwordHashHex };
      const token = signToken(username);
      res.status(201).json({ token, username });
    } catch {
      res.status(500).json({ error: 'Failed to configure admin credentials.' });
    }
  });

  app.post('/api/auth/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many login attempts. Please wait 15 minutes and try again.',
      });
      return;
    }

    const username =
      typeof req.body?.username === 'string' ? req.body.username.trim() : '';
    const password =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'Username and password are required.' });
      return;
    }

    const envCreds = getEnvCredentials();
    if (envCreds) {
      const userMatches = timingSafeTextEqual(
        username.toLowerCase(),
        envCreds.username.toLowerCase(),
      );
      const passMatches = timingSafeTextEqual(password, envCreds.password);
      if (userMatches && passMatches) {
        clearAttempts(clientIp);
        res.json({ token: signToken(envCreds.username), username: envCreds.username });
        return;
      }
      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    if (!claimedAdmin) {
      res.status(409).json({
        error: 'Admin account has not been set up yet.',
      });
      return;
    }

    try {
      const candidateHash = await hashPasswordScrypt(password, claimedAdmin.saltHex);
      const userMatches = timingSafeTextEqual(
        username.toLowerCase(),
        claimedAdmin.username.toLowerCase(),
      );
      const passMatches = timingSafeTextEqual(
        candidateHash,
        claimedAdmin.passwordHashHex,
      );

      if (userMatches && passMatches) {
        clearAttempts(clientIp);
        res.json({
          token: signToken(claimedAdmin.username),
          username: claimedAdmin.username,
        });
        return;
      }

      recordFailedAttempt(clientIp);
      res.status(401).json({ error: 'Invalid username or password.' });
    } catch {
      res.status(500).json({ error: 'Authentication verification failed.' });
    }
  });

  app.get('/api/auth/verify', (req: Request, res: Response) => {
    const authHeader = req.headers.authorization;
    const token =
      typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : '';
    const verified = token ? verifyToken(token) : null;
    if (!verified) {
      res.status(401).json({ authenticated: false });
      return;
    }
    res.json({ authenticated: true, username: verified.username });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PromptXo Admin server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
