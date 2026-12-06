import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { CharacterCustomization, GameSaveState, UserProfile } from '../game/types';

export interface StoredUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  customization: CharacterCustomization;
  createdAt: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  saves: Record<string, GameSaveState>;
}

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'recyrcle-db.json');

// Session signing secret kept strictly in process memory or env var (never hardcoded or exposed)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

let dbCache: DatabaseSchema | null = null;
let writeQueue: Promise<void> = Promise.resolve();

async function ensureDbLoaded(): Promise<DatabaseSchema> {
  if (dbCache) return dbCache;
  try {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    dbCache = {
      users: Array.isArray(parsed.users) ? parsed.users : [],
      saves: parsed.saves && typeof parsed.saves === 'object' ? parsed.saves : {},
    };
  } catch {
    dbCache = { users: [], saves: {} };
    await persistDb(dbCache);
  }
  return dbCache;
}

async function persistDb(data: DatabaseSchema): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmpPath = `${DB_PATH}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
    await fs.rename(tmpPath, DB_PATH);
  });
  return writeQueue;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const target = Buffer.from(hashHex, 'hex');
  if (derived.length !== target.length) return false;
  return crypto.timingSafeEqual(derived, target);
}

export function createSessionToken(userId: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): string | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8')) as {
      uid: string;
      exp: number;
    };
    if (!data.uid || typeof data.exp !== 'number' || Date.now() > data.exp) {
      return null;
    }
    return data.uid;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    customization: user.customization,
    createdAt: user.createdAt,
  };
}

export async function registerUser(
  username: string,
  email: string,
  password: string,
  customization: CharacterCustomization
): Promise<{ user: UserProfile; token: string } | { error: string }> {
  const db = await ensureDbLoaded();
  const cleanEmail = email.trim().toLowerCase();
  const cleanUser = username.trim();

  if (cleanUser.length < 2 || cleanUser.length > 24) {
    return { error: 'Username must be between 2 and 24 characters.' };
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    return { error: 'Please enter a valid email address.' };
  }
  if (password.length < 6) {
    return { error: 'Password must be at least 6 characters.' };
  }

  const existing = db.users.find(
    (u) => u.email === cleanEmail || u.username.toLowerCase() === cleanUser.toLowerCase()
  );
  if (existing) {
    return { error: 'An account with that email or username already exists.' };
  }

  const newUser: StoredUser = {
    id: crypto.randomUUID(),
    username: cleanUser,
    email: cleanEmail,
    passwordHash: hashPassword(password),
    customization: {
      displayName: customization.displayName?.slice(0, 24) || cleanUser,
      coatColor: customization.coatColor || '#2c302e',
      lanternTint: customization.lanternTint || '#f5d08a',
      archetype: customization.archetype || 'sibling',
    },
    createdAt: new Date().toISOString(),
  };

  db.users.push(newUser);
  await persistDb(db);
  return { user: sanitizeUser(newUser), token: createSessionToken(newUser.id) };
}

export async function loginUser(
  identifier: string,
  password: string
): Promise<{ user: UserProfile; token: string } | { error: string }> {
  const db = await ensureDbLoaded();
  const clean = identifier.trim().toLowerCase();
  const user = db.users.find(
    (u) => u.email === clean || u.username.toLowerCase() === clean
  );
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return { error: 'Invalid credentials.' };
  }
  return { user: sanitizeUser(user), token: createSessionToken(user.id) };
}

export async function getUserById(userId: string): Promise<UserProfile | null> {
  const db = await ensureDbLoaded();
  const user = db.users.find((u) => u.id === userId);
  return user ? sanitizeUser(user) : null;
}

export async function updateUserCustomization(
  userId: string,
  customization: CharacterCustomization
): Promise<UserProfile | null> {
  const db = await ensureDbLoaded();
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  user.customization = {
    displayName: (customization.displayName || user.username).trim().slice(0, 24),
    coatColor: /^#[0-9a-fA-F]{6}$/.test(customization.coatColor)
      ? customization.coatColor
      : user.customization.coatColor,
    lanternTint: /^#[0-9a-fA-F]{6}$/.test(customization.lanternTint)
      ? customization.lanternTint
      : user.customization.lanternTint,
    archetype: ['investigator', 'archivist', 'sibling'].includes(customization.archetype)
      ? customization.archetype
      : user.customization.archetype,
  };
  await persistDb(db);
  return sanitizeUser(user);
}

export async function getUserSave(userId: string): Promise<GameSaveState | null> {
  const db = await ensureDbLoaded();
  return db.saves[userId] || null;
}

export async function upsertUserSave(userId: string, save: GameSaveState): Promise<GameSaveState> {
  const db = await ensureDbLoaded();
  const stamped: GameSaveState = {
    ...save,
    updatedAt: new Date().toISOString(),
  };
  db.saves[userId] = stamped;
  await persistDb(db);
  return stamped;
}
