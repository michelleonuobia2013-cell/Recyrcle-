import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  getUserById,
  getUserSave,
  loginUser,
  registerUser,
  updateUserCustomization,
  upsertUserSave,
  verifySessionToken,
} from './src/server/store';
import {
  attachMultiplayerWebSocket,
  createMultiplayerRoom,
  findOrCreatePublicRoom,
  getRoomSummary,
  listPublicRooms,
} from './src/server/multiplayer';
import type { CharacterCustomization, GameSaveState, MapId } from './src/game/types';

const PORT = 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Auth middleware extracting Bearer token
  async function requireAuth(
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
  ) {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const userId = verifySessionToken(token);
    if (!userId) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const user = await getUserById(userId);
    if (!user) {
      res.status(401).json({ error: 'Session no longer valid.' });
      return;
    }
    (req as express.Request & { authUserId: string }).authUserId = userId;
    next();
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'online', timestamp: Date.now() });
  });

  app.post('/api/auth/register', async (req, res) => {
    const body = req.body as {
      username?: string;
      email?: string;
      password?: string;
      customization?: CharacterCustomization;
    };
    const result = await registerUser(
      String(body.username || ''),
      String(body.email || ''),
      String(body.password || ''),
      body.customization || {
        displayName: String(body.username || 'Evelyn'),
        coatColor: '#2c302e',
        lanternTint: '#f5d08a',
        archetype: 'sibling',
      }
    );
    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  app.post('/api/auth/login', async (req, res) => {
    const body = req.body as { identifier?: string; password?: string };
    const result = await loginUser(String(body.identifier || ''), String(body.password || ''));
    if ('error' in result) {
      res.status(401).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  app.get('/api/auth/me', requireAuth, async (req, res) => {
    const uid = (req as express.Request & { authUserId: string }).authUserId;
    const user = await getUserById(uid);
    const save = await getUserSave(uid);
    res.json({ user, hasSave: Boolean(save) });
  });

  app.put('/api/profile/customize', requireAuth, async (req, res) => {
    const uid = (req as express.Request & { authUserId: string }).authUserId;
    const updated = await updateUserCustomization(uid, req.body as CharacterCustomization);
    if (!updated) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ user: updated });
  });

  app.get('/api/save', requireAuth, async (req, res) => {
    const uid = (req as express.Request & { authUserId: string }).authUserId;
    const save = await getUserSave(uid);
    res.json({ save });
  });

  app.post('/api/save', requireAuth, async (req, res) => {
    const uid = (req as express.Request & { authUserId: string }).authUserId;
    const body = req.body as { save?: GameSaveState };
    if (!body.save || typeof body.save !== 'object' || !body.save.currentMap) {
      res.status(400).json({ error: 'Invalid save payload.' });
      return;
    }
    const saved = await upsertUserSave(uid, body.save);
    res.json({ save: saved });
  });

  app.get('/api/rooms', (_req, res) => {
    res.json({ rooms: listPublicRooms() });
  });

  app.post('/api/rooms', requireAuth, async (req, res) => {
    const uid = (req as express.Request & { authUserId: string }).authUserId;
    const user = await getUserById(uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }
    const body = req.body as { isPrivate?: boolean; mapId?: MapId };
    const room = createMultiplayerRoom(
      user.id,
      user.username,
      Boolean(body.isPrivate),
      body.mapId || 'mansion'
    );
    res.status(201).json({ room });
  });

  app.post('/api/rooms/join', requireAuth, async (req, res) => {
    const uid = (req as express.Request & { authUserId: string }).authUserId;
    const user = await getUserById(uid);
    if (!user) {
      res.status(401).json({ error: 'User not found.' });
      return;
    }
    const body = req.body as { code?: string; mode?: 'public' | 'private' };
    if (body.mode === 'public') {
      const room = findOrCreatePublicRoom(user.id, user.username);
      res.json({ room });
      return;
    }
    const code = String(body.code || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Enter a room invite code.' });
      return;
    }
    const room = getRoomSummary(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found.' });
      return;
    }
    res.json({ room });
  });

  const server = http.createServer(app);
  attachMultiplayerWebSocket(server);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`RECYRCLE server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RECYRCLE server:', err);
  process.exit(1);
});
