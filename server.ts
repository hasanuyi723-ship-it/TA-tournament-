import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { execFileSync } from 'child_process';
import { GoogleGenAI } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import type {
  AdminConfig,
  AppValueStats,
  LeaderboardData,
  LeaderboardEntry,
  MatchItem,
  MatchResult,
  NotificationItem,
  SmsTransactionRecord,
  StoryboardSlide,
  Transaction,
  User,
} from './src/types.ts';

interface StoredUser extends User {
  passwordHash: string;
}

interface DatabaseSchema {
  users: StoredUser[];
  matches: MatchItem[];
  results: MatchResult[];
  transactionsByUser: Record<string, Transaction[]>;
  notificationsByUser: Record<string, NotificationItem[]>;
  adminConfig: AdminConfig;
  categoryRules?: Record<string, { rulesBn: string[]; rulesEn: string[] }>;
  smsTransactions: SmsTransactionRecord[];
  smsWebhookSecret: string;
}

const DB_FILE = '/tmp/ta_tour_db_v2.json';
const MEDIA_DIR = '/tmp/ta_tour_media';
const WELCOME_AUDIO_FILE = '/tmp/ta_tour_welcome_bn_v1.wav';
const ADMIN_USERNAME = (process.env.ADMIN_EMAIL || 'Admin7890').trim();
const ENV_SMS_WEBHOOK_SECRET = (process.env.SMS_WEBHOOK_SECRET || '').trim();
const FIREBASE_BOOTSTRAP_ADMIN_EMAIL = 'wwjubayero90@gmail.com';
const DEFAULT_ADMIN_SCRYPT =
  'c111a98f49221ad3112d6650b9e1acc9:85f8c22066c6d0218b10cb4162eedd16b2dfd11e17f904c82be12ed033886c8d0aa87f5479485bbe20f549f9cb58595b8c9a4ec425fb688bc3d4b4944c48da29';

let firebaseWebApiKey = '';
try {
  const fbCfgPath = path.resolve('firebase-applet-config.json');
  if (fs.existsSync(fbCfgPath)) {
    const fbCfg = JSON.parse(fs.readFileSync(fbCfgPath, 'utf-8')) as { apiKey?: string };
    firebaseWebApiKey = String(fbCfg.apiKey || '').trim();
  }
} catch {
  firebaseWebApiKey = '';
}

async function verifyFirebaseIdToken(
  idToken: string,
): Promise<{ uid: string; email: string; emailVerified: boolean } | null> {
  if (!idToken || !firebaseWebApiKey) return null;
  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseWebApiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return {
      uid: String(u.localId),
      email: String(u.email || ''),
      emailVerified: Boolean(u.emailVerified),
    };
  } catch {
    return null;
  }
}

function safeCompareSecret(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

const smsClaimRollbacks = new Map<string, { trxId: string; uid: string; expiresAt: number }>();

const DEFAULT_WELCOME_NOTICE =
  'অযথা ভয়েস অন করে চিল্লাচিল্লি বা বিশৃঙ্খলা করবেন না। এটি টুর্নামেন্টের পরিবেশ নষ্ট করে।\n\n🎥 ৬. ভিডিও রেকর্ড (Screen Record) বাধ্যতামূলক: ✔️\n⏩ আইডি-পাসওয়ার্ড নেওয়া থেকে শুরু করে ম্যাচ স্টার্ট হওয়া পর্যন্ত পুরো সময়টা ভিডিও করে রাখবেন। ভিডিও প্রুফ ছাড়া কোনো প্রকার রিফান্ড (Refund) দাবি করলে তা গ্রহণযোগ্য হবে না।\n\n✨ সবার জন্য শুভকামনা রইলো! নিয়ম মেনে খেলুন এবং জয়ী হোন। ✨';

const DEFAULT_STORYBOARD_SLIDES: StoryboardSlide[] = [
  {
    id: 'stage',
    image: '/assets/aistudio/story-stage_bd0ea06e.png',
    tagBn: 'লাইভ চ্যাম্পিয়নশিপ এরিনা',
    tagEn: 'LIVE ESPORTS ARENA',
    titleBn: 'সকাল থেকে রাত পর্যন্ত নন-স্টপ BR ও CS কাস্টম ম্যাচ খেলুন',
    titleEn: 'Compete Live All Day in Official Custom BR & Clash Squad Arenas',
    ctaBn: 'ম্যাচ দেখুন',
    ctaEn: 'Explore Matches',
    action: 'br',
  },
  {
    id: 'duel',
    image: '/assets/aistudio/story-duel_4c890335.png',
    tagBn: '১ এইচপি ও ওয়ান-ট্যাপ ডুয়েল',
    tagEn: '1 HP & ONE-TAP SHOWDOWN',
    titleBn: 'নতুন ১ এইচপি ও লোন উলফ ১ভি১ মোডে প্রতিপক্ষকে চ্যালেঞ্জ করুন',
    titleEn: 'Challenge Rivals in High-Stakes 1 HP & Lone Wolf 1v1 Duels',
    ctaBn: '১ এইচপি খেলুন',
    ctaEn: 'Play 1 HP Mode',
    action: 'one_hp',
  },
  {
    id: 'trophy',
    image: '/assets/aistudio/story-trophy_1564ff24.png',
    tagBn: 'বড় প্রাইজপুল ও ইনস্ট্যান্ট পেআউট',
    tagEn: 'INSTANT BKASH & NAGAD PAYOUT',
    titleBn: 'ম্যাচ জিতেই ৩০ মিনিটে সরাসরি উইনিং ব্যালেন্সে পুরস্কার বুঝে নিন',
    titleEn: 'Win Cash Prize Pools & Withdraw Fast via bKash or Nagad',
    ctaBn: 'ওয়ালেট দেখুন',
    ctaEn: 'Open Wallet',
    action: 'wallet',
  },
  {
    id: 'squad',
    image: '/assets/aistudio/story-squad_ca3e231c.png',
    tagBn: 'টিম ভিক্টরি ও প্রো লিগ',
    tagEn: 'SQUAD PRO LEAGUE',
    titleBn: 'আপনার স্কোয়াড নিয়ে নামুন ২,৫০০ টাকা প্রাইজপুলের মেগা টুর্নামেন্টে',
    titleEn: 'Bring Your 4-Player Squad & Claim the ৳2,500 Pro League Crown',
    ctaBn: 'টেলিগ্রাম চ্যানেল',
    ctaEn: 'Join Community',
    action: 'telegram',
  },
];

const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  supportWhatsapp: '01965332694',
  supportName: 'TA TOUR Official Support',
  depositNumbers: {
    bkash: '01700924810',
    nagad: '01700924810',
    rocket: '017009248105',
  },
  minDeposit: 10,
  minWithdraw: 100,
  welcomeNotice: DEFAULT_WELCOME_NOTICE,
  tutorialVideos: {
    addMoney: '',
    joinMatch: '',
    withdraw: '',
  },
  storyboardSlides: DEFAULT_STORYBOARD_SLIDES,
};

let welcomeAudioCache: Buffer | null = null;
let welcomeAudioInFlight: Promise<Buffer> | null = null;

async function generateWelcomeAudioWav(): Promise<Buffer> {
  if (welcomeAudioCache) return welcomeAudioCache;
  if (fs.existsSync(WELCOME_AUDIO_FILE)) {
    welcomeAudioCache = fs.readFileSync(WELCOME_AUDIO_FILE);
    return welcomeAudioCache;
  }

  if (welcomeAudioInFlight) return welcomeAudioInFlight;

  welcomeAudioInFlight = (async () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      throw new Error('GEMINI_API_KEY is not configured.');
    }

    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: 'টা টুর্নামেন্ট অ্যাপে আপনাকে স্বাগতম! ফেয়ার গেম খেলুন এবং জিতে নিন দারুণ সব পুরস্কার।',
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Zephyr' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('No audio returned from Gemini TTS.');
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    welcomeAudioCache = wavBuffer;
    try {
      fs.writeFileSync(WELCOME_AUDIO_FILE, wavBuffer);
    } catch {
      // ignore disk write issues; memory cache remains valid
    }
    return wavBuffer;
  })();

  try {
    return await welcomeAudioInFlight;
  } finally {
    welcomeAudioInFlight = null;
  }
}

function hashPassword(pw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pw, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(pw: string, storedHash: string): boolean {
  if (!storedHash) return false;
  if (storedHash.includes(':')) {
    const [salt, expectedHex] = storedHash.split(':');
    if (!salt || !expectedHex) return false;
    const derived = crypto.scryptSync(pw, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  }
  // Legacy 64-char sha256 digest support for existing test accounts
  const sha = crypto.createHash('sha256').update(pw).digest('hex');
  return sha.length === storedHash.length && crypto.timingSafeEqual(Buffer.from(sha), Buffer.from(storedHash));
}

const COMMON_BR_RULES_BN = [
  '১. ম্যাচ শুরু হওয়ার ৫ মিনিট আগে Room ID ও Password দেওয়া হবে।',
  '২. কোনো ধরনের হ্যাক, স্ক্রিপ্ট বা প্যানেল ব্যবহার করলে আইডি সাথে সাথে ব্যান করা হবে এবং রিফান্ড দেয়া হবে না।',
  '৩. টিমআপ (Team-up) সম্পূর্ণ নিষিদ্ধ। প্রমাণ পেলে রিওয়ার্ড বাতিল হবে।',
  '৪. আইডি-পাসওয়ার্ড নেওয়া থেকে ম্যাচ স্টার্ট হওয়া পর্যন্ত Screen Record বাধ্যতামূলক।',
  '৫. ম্যাচ শুরু হওয়ার পর কিক হলে বা নেট সমস্যার জন্য রিফান্ড দেয়া হবে না।',
];

const COMMON_BR_RULES_EN = [
  '1. Custom Room ID & Password will be revealed 2–4 minutes before match start.',
  '2. Any hack, panel, script, or third-party tool results in an instant permanent ban without refund.',
  '3. Teaming up in Solo/Duo matches is strictly prohibited; prize will be forfeited.',
  '4. Full screen recording from Room ID entry until match start is mandatory for any dispute.',
  '5. Minimum Level 35+ Free Fire account required to participate.',
];

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function createSeedData(): DatabaseSchema {
  const today = todayIsoDate();

  const adminUser: StoredUser = {
    id: `user_adm_${crypto.randomBytes(8).toString('hex')}`,
    zvyId: '#000001',
    username: ADMIN_USERNAME,
    email: ADMIN_USERNAME,
    phone: '01965332694',
    balance: 0,
    depositedBalance: 0,
    winningBalance: 0,
    matchesPlayed: 0,
    totalKills: 0,
    totalWon: 0,
    dailyWithdrawsUsed: 0,
    lastWithdrawDate: today,
    isAdmin: true,
    passwordHash: process.env.ADMIN_PASSWORD ? hashPassword(process.env.ADMIN_PASSWORD) : DEFAULT_ADMIN_SCRYPT,
  };

  return {
    users: [adminUser],
    matches: [],
    results: [],
    transactionsByUser: {
      [adminUser.id]: [],
    },
    notificationsByUser: {
      [adminUser.id]: [
        {
          id: 'n_admin_1',
          category: 'app',
          title: 'TA TOUR 24/7 Live Server Active',
          body: 'সব কিছু নতুন করে রিসেট করা হয়েছে। #1 Create Match থেকে নতুন ম্যাচ তৈরি করুন ও অ্যাডমিন প্যানেল পরিচালনা করুন।',
          timeAgo: 'Just now',
          read: false,
        },
      ],
    },
    adminConfig: { ...DEFAULT_ADMIN_CONFIG },
    categoryRules: {},
    smsTransactions: [],
    smsWebhookSecret: `tatour_wh_${crypto.randomBytes(14).toString('hex')}`,
  };
}

function normalizeUser(u: StoredUser & { topupBalance?: number; lastSpinDate?: string }): StoredUser {
  const today = todayIsoDate();
  const deposited = Number.isFinite(u.depositedBalance) ? u.depositedBalance : Math.max(0, u.balance || 0);
  const winning = Number.isFinite(u.winningBalance) ? u.winningBalance : 0;
  const isNewDay = u.lastWithdrawDate !== today;
  const withdrawsUsed = isNewDay ? 0 : Number.isFinite(u.dailyWithdrawsUsed) ? u.dailyWithdrawsUsed : 0;
  // Preserve explicit admin flag (so Admin #16 credential updates remain admin while revoking old login)
  const isExclusiveAdmin = Boolean(u.isAdmin);

  return {
    id: u.id,
    zvyId: u.zvyId,
    username: u.username,
    email: u.email,
    phone: u.phone,
    depositedBalance: deposited,
    winningBalance: winning,
    balance: deposited + winning,
    matchesPlayed: Number.isFinite(u.matchesPlayed) ? u.matchesPlayed : 0,
    totalKills: Number.isFinite(u.totalKills) ? u.totalKills : 0,
    totalWon: Number.isFinite(u.totalWon) ? u.totalWon : 0,
    dailyWithdrawsUsed: withdrawsUsed,
    lastWithdrawDate: today,
    avatarUrl: u.avatarUrl,
    isAdmin: isExclusiveAdmin,
    banned: Boolean(u.banned),
    banReason: u.banReason ? String(u.banReason) : undefined,
    passwordHash: u.passwordHash,
  };
}

function normalizeAdminConfig(raw?: Partial<AdminConfig> | null): AdminConfig {
  const supportName =
    raw?.supportName === 'ZVY TOUR Official Support' || raw?.supportName === 'TA TOURNAMENT Official Support'
      ? 'TA TOUR Official Support'
      : raw?.supportName || DEFAULT_ADMIN_CONFIG.supportName;

  return {
    supportWhatsapp: raw?.supportWhatsapp || DEFAULT_ADMIN_CONFIG.supportWhatsapp,
    supportName,
    depositNumbers: {
      bkash: raw?.depositNumbers?.bkash || DEFAULT_ADMIN_CONFIG.depositNumbers!.bkash,
      nagad: raw?.depositNumbers?.nagad || DEFAULT_ADMIN_CONFIG.depositNumbers!.nagad,
      rocket: raw?.depositNumbers?.rocket || DEFAULT_ADMIN_CONFIG.depositNumbers!.rocket,
    },
    minDeposit: Number(raw?.minDeposit) >= 1 ? Number(raw?.minDeposit) : DEFAULT_ADMIN_CONFIG.minDeposit,
    minWithdraw: Number(raw?.minWithdraw) >= 1 ? Number(raw?.minWithdraw) : DEFAULT_ADMIN_CONFIG.minWithdraw,
    welcomeNotice:
      typeof raw?.welcomeNotice === 'string' && raw.welcomeNotice.trim().length > 0
        ? raw.welcomeNotice
        : DEFAULT_WELCOME_NOTICE,
    tutorialVideos: {
      addMoney: raw?.tutorialVideos?.addMoney || '',
      joinMatch: raw?.tutorialVideos?.joinMatch || '',
      withdraw: raw?.tutorialVideos?.withdraw || '',
    },
    storyboardSlides:
      Array.isArray(raw?.storyboardSlides) && raw.storyboardSlides.length > 0
        ? raw.storyboardSlides
        : DEFAULT_STORYBOARD_SLIDES,
  };
}

function loadDb(): DatabaseSchema {
  const seed = createSeedData();
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as DatabaseSchema;
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.matches)) {
        const normalizedUsers = parsed.users.map(normalizeUser);
        const hasAnyAdmin = normalizedUsers.some((u) => u.isAdmin === true);
        const seedAdmin = seed.users.find((u) => u.isAdmin);
        if (!hasAnyAdmin && seedAdmin) {
          normalizedUsers.push(seedAdmin);
        }

        const loaded: DatabaseSchema = {
          users: normalizedUsers,
          matches: parsed.matches,
          results: Array.isArray(parsed.results) ? parsed.results : [],
          transactionsByUser: parsed.transactionsByUser || {},
          notificationsByUser: parsed.notificationsByUser || {},
          adminConfig: normalizeAdminConfig(parsed.adminConfig),
          categoryRules: parsed.categoryRules || {},
          smsTransactions: Array.isArray(parsed.smsTransactions) ? parsed.smsTransactions : [],
          smsWebhookSecret: ENV_SMS_WEBHOOK_SECRET || parsed.smsWebhookSecret || seed.smsWebhookSecret,
        };
        if (!hasAnyAdmin) {
          saveDb(loaded);
        }
        return loaded;
      }
    }
  } catch {
    // fallback to seed
  }
  saveDb(seed);
  return seed;
}

const sseClients = new Set<express.Response>();

function broadcastDbChange(extra?: Record<string, unknown>) {
  const payload = `data: ${JSON.stringify({ updatedAt: Date.now(), ...(extra || {}) })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

function saveDb(db: DatabaseSchema, extraEvent?: Record<string, unknown>) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
    broadcastDbChange(extraEvent);
  } catch (err) {
    console.error('Failed to persist TA TOUR database:', err);
  }
}

function sanitizeUser(u: StoredUser): User {
  const normalized = normalizeUser(u);
  const { passwordHash: _ignored, ...safe } = normalized;
  return safe;
}

function buildLeaderboard(
  users: StoredUser[],
  transactionsByUser: Record<string, Transaction[]>,
): LeaderboardData {
  const realPlayers = users.filter((u) => !u.isAdmin && !u.banned);
  const nowMs = Date.now();
  const weekCutoff = nowMs - 7 * 24 * 60 * 60 * 1000;
  const monthCutoff = nowMs - 30 * 24 * 60 * 60 * 1000;

  const computePeriod = (cutoffMs: number | null): LeaderboardEntry[] => {
    const entries: Omit<LeaderboardEntry, 'rank'>[] = [];
    for (const u of realPlayers) {
      let earnings = 0;
      if (cutoffMs === null) {
        earnings = Math.max(0, Number(u.totalWon) || 0);
      } else {
        const txs = transactionsByUser[u.id] || [];
        for (const tx of txs) {
          if (tx.type === 'winning' && tx.status === 'completed' && tx.amount > 0) {
            const ts = new Date(tx.createdAt).getTime();
            if (Number.isFinite(ts) && ts >= cutoffMs) {
              earnings += tx.amount;
            }
          }
        }
      }
      if (earnings > 0) {
        entries.push({
          userId: u.id,
          username: u.username,
          matchesPlayed: u.matchesPlayed,
          earnings,
          avatarUrl: u.avatarUrl,
        });
      }
    }

    return entries
      .sort((a, b) => b.earnings - a.earnings || b.matchesPlayed - a.matchesPlayed)
      .slice(0, 50)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  };

  return {
    weekly: computePeriod(weekCutoff),
    monthly: computePeriod(monthCutoff),
    allTime: computePeriod(null),
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));
  app.use(express.text({ type: 'text/*', limit: '2mb' }));

  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
  app.use('/api/media', express.static(MEDIA_DIR));

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Live SSE update stream for cross-device refresh
  app.get('/api/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write('event: connected\ndata: ok\n\n');
    sseClients.add(res);
    const keepAlive = setInterval(() => {
      try {
        res.write(': ping\n\n');
      } catch {
        clearInterval(keepAlive);
        sseClients.delete(res);
      }
    }, 25000);
    req.on('close', () => {
      clearInterval(keepAlive);
      sseClients.delete(res);
    });
  });

  // Welcome Voice Audio (Gemini TTS ~5s WAV)
  app.get('/api/welcome-audio', async (_req, res) => {
    try {
      const wavBuffer = await generateWelcomeAudioWav();
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(wavBuffer);
    } catch (err) {
      console.error('Welcome audio TTS error:', err);
      res.status(503).json({
        error: err instanceof Error ? err.message : 'Unable to generate welcome voice audio.',
      });
    }
  });

  // Get state
  app.get('/api/state', (req, res) => {
    const db = loadDb();
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const foundUser = db.users.find((u) => u.id === userId) || null;

    res.json({
      user: foundUser ? sanitizeUser(foundUser) : null,
      matches: db.matches,
      results: db.results,
      transactions: foundUser ? db.transactionsByUser[foundUser.id] || [] : [],
      notifications: foundUser ? db.notificationsByUser[foundUser.id] || [] : [],
      leaderboard: buildLeaderboard(db.users, db.transactionsByUser),
      adminConfig: db.adminConfig,
    });
  });

  const requireAdmin = (req: express.Request, res: express.Response): { db: DatabaseSchema; admin: StoredUser } | null => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const db = loadDb();
    const caller = db.users.find((u) => u.id === userId);
    if (!caller || !caller.isAdmin) {
      res.status(403).json({ error: 'Admin access required.' });
      return null;
    }
    return { db, admin: caller };
  };

  const verifyAdminRequest = async (req: express.Request): Promise<{ db: DatabaseSchema; isAdmin: boolean }> => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const db = loadDb();
    const caller = db.users.find((u) => u.id === userId);
    if (caller?.isAdmin) {
      return { db, isAdmin: true };
    }
    const authHeader = String(req.headers['authorization'] || '').trim();
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    if (token) {
      const fbUser = await verifyFirebaseIdToken(token);
      if (fbUser && fbUser.emailVerified && fbUser.email.toLowerCase() === FIREBASE_BOOTSTRAP_ADMIN_EMAIL) {
        return { db, isAdmin: true };
      }
    }
    return { db, isAdmin: false };
  };

  const findUserByIdentifier = (db: DatabaseSchema, identifier: string): number => {
    const needle = String(identifier || '').trim().toLowerCase();
    if (!needle) return -1;
    const stripped = needle.replace(/^#/, '');
    return db.users.findIndex(
      (u) =>
        u.id.toLowerCase() === needle ||
        u.zvyId.toLowerCase() === needle ||
        u.zvyId.toLowerCase().replace(/^#/, '') === stripped ||
        u.username.toLowerCase() === needle ||
        u.email.toLowerCase() === needle,
    );
  };

  const pushUserNotification = (
    db: DatabaseSchema,
    userId: string,
    title: string,
    body: string,
    category: NotificationItem['category'] = 'yours',
  ) => {
    db.notificationsByUser[userId] = [
      {
        id: `n_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        category,
        title,
        body,
        timeAgo: 'Just now',
        read: false,
      },
      ...(db.notificationsByUser[userId] || []),
    ];
  };

  const computeAppValue = (db: DatabaseSchema): AppValueStats => {
    const todayPrefix = todayIsoDate();
    let todayDepositTotal = 0;
    let todayDepositCount = 0;
    let totalDepositAllTime = 0;
    let totalWithdrawCompleted = 0;

    for (const txs of Object.values(db.transactionsByUser)) {
      for (const tx of txs) {
        if ((tx.type === 'deposit' || tx.type === 'refund') && tx.status === 'completed' && tx.amount > 0) {
          totalDepositAllTime += tx.amount;
          if (String(tx.createdAt || '').startsWith(todayPrefix)) {
            todayDepositTotal += tx.amount;
            todayDepositCount += 1;
          }
        }
        if (tx.type === 'withdraw' && tx.status === 'completed') {
          totalWithdrawCompleted += Math.abs(tx.amount);
        }
      }
    }

    const totalMatchesPlayed = db.results.length + db.matches.filter((m) => m.status === 'completed').length;
    return {
      todayDepositTotal,
      todayDepositCount,
      totalDepositAllTime,
      totalWithdrawCompleted,
      totalMatchesPlayed,
      totalMatchesCount: db.matches.length,
      totalUsers: db.users.filter((u) => !u.isAdmin).length,
    };
  };

  // #17 Update Admin Support WhatsApp & 3 Deposit Method Numbers
  app.post('/api/admin/support-config', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { supportWhatsapp, supportName, depositNumbers } = req.body ?? {};
    const digits = String(supportWhatsapp || auth.db.adminConfig.supportWhatsapp).replace(/\D/g, '');
    if (digits.length < 10) {
      return res.status(400).json({ error: 'Please enter a valid WhatsApp support number.' });
    }
    auth.db.adminConfig = normalizeAdminConfig({
      ...auth.db.adminConfig,
      supportWhatsapp: digits,
      supportName: String(supportName || auth.db.adminConfig.supportName || 'TA TOUR Official Support').trim(),
      depositNumbers: depositNumbers
        ? {
            bkash: String(depositNumbers.bkash || auth.db.adminConfig.depositNumbers?.bkash || '').trim(),
            nagad: String(depositNumbers.nagad || auth.db.adminConfig.depositNumbers?.nagad || '').trim(),
            rocket: String(depositNumbers.rocket || auth.db.adminConfig.depositNumbers?.rocket || '').trim(),
          }
        : auth.db.adminConfig.depositNumbers,
    });
    saveDb(auth.db);
    res.json({ adminConfig: auth.db.adminConfig });
  });

  // #18 Set Minimum Deposit & Minimum Withdraw
  app.post('/api/admin/limits', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const minDeposit = Math.max(1, Number(req.body?.minDeposit) || 10);
    const minWithdraw = Math.max(1, Number(req.body?.minWithdraw) || 100);
    auth.db.adminConfig = normalizeAdminConfig({
      ...auth.db.adminConfig,
      minDeposit,
      minWithdraw,
    });
    saveDb(auth.db);
    res.json({ adminConfig: auth.db.adminConfig });
  });

  // #10 Set Welcome Notice
  app.post('/api/admin/welcome-notice', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const welcomeNotice = String(req.body?.welcomeNotice || '').trim();
    if (!welcomeNotice) {
      return res.status(400).json({ error: 'Welcome notice text is required.' });
    }
    auth.db.adminConfig = normalizeAdminConfig({
      ...auth.db.adminConfig,
      welcomeNotice,
    });
    saveDb(auth.db);
    res.json({ adminConfig: auth.db.adminConfig });
  });

  // #15 Add / Update Tutorial Videos (Links or Uploaded Media)
  app.post('/api/admin/videos', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { addMoney, joinMatch, withdraw } = req.body ?? {};
    auth.db.adminConfig = normalizeAdminConfig({
      ...auth.db.adminConfig,
      tutorialVideos: {
        addMoney: typeof addMoney === 'string' ? addMoney.trim() : auth.db.adminConfig.tutorialVideos?.addMoney || '',
        joinMatch: typeof joinMatch === 'string' ? joinMatch.trim() : auth.db.adminConfig.tutorialVideos?.joinMatch || '',
        withdraw: typeof withdraw === 'string' ? withdraw.trim() : auth.db.adminConfig.tutorialVideos?.withdraw || '',
      },
    });
    saveDb(auth.db);
    res.json({ adminConfig: auth.db.adminConfig });
  });

  // Upload local video or image file -> /api/media/:file
  app.post('/api/admin/media/upload', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { filename, dataUrl } = req.body ?? {};
    if (typeof dataUrl !== 'string' || !dataUrl.includes(';base64,')) {
      return res.status(400).json({ error: 'Invalid media payload.' });
    }
    const extMatch = String(filename || '').match(/\.([a-zA-Z0-9]{2,5})$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'bin';
    if (!['mp4', 'webm', 'mov', 'png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      return res.status(400).json({ error: 'Unsupported media format.' });
    }
    const base64Part = dataUrl.split(';base64,')[1];
    const buffer = Buffer.from(base64Part, 'base64');
    const safeName = `media_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
    fs.writeFileSync(path.join(MEDIA_DIR, safeName), buffer);
    res.json({ url: `/api/media/${safeName}` });
  });

  // #20 Add / Delete Storyboard Slide
  app.post('/api/admin/storyboard', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const slide = req.body?.slide as StoryboardSlide | undefined;
    if (!slide || !slide.image || (!slide.titleBn && !slide.titleEn)) {
      return res.status(400).json({ error: 'Slide image and title are required.' });
    }
    const newSlide: StoryboardSlide = {
      id: slide.id || `slide_${Date.now()}`,
      image: slide.image.trim(),
      tagBn: (slide.tagBn || slide.tagEn || 'নতুন ইভেন্ট').trim(),
      tagEn: (slide.tagEn || slide.tagBn || 'FEATURED EVENT').trim(),
      titleBn: (slide.titleBn || slide.titleEn).trim(),
      titleEn: (slide.titleEn || slide.titleBn).trim(),
      ctaBn: (slide.ctaBn || 'দেখুন').trim(),
      ctaEn: (slide.ctaEn || 'Explore').trim(),
      action: slide.action || 'br',
    };
    const existingSlides = auth.db.adminConfig.storyboardSlides || DEFAULT_STORYBOARD_SLIDES;
    auth.db.adminConfig = normalizeAdminConfig({
      ...auth.db.adminConfig,
      storyboardSlides: [newSlide, ...existingSlides],
    });
    saveDb(auth.db);
    res.json({ adminConfig: auth.db.adminConfig });
  });

  app.delete('/api/admin/storyboard/:id', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const current = auth.db.adminConfig.storyboardSlides || DEFAULT_STORYBOARD_SLIDES;
    const filtered = current.filter((s) => s.id !== req.params.id);
    auth.db.adminConfig = normalizeAdminConfig({
      ...auth.db.adminConfig,
      storyboardSlides: filtered.length > 0 ? filtered : DEFAULT_STORYBOARD_SLIDES,
    });
    saveDb(auth.db);
    res.json({ adminConfig: auth.db.adminConfig });
  });

  // #16 Change Admin Email & Password (revokes previous credentials immediately)
  app.post('/api/admin/credentials', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const newEmail = String(req.body?.newEmail || '').trim();
    const newPassword = String(req.body?.newPassword || '');
    if (newEmail.length < 3 || newPassword.length < 6) {
      return res.status(400).json({ error: 'New admin email/username (3+ chars) and password (6+ chars) are required.' });
    }
    const conflict = auth.db.users.some(
      (u) =>
        u.id !== auth.admin.id &&
        (u.username.toLowerCase() === newEmail.toLowerCase() || u.email.toLowerCase() === newEmail.toLowerCase()),
    );
    if (conflict) {
      return res.status(409).json({ error: 'This email/username is already used by another account.' });
    }
    const idx = auth.db.users.findIndex((u) => u.id === auth.admin.id);
    if (idx === -1) return res.status(404).json({ error: 'Admin account not found.' });

    const updatedAdmin = normalizeUser({
      ...auth.db.users[idx],
      username: newEmail,
      email: newEmail,
      isAdmin: true,
      passwordHash: hashPassword(newPassword),
    });
    auth.db.users[idx] = updatedAdmin;
    saveDb(auth.db);
    res.json({ user: sanitizeUser(updatedAdmin) });
  });

  // Admin Overview (#13 All Players, #14 Withdrawals, #19 App Value, #21 SMS Transactions & Webhook Secret)
  app.get('/api/admin/overview', async (req, res) => {
    const { db, isAdmin } = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const allTransactions = db.users.flatMap((u) =>
      (db.transactionsByUser[u.id] || []).map((tx) => ({
        ...tx,
        userId: u.id,
        username: u.username,
        zvyId: u.zvyId,
      })),
    );
    allTransactions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    res.json({
      users: db.users.map(sanitizeUser),
      transactions: allTransactions.slice(0, 120),
      adminConfig: db.adminConfig,
      smsTransactions: db.smsTransactions.slice(0, 200),
      smsWebhookSecret: db.smsWebhookSecret,
      appUrl: (process.env.APP_URL || '').trim() || undefined,
      appValue: computeAppValue(db),
    });
  });

  // #1 Admin Create Match
  app.post('/api/admin/matches', async (req, res) => {
    const { db, isAdmin } = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const {
      category,
      subCategory,
      title,
      scheduleLabel,
      hours,
      minutes,
      seconds,
      countdownSeconds,
      startsAtMs,
      prizePool,
      perKill,
      entryFee,
      entryType,
      playersPerSlot,
      map,
      deviceMode,
      totalSlots,
      roomId,
      roomPassword,
      prizeBreakdown,
    } = req.body ?? {};

    if (!category || !subCategory || !title || !map) {
      return res.status(400).json({ error: 'Match category, sub-category, title, and map are required.' });
    }

    const numPrize = Math.max(0, Number(prizePool) || 0);
    const numKill = Math.max(0, Number(perKill) || 0);
    const numEntry = Math.max(0, Number(entryFee) || 0);
    const numSlots = Math.max(2, Math.min(48, Number(totalSlots) || 48));
    const numPerSlot = Math.max(1, Number(playersPerSlot) || 1);
    const matchNumber = `#${Math.floor(420000 + Math.random() * 500000)}`;
    const catRules = db.categoryRules?.[String(category)];

    const hasCountdownInput =
      countdownSeconds !== undefined || hours !== undefined || minutes !== undefined || seconds !== undefined;
    const totalCountdownSec = hasCountdownInput
      ? Math.max(
          0,
          countdownSeconds !== undefined
            ? Number(countdownSeconds) || 0
            : Math.max(0, Number(hours) || 0) * 3600 +
                Math.max(0, Number(minutes) || 0) * 60 +
                Math.max(0, Number(seconds) || 0),
        )
      : 45 * 60;
    const computedStartsAtMs =
      typeof startsAtMs === 'number' && Number.isFinite(startsAtMs) && startsAtMs > 0
        ? startsAtMs
        : Date.now() + totalCountdownSec * 1000;

    const cleanBreakdown =
      Array.isArray(prizeBreakdown) && prizeBreakdown.length > 0
        ? prizeBreakdown
            .filter((p) => p && String(p.rank || '').trim())
            .map((p) => ({ rank: String(p.rank).trim(), amount: Math.max(0, Number(p.amount) || 0) }))
        : [{ rank: '1st Winner', amount: numPrize }];

    const newMatch: MatchItem = {
      id: `m_${Date.now()}`,
      matchNumber,
      category,
      subCategory,
      title: String(title).trim(),
      scheduleLabel: String(scheduleLabel || 'Today 09:00 PM').trim(),
      startsAtMs: computedStartsAtMs,
      prizePool: numPrize,
      perKill: numKill,
      entryFee: numEntry,
      entryType: entryType || 'Solo',
      playersPerSlot: numPerSlot,
      map: String(map).trim(),
      version: 'TPP',
      deviceMode: deviceMode === 'PC & Mobile' || deviceMode === 'PC' || deviceMode === 'Mobile' ? deviceMode : 'Mobile',
      totalSlots: numSlots,
      participants: [],
      roomId: String(roomId || 'Pending').trim(),
      roomPassword: String(roomPassword || 'Pending').trim(),
      roomVisibleBeforeMin: 4,
      rulesBn: catRules?.rulesBn?.length ? catRules.rulesBn : COMMON_BR_RULES_BN,
      rulesEn: catRules?.rulesEn?.length ? catRules.rulesEn : COMMON_BR_RULES_EN,
      prizeBreakdown: cleanBreakdown,
      status: 'upcoming',
    };

    db.matches.unshift(newMatch);
    saveDb(db);
    res.json({ match: newMatch });
  });

  // #2 Admin Edit Full Match
  app.post('/api/admin/matches/:id/edit', async (req, res) => {
    const { db, isAdmin } = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const match = db.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const {
      title,
      scheduleLabel,
      hours,
      minutes,
      seconds,
      countdownSeconds,
      startsAtMs,
      prizePool,
      perKill,
      entryFee,
      map,
      deviceMode,
      totalSlots,
      status,
      prizeBreakdown,
    } = req.body ?? {};

    if (typeof title === 'string' && title.trim()) match.title = title.trim();
    if (typeof scheduleLabel === 'string' && scheduleLabel.trim()) match.scheduleLabel = scheduleLabel.trim();
    if (typeof startsAtMs === 'number' && Number.isFinite(startsAtMs) && startsAtMs > 0) {
      match.startsAtMs = startsAtMs;
    } else if (
      countdownSeconds !== undefined ||
      hours !== undefined ||
      minutes !== undefined ||
      seconds !== undefined
    ) {
      const totalCountdownSec = Math.max(
        0,
        countdownSeconds !== undefined
          ? Number(countdownSeconds) || 0
          : Math.max(0, Number(hours) || 0) * 3600 +
              Math.max(0, Number(minutes) || 0) * 60 +
              Math.max(0, Number(seconds) || 0),
      );
      match.startsAtMs = Date.now() + totalCountdownSec * 1000;
    }
    if (prizePool !== undefined) match.prizePool = Math.max(0, Number(prizePool) || 0);
    if (perKill !== undefined) match.perKill = Math.max(0, Number(perKill) || 0);
    if (entryFee !== undefined) match.entryFee = Math.max(0, Number(entryFee) || 0);
    if (typeof map === 'string' && map.trim()) match.map = map.trim();
    if (deviceMode === 'PC & Mobile' || deviceMode === 'Mobile' || deviceMode === 'PC') match.deviceMode = deviceMode;
    if (totalSlots !== undefined) match.totalSlots = Math.max(2, Math.min(48, Number(totalSlots) || match.totalSlots));
    if (status === 'upcoming' || status === 'live' || status === 'completed') match.status = status;
    if (Array.isArray(prizeBreakdown) && prizeBreakdown.length > 0) {
      match.prizeBreakdown = prizeBreakdown.map((p) => ({
        rank: String(p.rank || 'Winner').trim(),
        amount: Math.max(0, Number(p.amount) || 0),
      }));
    }

    saveDb(db);
    res.json({ match });
  });

  // #2 Admin Delete Match
  app.delete('/api/admin/matches/:id', async (req, res) => {
    const { db, isAdmin } = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const before = db.matches.length;
    db.matches = db.matches.filter((m) => m.id !== req.params.id);
    if (db.matches.length === before) return res.status(404).json({ error: 'Match not found.' });
    saveDb(db);
    res.json({ ok: true });
  });

  // Reset entire app data while preserving Admin credentials & 23 Admin Panel settings
  app.post('/api/admin/reset-app', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const adminsOnly = auth.db.users.filter((u) => u.isAdmin);
    auth.db.users = adminsOnly;
    auth.db.matches = [];
    auth.db.results = [];
    auth.db.transactionsByUser = Object.fromEntries(adminsOnly.map((a) => [a.id, []]));
    auth.db.notificationsByUser = Object.fromEntries(
      adminsOnly.map((a) => [
        a.id,
        [
          {
            id: `n_reset_${Date.now()}`,
            category: 'app' as const,
            title: 'TA TOUR App Reset Complete',
            body: 'সব পূর্বের ম্যাচ, রেজাল্ট ও লিডারবোর্ড রিসেট হয়ে নতুন থেকে শুরু হয়েছে।',
            timeAgo: 'Just now',
            read: false,
          },
        ],
      ]),
    );
    auth.db.smsTransactions = [];
    saveDb(auth.db);
    res.json({ ok: true });
  });

  // #3 Admin Give Room ID / Password + Push Notification to Joined Players
  app.post('/api/admin/matches/:id/update', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const match = auth.db.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const { roomId, roomPassword, status, pushNotification } = req.body ?? {};
    if (typeof roomId === 'string') match.roomId = roomId.trim();
    if (typeof roomPassword === 'string') match.roomPassword = roomPassword.trim();
    if (status === 'upcoming' || status === 'live' || status === 'completed') {
      match.status = status;
    }

    let notifiedCount = 0;
    if (pushNotification !== false && match.roomId && match.roomId !== 'Pending') {
      const seenUsers = new Set<string>();
      for (const participant of match.participants) {
        if (seenUsers.has(participant.userId)) continue;
        seenUsers.add(participant.userId);
        if (auth.db.users.some((u) => u.id === participant.userId)) {
          pushUserNotification(
            auth.db,
            participant.userId,
            `Room ID & Password · ${match.matchNumber}`,
            `আপনার জয়েনকৃত ম্যাচ (${match.matchNumber}) এর Room ID: ${match.roomId} ও Password: ${match.roomPassword} দেওয়া হয়েছে!`,
            'matches',
          );
          notifiedCount++;
        }
      }
    }

    saveDb(auth.db);
    res.json({ match, notifiedCount });
  });

  // #4 Save Win Pool Draft (does NOT disburse yet)
  app.post('/api/admin/matches/:id/winpool-draft', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const match = auth.db.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    const entry = req.body?.entry;
    if (!entry || !entry.userId) return res.status(400).json({ error: 'Player draft entry is required.' });

    const draftKey = String(entry.draftKey || `${String(entry.userId)}_${Number(entry.slot) || 1}`);
    match.winPoolDrafts = {
      ...(match.winPoolDrafts || {}),
      [draftKey]: {
        userId: String(entry.userId),
        zvyId: String(entry.zvyId || ''),
        playerName: String(entry.playerName || ''),
        slot: Number(entry.slot) || 1,
        position: Math.max(0, Number(entry.position) || 0),
        positionPrize: Math.max(0, Number(entry.positionPrize) || 0),
        kills: Math.max(0, Number(entry.kills) || 0),
        extraAmount: Math.max(0, Number(entry.extraAmount) || 0),
        outcome: entry.outcome === 'loser' ? 'loser' : 'winner',
      },
    };
    saveDb(auth.db);
    res.json({ match });
  });

  // #4 Push Win Pools -> Credit each player's Winning Balance & notify
  app.post('/api/admin/matches/:id/winpool-push', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const match = auth.db.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const drafts = Object.values(match.winPoolDrafts || {});
    if (drafts.length === 0) {
      return res.status(400).json({ error: 'Save at least one player win pool draft before pushing.' });
    }

    let paidCount = 0;
    let totalDisbursed = 0;
    for (const d of drafts) {
      const idx = auth.db.users.findIndex((u) => u.id === d.userId);
      if (idx === -1) continue;
      const u = normalizeUser(auth.db.users[idx]);
      const killBonus = d.kills * match.perKill;
      const payout = Math.max(0, d.positionPrize + killBonus + d.extraAmount);

      u.totalKills += d.kills;
      if (payout > 0) {
        u.winningBalance += payout;
        u.balance = u.depositedBalance + u.winningBalance;
        u.totalWon += payout;

        const tx: Transaction = {
          id: `tx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          type: 'winning',
          title: `Win Prize · ${match.matchNumber} (${d.playerName} · Pos #${d.position || '-'}, ${d.kills} Kills)`,
          amount: payout,
          status: 'completed',
          createdAt: new Date().toISOString(),
        };
        auth.db.transactionsByUser[u.id] = [tx, ...(auth.db.transactionsByUser[u.id] || [])];
        totalDisbursed += payout;
      }
      auth.db.users[idx] = u;
      pushUserNotification(
        auth.db,
        u.id,
        `Win Prize Credited · ${match.matchNumber}`,
        payout > 0
          ? `আপনার ${match.matchNumber} ম্যাচের (${d.playerName} · Slot #${d.slot}) Win Prize ৳${payout} (Position #${d.position || '-'}, Kills: ${d.kills}) উইনিং ব্যালেন্সে যোগ হয়েছে!`
          : `আপনার ${match.matchNumber} ম্যাচের (${d.playerName}) রেজাল্ট আপডেট হয়েছে (Kills: ${d.kills}).`,
        'yours',
      );
      paidCount++;
    }

    match.winPoolDrafts = {};
    saveDb(auth.db);
    res.json({ match, paidCount, totalDisbursed });
  });

  // #5 Save Match Result Draft
  app.post('/api/admin/matches/:id/result-draft', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const match = auth.db.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    const entry = req.body?.entry;
    if (!entry || !entry.userId) return res.status(400).json({ error: 'Result draft entry is required.' });

    const draftKey = String(entry.draftKey || `${String(entry.userId)}_${Number(entry.slot) || 1}`);
    match.resultDrafts = {
      ...(match.resultDrafts || {}),
      [draftKey]: {
        userId: String(entry.userId),
        zvyId: String(entry.zvyId || ''),
        playerName: String(entry.playerName || ''),
        slot: Number(entry.slot) || 1,
        position: Math.max(1, Number(entry.position) || 1),
        kills: Math.max(0, Number(entry.kills) || 0),
        extraAmount: Math.max(0, Number(entry.extraAmount) || 0),
      },
    };
    saveDb(auth.db);
    res.json({ match });
  });

  // #5 Push & Send Official Match Result
  app.post('/api/admin/matches/:id/result-push', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const match = auth.db.matches.find((m) => m.id === req.params.id);
    if (!match) return res.status(404).json({ error: 'Match not found.' });

    const drafts = Object.values(match.resultDrafts || {});
    if (drafts.length === 0) {
      return res.status(400).json({ error: 'Save player results first before Push & Send.' });
    }

    const tierForRank = (pos: number): number => {
      if (pos <= 0 || pos > match.prizeBreakdown.length) return 0;
      return match.prizeBreakdown[pos - 1]?.amount || 0;
    };

    const standings = drafts
      .slice()
      .sort((a, b) => a.position - b.position)
      .map((d) => ({
        rank: d.position,
        playerName: d.playerName,
        zvyId: d.zvyId,
        kills: d.kills,
        prizeTk: tierForRank(d.position) + d.kills * match.perKill + d.extraAmount,
      }));

    const result: MatchResult = {
      id: `res_${Date.now()}`,
      matchNumber: match.matchNumber,
      title: match.title,
      category: match.category,
      subCategory: match.subCategory,
      subCategoryLabel: `${match.category} ${match.entryType}`,
      dateLabel: match.scheduleLabel,
      prizePool: match.prizePool,
      perKill: match.perKill,
      entryFee: match.entryFee,
      entryType: match.entryType,
      version: match.version,
      map: match.map,
      standings,
    };

    auth.db.results.unshift(result);
    match.status = 'completed';
    match.resultDrafts = {};
    saveDb(auth.db);
    res.json({ result, match });
  });

  // #6 Refund Money to Deposit Balance
  app.post('/api/admin/refund', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { userIdentifier, amount, reason } = req.body ?? {};
    const numAmount = Number(amount);
    const cleanReason = String(reason || 'Match Refund').trim();
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Enter a valid positive refund amount.' });
    }
    const idx = findUserByIdentifier(auth.db, String(userIdentifier || ''));
    if (idx === -1) return res.status(404).json({ error: 'Player not found with that TA ID / Username.' });

    const target = normalizeUser(auth.db.users[idx]);
    target.depositedBalance += numAmount;
    target.balance = target.depositedBalance + target.winningBalance;
    auth.db.users[idx] = target;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'refund',
      title: `Refund · ${cleanReason}`,
      amount: numAmount,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    auth.db.transactionsByUser[target.id] = [tx, ...(auth.db.transactionsByUser[target.id] || [])];
    pushUserNotification(
      auth.db,
      target.id,
      'Refund Credited (Deposit Balance)',
      `আপনার ডিপোজিট ব্যালেন্সে ৳${numAmount} রিফান্ড যোগ হয়েছে। কারণ: ${cleanReason}`,
      'yours',
    );
    saveDb(auth.db);
    res.json({ user: sanitizeUser(target) });
  });

  // #7 Give Money Win Balance
  app.post('/api/admin/give-win', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { userIdentifier, amount, reason } = req.body ?? {};
    const numAmount = Number(amount);
    const cleanReason = String(reason || 'Admin Win Bonus').trim();
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Enter a valid positive amount.' });
    }
    const idx = findUserByIdentifier(auth.db, String(userIdentifier || ''));
    if (idx === -1) return res.status(404).json({ error: 'Player not found with that TA ID / Username.' });

    const target = normalizeUser(auth.db.users[idx]);
    target.winningBalance += numAmount;
    target.totalWon += numAmount;
    target.balance = target.depositedBalance + target.winningBalance;
    auth.db.users[idx] = target;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'winning',
      title: `Win Credit · ${cleanReason}`,
      amount: numAmount,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    auth.db.transactionsByUser[target.id] = [tx, ...(auth.db.transactionsByUser[target.id] || [])];
    pushUserNotification(
      auth.db,
      target.id,
      'Win Balance Credited',
      `আপনার উইনিং ব্যালেন্সে ৳${numAmount} যোগ হয়েছে। কারণ: ${cleanReason}`,
      'yours',
    );
    saveDb(auth.db);
    res.json({ user: sanitizeUser(target) });
  });

  // #8 Cut Money from Deposit or Win Balance & Why
  app.post('/api/admin/cut-money', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { userIdentifier, amount, bucket, reason } = req.body ?? {};
    const numAmount = Number(amount);
    const cleanReason = String(reason || 'Rule Violation / Adjustment').trim();
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Enter a valid cut amount.' });
    }
    const idx = findUserByIdentifier(auth.db, String(userIdentifier || ''));
    if (idx === -1) return res.status(404).json({ error: 'Player not found with that TA ID / Username.' });

    const target = normalizeUser(auth.db.users[idx]);
    let actualCut = 0;
    if (bucket === 'winning') {
      actualCut = Math.min(target.winningBalance, numAmount);
      target.winningBalance = Math.max(0, target.winningBalance - numAmount);
    } else {
      actualCut = Math.min(target.depositedBalance, numAmount);
      target.depositedBalance = Math.max(0, target.depositedBalance - numAmount);
    }
    target.balance = target.depositedBalance + target.winningBalance;
    auth.db.users[idx] = target;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'cut',
      title: `Deduction (${bucket === 'winning' ? 'Win' : 'Deposit'}) · ${cleanReason}`,
      amount: -actualCut,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    auth.db.transactionsByUser[target.id] = [tx, ...(auth.db.transactionsByUser[target.id] || [])];
    pushUserNotification(
      auth.db,
      target.id,
      'Balance Deducted by Admin',
      `আপনার ${bucket === 'winning' ? 'Winning' : 'Deposit'} ব্যালেন্স থেকে ৳${actualCut} কেটে নেওয়া হয়েছে। কারণ: ${cleanReason}`,
      'yours',
    );
    saveDb(auth.db);
    res.json({ user: sanitizeUser(target) });
  });

  // #9 Set Rules of Matches (applies to selected match + category matches)
  app.post('/api/admin/rules', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { category, matchId, rulesText } = req.body ?? {};
    const lines = String(rulesText || '')
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (!category || lines.length === 0) {
      return res.status(400).json({ error: 'Category and at least one rule line are required.' });
    }

    let updatedCount = 0;
    for (const m of auth.db.matches) {
      if (m.category === category && (!matchId || matchId === 'ALL' || m.id === matchId)) {
        m.rulesBn = lines;
        m.rulesEn = lines;
        updatedCount++;
      }
    }
    auth.db.categoryRules = {
      ...(auth.db.categoryRules || {}),
      [String(category)]: { rulesBn: lines, rulesEn: lines },
    };
    saveDb(auth.db);
    res.json({ updatedCount, rules: lines });
  });

  // #11 Broadcast Push Notification to ALL Players
  app.post('/api/admin/broadcast-notification', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const title = String(req.body?.title || 'TA TOUR Notice').trim();
    const body = String(req.body?.body || '').trim();
    if (!body) return res.status(400).json({ error: 'Notification message is required.' });

    let sent = 0;
    for (const u of auth.db.users) {
      pushUserNotification(auth.db, u.id, title, body, 'app');
      sent++;
    }
    saveDb(auth.db);
    res.json({ sent });
  });

  // #12 Ban / Unban Player
  app.post('/api/admin/ban', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const { userIdentifier, reason, banned } = req.body ?? {};
    const idx = findUserByIdentifier(auth.db, String(userIdentifier || ''));
    if (idx === -1) return res.status(404).json({ error: 'Player not found.' });
    const target = normalizeUser(auth.db.users[idx]);
    if (target.isAdmin) return res.status(400).json({ error: 'Cannot ban admin account.' });

    const isBan = banned !== false;
    const cleanReason = String(reason || 'Violation of TA TOUR fair play rules.').trim();
    target.banned = isBan;
    target.banReason = isBan ? cleanReason : undefined;
    auth.db.users[idx] = target;

    pushUserNotification(
      auth.db,
      target.id,
      isBan ? 'Account Banned' : 'Account Unbanned',
      isBan
        ? `আপনার অ্যাকাউন্ট ব্যান করা হয়েছে। কারণ: ${cleanReason}`
        : 'আপনার অ্যাকাউন্টের ব্যান তুলে নেওয়া হয়েছে। এখন থেকে খেলতে পারবেন।',
      'yours',
    );
    saveDb(auth.db);
    res.json({ user: sanitizeUser(target) });
  });

  // #14 Admin Approve or Reject Withdraw Transaction
  app.post('/api/admin/transactions/:userId/:txId/approve', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const list = auth.db.transactionsByUser[req.params.userId] || [];
    const tx = list.find((t) => t.id === req.params.txId);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
    tx.status = 'completed';

    pushUserNotification(
      auth.db,
      req.params.userId,
      'Withdrawal Approved',
      `Your request (${tx.title}) has been completed by TA TOUR Admin.`,
      'yours',
    );
    saveDb(auth.db);
    res.json({ transaction: tx });
  });

  app.post('/api/admin/transactions/:userId/:txId/reject', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const list = auth.db.transactionsByUser[req.params.userId] || [];
    const tx = list.find((t) => t.id === req.params.txId);
    if (!tx) return res.status(404).json({ error: 'Transaction not found.' });
    if (tx.status !== 'pending') {
      return res.status(400).json({ error: 'Only pending transactions can be rejected.' });
    }
    tx.status = 'rejected';

    const uIdx = auth.db.users.findIndex((u) => u.id === req.params.userId);
    if (uIdx !== -1 && tx.type === 'withdraw') {
      const target = normalizeUser(auth.db.users[uIdx]);
      const refundAmt = Math.abs(tx.amount);
      target.winningBalance += refundAmt;
      target.balance = target.depositedBalance + target.winningBalance;
      target.dailyWithdrawsUsed = Math.max(0, target.dailyWithdrawsUsed - 1);
      auth.db.users[uIdx] = target;
      pushUserNotification(
        auth.db,
        target.id,
        'Withdrawal Rejected (Refunded)',
        `আপনার ৳${refundAmt} উইথড্র রিকোয়েস্ট বাতিল করে উইনিং ব্যালেন্সে ফেরত দেওয়া হয়েছে।`,
        'yours',
      );
    }

    saveDb(auth.db);
    res.json({ transaction: tx });
  });

  // Admin Legacy Credit User Balance
  app.post('/api/admin/users/:userId/balance', (req, res) => {
    const auth = requireAdmin(req, res);
    if (!auth) return;
    const idx = auth.db.users.findIndex((u) => u.id === req.params.userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found.' });

    const { amount, bucket, note } = req.body ?? {};
    const numAmount = Number(amount);
    if (!Number.isFinite(numAmount) || numAmount === 0) {
      return res.status(400).json({ error: 'Enter a valid non-zero amount.' });
    }

    const target = normalizeUser(auth.db.users[idx]);
    if (bucket === 'winning') {
      target.winningBalance = Math.max(0, target.winningBalance + numAmount);
      if (numAmount > 0) target.totalWon += numAmount;
    } else {
      target.depositedBalance = Math.max(0, target.depositedBalance + numAmount);
    }
    target.balance = target.depositedBalance + target.winningBalance;
    auth.db.users[idx] = target;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: bucket === 'winning' ? 'winning' : 'deposit',
      title: String(note || (bucket === 'winning' ? 'Admin Prize Credit' : 'Admin Balance Credit')).trim(),
      amount: numAmount,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };
    auth.db.transactionsByUser[target.id] = [tx, ...(auth.db.transactionsByUser[target.id] || [])];
    saveDb(auth.db);
    res.json({ user: sanitizeUser(target) });
  });

  // #21 SMS Forwarder Auto-Payment Webhook (bKash, Nagad, Rocket - JSON, Form, Text, GET/POST)
  app.all('/api/webhooks/sms-payment', async (req, res) => {
    const db = loadDb();

    let parsedBody: Record<string, unknown> = {};
    let rawTextBody = '';
    if (typeof req.body === 'string') {
      const trimmed = req.body.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const j = JSON.parse(trimmed);
          if (j && typeof j === 'object') parsedBody = j as Record<string, unknown>;
        } catch {
          rawTextBody = trimmed;
        }
      } else {
        rawTextBody = trimmed;
      }
    } else if (req.body && typeof req.body === 'object') {
      parsedBody = req.body as Record<string, unknown>;
    }

    const queryObj = req.query && typeof req.query === 'object' ? (req.query as Record<string, unknown>) : {};
    const payload: Record<string, unknown> = { ...queryObj, ...parsedBody };

    const authHeader = String(req.headers['authorization'] || '').trim();
    const bearerSecret = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const candidateSecret = String(
      req.headers['x-webhook-secret'] ||
        req.headers['x-api-key'] ||
        payload.secret ||
        payload.webhookSecret ||
        payload.token ||
        payload.apiKey ||
        bearerSecret ||
        '',
    ).trim();

    const userIdHeader = String(req.headers['x-user-id'] || '').trim();
    let isAdminCaller = Boolean(userIdHeader && db.users.some((u) => u.id === userIdHeader && u.isAdmin));
    if (!isAdminCaller && bearerSecret && !safeCompareSecret(bearerSecret, db.smsWebhookSecret)) {
      const fbAdmin = await verifyFirebaseIdToken(bearerSecret);
      if (fbAdmin && fbAdmin.emailVerified && fbAdmin.email.toLowerCase() === FIREBASE_BOOTSTRAP_ADMIN_EMAIL) {
        isAdminCaller = true;
      }
    }

    if (!isAdminCaller && !safeCompareSecret(candidateSecret, db.smsWebhookSecret)) {
      return res.status(401).json({ error: 'Unauthorized webhook secret.' });
    }

    if (payload.ping === true || String(payload.ping || '').toLowerCase() === 'true') {
      return res.json({ ok: true, message: 'SMS Forwarder webhook connected successfully!' });
    }

    const rawMsgCandidate =
      payload.message ??
      payload.msg ??
      payload.text ??
      payload.body ??
      payload.content ??
      payload.sms ??
      payload.sms_body ??
      payload.text_message ??
      payload.Message ??
      payload.Body ??
      payload.key ??
      rawTextBody;

    let rawMessage = typeof rawMsgCandidate === 'string' ? rawMsgCandidate : String(rawMsgCandidate || '');
    if (!rawMessage.trim()) {
      const ignoredKeys = new Set(['secret', 'webhookSecret', 'token', 'apiKey', 'method', 'sender', 'from', 'phone', 'address']);
      rawMessage = Object.entries(payload)
        .filter(([k, v]) => !ignoredKeys.has(k) && (typeof v === 'string' || typeof v === 'number'))
        .map(([, v]) => String(v))
        .join(' ')
        .trim();
    }

    const bnToEn = (s: string) => s.replace(/[০-৯]/g, (d) => '0123456789'['০১২৩৪৫৬৭৮৯'.indexOf(d)]);
    const normalizedMessage = bnToEn(rawMessage);
    const sender = String(
      payload.sender ?? payload.from ?? payload.phone ?? payload.address ?? payload.number ?? payload.Sender ?? payload.From ?? '',
    ).trim();

    let method: SmsTransactionRecord['method'] = 'bKash';
    const explicitMethod = String(payload.method || '').toLowerCase();
    const combined = `${sender} ${normalizedMessage}`.toLowerCase();
    if (explicitMethod === 'nagad' || combined.includes('nagad') || combined.includes('নগদ') || combined.includes('txnid')) {
      method = 'Nagad';
    }
    if (
      explicitMethod === 'rocket' ||
      combined.includes('rocket') ||
      combined.includes('রকেট') ||
      combined.includes('dbbl') ||
      combined.includes('16216')
    ) {
      method = 'Rocket';
    }
    if (explicitMethod === 'bkash' || combined.includes('bkash') || combined.includes('বিকাশ') || combined.includes('trxid')) {
      if (!combined.includes('nagad') && !combined.includes('নগদ') && !combined.includes('rocket') && !combined.includes('রকেট') && !combined.includes('dbbl')) {
        method = 'bKash';
      }
    }

    // Extract TrxID from common BD MFS SMS patterns
    let parsedTrxId = String(payload.trxId || payload.trxid || payload.txnid || '').trim().toUpperCase();
    if (!parsedTrxId && normalizedMessage) {
      const trxMatch = normalizedMessage.match(
        /(?:Trx\s*ID|Txn\s*ID|Transaction\s*ID|Ref\s*ID|TrxID|TxnID)(?:\s+is)?[:\s#=-]*([A-Z0-9]{5,24})/i,
      );
      if (trxMatch?.[1]) parsedTrxId = trxMatch[1].toUpperCase();
    }

    // Extract received Amount while skipping Fee / Charge / Balance figures
    let parsedAmount = Number(payload.amount);
    if ((!Number.isFinite(parsedAmount) || parsedAmount <= 0) && normalizedMessage) {
      const withoutBalanceAndFee = normalizedMessage.replace(
        /(?:Fee|Charge|Comm(?:ission)?|Your\s*A\/C\s*Balance|Curr(?:ent)?\s*Bal(?:ance)?|Balance)[:\s]*(?:is\s*)?(?:Tk\.?|BDT|৳)?\s*[0-9,]+(?:\.[0-9]+)?/gi,
        ' ',
      );
      const pickAmount = (text: string): number => {
        const amtMatch =
          text.match(/(?:Amount|Received|Cash[- ]?In|Deposit|Payment|Credited)[:\s-]*(?:Tk\.?|BDT|৳)?\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)/i) ||
          text.match(/(?:Tk\.?|BDT|৳)\s*([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)/i) ||
          text.match(/([0-9]+(?:,[0-9]{3})*(?:\.[0-9]+)?)\s*(?:Tk\.?|Taka|BDT|৳)/i);
        return amtMatch?.[1] ? Number(amtMatch[1].replace(/,/g, '')) : NaN;
      };
      parsedAmount = pickAmount(withoutBalanceAndFee);
      if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
        parsedAmount = pickAmount(normalizedMessage);
      }
    }

    if (!parsedTrxId || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      return res.status(400).json({ error: 'Could not extract valid TrxID and Tk amount from SMS.' });
    }

    const exists = db.smsTransactions.find((s) => s.trxId.toUpperCase() === parsedTrxId);
    if (exists) {
      return res.json({ ok: true, duplicate: true, record: exists });
    }

    const record: SmsTransactionRecord = {
      id: parsedTrxId,
      trxId: parsedTrxId,
      amount: Math.round(parsedAmount),
      method,
      sender: sender || undefined,
      rawMessage: rawMessage || undefined,
      source: 'sms',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.smsTransactions.unshift(record);
    saveDb(db, { type: 'sms_received', record });
    res.json({ ok: true, record });
  });

  // Claim a server-received SMS TrxID for a verified Firebase player deposit
  app.post('/api/sms-transactions/claim', async (req, res) => {
    const authHeader = String(req.headers['authorization'] || '').trim();
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const fbUser = await verifyFirebaseIdToken(token);
    if (!fbUser) {
      return res.status(401).json({ error: 'Verified sign-in required.' });
    }

    const cleanTrx = String(req.body?.trxId || '').trim().toUpperCase();
    const numAmount = Number(req.body?.amount);
    const zwyId = String(req.body?.zvyId || fbUser.email || fbUser.uid).trim();
    if (!cleanTrx || !Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Id error Retry!' });
    }

    const db = loadDb();
    const matchedIdx = db.smsTransactions.findIndex((s) => s.trxId.toUpperCase() === cleanTrx);
    if (matchedIdx === -1) {
      return res.status(404).json({ error: 'Id error Retry!' });
    }
    const smsRecord = db.smsTransactions[matchedIdx];
    if (smsRecord.status !== 'pending' || Number(smsRecord.amount) !== numAmount) {
      return res.status(400).json({ error: 'Id error Retry!' });
    }

    const updated: SmsTransactionRecord = {
      ...smsRecord,
      status: 'verified',
      claimedByUserId: fbUser.uid,
      claimedByZvyId: zwyId,
      verifiedAt: new Date().toISOString(),
    };
    db.smsTransactions[matchedIdx] = updated;
    const releaseToken = crypto.randomBytes(16).toString('hex');
    smsClaimRollbacks.set(releaseToken, {
      trxId: cleanTrx,
      uid: fbUser.uid,
      expiresAt: Date.now() + 60_000,
    });
    saveDb(db);
    res.json({ ok: true, record: updated, releaseToken });
  });

  // Release a temporarily claimed SMS TrxID if the client Firestore transaction rolled back
  app.post('/api/sms-transactions/release', async (req, res) => {
    const authHeader = String(req.headers['authorization'] || '').trim();
    const token = authHeader.toLowerCase().startsWith('bearer ') ? authHeader.slice(7).trim() : '';
    const fbUser = await verifyFirebaseIdToken(token);
    if (!fbUser) {
      return res.status(401).json({ error: 'Verified sign-in required.' });
    }
    const releaseToken = String(req.body?.releaseToken || '').trim();
    const entry = smsClaimRollbacks.get(releaseToken);
    if (!entry || entry.uid !== fbUser.uid || entry.expiresAt < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired release token.' });
    }
    smsClaimRollbacks.delete(releaseToken);
    const db = loadDb();
    const idx = db.smsTransactions.findIndex((s) => s.trxId.toUpperCase() === entry.trxId);
    if (idx !== -1 && db.smsTransactions[idx].claimedByUserId === fbUser.uid) {
      const { claimedByUserId: _u, claimedByZvyId: _z, verifiedAt: _v, ...rest } = db.smsTransactions[idx];
      db.smsTransactions[idx] = { ...rest, status: 'pending' };
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // #23 Admin Create Transaction ID
  app.post('/api/admin/trx-ids', async (req, res) => {
    const { db, isAdmin } = await verifyAdminRequest(req);
    if (!isAdmin) {
      return res.status(403).json({ error: 'Admin access required.' });
    }
    const trxId = String(req.body?.trxId || '').trim().toUpperCase();
    const amount = Number(req.body?.amount);
    const method = (req.body?.method || 'bKash') as SmsTransactionRecord['method'];

    if (trxId.length < 4) {
      return res.status(400).json({ error: 'Transaction ID must be at least 4 characters.' });
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(400).json({ error: 'Please enter a valid positive Taka amount.' });
    }
    if (db.smsTransactions.some((s) => s.trxId.toUpperCase() === trxId)) {
      return res.status(409).json({ error: 'This Transaction ID already exists.' });
    }

    const record: SmsTransactionRecord = {
      id: trxId,
      trxId,
      amount,
      method,
      source: 'admin',
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.smsTransactions.unshift(record);
    saveDb(db);
    res.json({ record });
  });

  // #22 Download Ready-to-Build Android WebView Wrapper Project (.zip)
  app.get('/api/admin/download-apk', (req, res) => {
    const host = req.get('host') || 'localhost:3000';
    const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
    const appUrl = `${proto}://${host}`;
    const outZip = '/tmp/TA-TOUR-Android-Project.zip';

    const pyScript = `
import zipfile, json
app_url = ${JSON.stringify(appUrl)}
with zipfile.ZipFile(${JSON.stringify(outZip)}, 'w', zipfile.ZIP_DEFLATED) as zf:
    zf.writestr('README.txt', f"""TA TOUR - Android App Wrapper Project
=======================================
Target App URL: {app_url}

Steps to compile signed release .apk in Android Studio:
1. Extract this ZIP and open the folder in Android Studio.
2. Let Gradle sync finish cleanly.
3. Build -> Build Bundle(s) / APK(s) -> Build APK(s).
4. Share app/build/outputs/apk/release/app-release.apk with players!
""")
    zf.writestr('settings.gradle.kts', 'rootProject.name = "TA_TOUR"\\ninclude(":app")\\n')
    zf.writestr('app/build.gradle.kts', '''plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}
android {
    namespace = "com.tatour.app"
    compileSdk = 34
    defaultConfig {
        applicationId = "com.tatour.app"
        minSdk = 24
        targetSdk = 34
        versionCode = 1
        versionName = "1.0.0"
    }
    buildTypes {
        release { isMinifyEnabled = false }
    }
}
''')
    zf.writestr('app/src/main/AndroidManifest.xml', '''<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <application
        android:allowBackup="true"
        android:label="TA TOUR"
        android:usesCleartextTraffic="true"
        android:theme="@android:style/Theme.DeviceDefault.NoActionBar">
        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>
''')
    zf.writestr('app/src/main/java/com/tatour/app/MainActivity.kt', f'''package com.tatour.app

import android.annotation.SuppressLint
import android.os.Bundle
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.ComponentActivity

class MainActivity : ComponentActivity() {{
    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {{
        super.onCreate(savedInstanceState)
        val webView = WebView(this)
        webView.settings.javaScriptEnabled = true
        webView.settings.domStorageEnabled = true
        webView.settings.mediaPlaybackRequiresUserGesture = false
        webView.settings.cacheMode = WebSettings.LOAD_DEFAULT
        webView.webViewClient = WebViewClient()
        webView.loadUrl("{app_url}")
        setContentView(webView)
    }}
}}
''')
`;

    try {
      execFileSync('python3', ['-c', pyScript]);
      res.download(outZip, 'TA-TOUR-Android-Project.zip');
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to package Android project.' });
    }
  });

  // Register
  app.post('/api/auth/register', (req, res) => {
    const { username, email, phone, password } = req.body ?? {};
    if (!username || !email || !phone || !password) {
      return res.status(400).json({ error: 'All fields are required.' });
    }

    const db = loadDb();
    const cleanUser = String(username).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanPhone = String(phone).trim();

    if (
      cleanUser.toLowerCase() === ADMIN_USERNAME.toLowerCase() ||
      cleanEmail === ADMIN_USERNAME.toLowerCase()
    ) {
      return res.status(403).json({ error: 'This username is reserved.' });
    }

    if (db.users.some((u) => u.username.toLowerCase() === cleanUser.toLowerCase() || u.email.toLowerCase() === cleanEmail)) {
      return res.status(409).json({ error: 'Username or email is already registered.' });
    }

    const randomCode = Math.floor(260000 + Math.random() * 700000);
    const newUser: StoredUser = {
      id: `user_${crypto.randomUUID().slice(0, 8)}`,
      zvyId: `#${randomCode}`,
      username: cleanUser,
      email: cleanEmail,
      phone: cleanPhone,
      balance: 0,
      depositedBalance: 0,
      winningBalance: 0,
      matchesPlayed: 0,
      totalKills: 0,
      totalWon: 0,
      dailyWithdrawsUsed: 0,
      lastWithdrawDate: todayIsoDate(),
      isAdmin: false,
      banned: false,
      passwordHash: hashPassword(String(password)),
    };

    db.users.push(newUser);
    db.transactionsByUser[newUser.id] = [];
    db.notificationsByUser[newUser.id] = [
      {
        id: `n_${Date.now()}`,
        category: 'app',
        title: 'Welcome to TA TOUR!',
        body: `Your TA ID is ${newUser.zvyId}. Add funds to your wallet to join paid BR, CS & LW tournaments.`,
        timeAgo: 'Just now',
        read: false,
      },
    ];
    saveDb(db);

    res.json({ user: sanitizeUser(newUser) });
  });

  // Login (no demo/quick-access bypass)
  app.post('/api/auth/login', (req, res) => {
    const { identifier, password } = req.body ?? {};
    const db = loadDb();

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/Username and password are required.' });
    }

    const needle = String(identifier).trim().toLowerCase();
    const found = db.users.find(
      (u) => u.username.toLowerCase() === needle || u.email.toLowerCase() === needle,
    );

    if (!found || !verifyPassword(String(password), found.passwordHash)) {
      return res.status(401).json({ error: 'Invalid credentials. Check your username/email and password.' });
    }

    res.json({ user: sanitizeUser(found) });
  });

  // Wallet deposit (Dynamic minDeposit & Auto-Verify TrxID against SMS/Admin TrxID pool)
  app.post('/api/wallet/deposit', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const { amount, method, accountNumber, trxId } = req.body ?? {};
    const numAmount = Number(amount);
    const db = loadDb();
    const minDep = db.adminConfig.minDeposit ?? 10;

    if (!userId || !Number.isFinite(numAmount) || numAmount < minDep || numAmount > 100000) {
      return res.status(400).json({ error: `Deposit amount must be between ${minDep} and 100000 Taka.` });
    }

    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found.' });

    const user = normalizeUser(db.users[idx]);
    if (user.banned) {
      return res.status(403).json({ error: `Account banned: ${user.banReason || 'Contact Support'}` });
    }

    // Verify TrxID against unclaimed SMS Forwarder / Admin Created TrxIDs
    const cleanTrx = String(trxId || '').trim().toUpperCase();
    const matchedIdx = db.smsTransactions.findIndex((s) => s.trxId.toUpperCase() === cleanTrx);
    if (matchedIdx === -1) {
      return res.status(400).json({ error: 'Id error Retry!' });
    }
    const smsRecord = db.smsTransactions[matchedIdx];
    if (smsRecord.status !== 'pending' || Number(smsRecord.amount) !== numAmount) {
      return res.status(400).json({ error: 'Id error Retry!' });
    }

    db.smsTransactions[matchedIdx] = {
      ...smsRecord,
      status: 'verified',
      claimedByUserId: user.id,
      claimedByZvyId: user.zvyId,
      verifiedAt: new Date().toISOString(),
    };

    user.depositedBalance += numAmount;
    user.balance = user.depositedBalance + user.winningBalance;
    db.users[idx] = user;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'deposit',
      title: `${method || smsRecord.method || 'bKash'} Deposit (${cleanTrx})`,
      amount: numAmount,
      method: method || smsRecord.method || 'bKash',
      accountNumber: accountNumber || user.phone,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };

    db.transactionsByUser[user.id] = [tx, ...(db.transactionsByUser[user.id] || [])];
    pushUserNotification(
      db,
      user.id,
      'Wallet Credited',
      `৳${numAmount} added via ${method || smsRecord.method}. Deposited balance: ৳${user.depositedBalance}.`,
      'yours',
    );
    saveDb(db);

    res.json({ user: sanitizeUser(user), transaction: tx });
  });

  // Wallet withdraw (Dynamic minWithdraw, uses Winning Balance, max 2 per 24 hours)
  app.post('/api/wallet/withdraw', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const { amount, method, accountNumber } = req.body ?? {};
    const numAmount = Number(amount);
    const cleanNumber = String(accountNumber || '').replace(/\D/g, '');
    const db = loadDb();
    const minWd = db.adminConfig.minWithdraw ?? 100;

    if (!userId || !Number.isFinite(numAmount) || numAmount < minWd) {
      return res.status(400).json({ error: `Minimum withdrawal amount is ${minWd} Taka.` });
    }

    if (cleanNumber.length !== 11 || !cleanNumber.startsWith('01')) {
      return res.status(400).json({ error: 'Please enter a valid 11-digit BD mobile number (01XXXXXXXXX).' });
    }

    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found.' });

    const user = normalizeUser(db.users[idx]);
    if (user.banned) {
      return res.status(403).json({ error: `Account banned: ${user.banReason || 'Contact Support'}` });
    }
    if (user.dailyWithdrawsUsed >= 2) {
      return res.status(429).json({ error: 'Daily withdrawal limit (2/2) reached. Try again after 24 hours.' });
    }
    if (user.winningBalance < numAmount) {
      return res.status(400).json({ error: `Insufficient Winning Balance (৳${user.winningBalance}).` });
    }

    user.winningBalance -= numAmount;
    user.balance = user.depositedBalance + user.winningBalance;
    user.dailyWithdrawsUsed += 1;
    user.lastWithdrawDate = todayIsoDate();
    db.users[idx] = user;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'withdraw',
      title: `${method || 'bKash'} Withdraw to ${cleanNumber}`,
      amount: -numAmount,
      method: method || 'bKash',
      accountNumber: cleanNumber,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    db.transactionsByUser[user.id] = [tx, ...(db.transactionsByUser[user.id] || [])];
    pushUserNotification(
      db,
      user.id,
      'Withdraw Request Submitted',
      `৳${numAmount} via ${method || 'bKash'} (${cleanNumber}) is under admin review.`,
      'yours',
    );
    saveDb(db);

    res.json({ user: sanitizeUser(user), transaction: tx });
  });

  // Transfer Balance (Winning -> Deposit, min 100)
  app.post('/api/wallet/transfer', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const { amount } = req.body ?? {};
    const numAmount = Number(amount);

    if (!userId || !Number.isFinite(numAmount) || numAmount < 100) {
      return res.status(400).json({ error: 'Minimum transfer amount is 100 Taka.' });
    }

    const db = loadDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found.' });

    const user = normalizeUser(db.users[idx]);
    if (user.banned) {
      return res.status(403).json({ error: `Account banned: ${user.banReason || 'Contact Support'}` });
    }
    if (user.winningBalance < numAmount) {
      return res.status(400).json({ error: `Insufficient Winning Balance (৳${user.winningBalance}).` });
    }
    user.winningBalance -= numAmount;
    user.depositedBalance += numAmount;
    user.balance = user.depositedBalance + user.winningBalance;
    db.users[idx] = user;

    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'transfer',
      title: 'Transferred Winning → Deposited Balance',
      amount: numAmount,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };

    db.transactionsByUser[user.id] = [tx, ...(db.transactionsByUser[user.id] || [])];
    saveDb(db);

    res.json({ user: sanitizeUser(user), transaction: tx });
  });

  // Update Profile (Username, Phone, Avatar)
  app.post('/api/profile/update', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const { username, phone, avatarUrl } = req.body ?? {};
    const db = loadDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found.' });

    const user = normalizeUser(db.users[idx]);
    if (typeof username === 'string' && username.trim()) {
      const cleanName = username.trim();
      const duplicate = db.users.some(
        (u) => u.id !== user.id && u.username.toLowerCase() === cleanName.toLowerCase(),
      );
      if (duplicate) {
        return res.status(409).json({ error: 'This username is already taken.' });
      }
      user.username = cleanName;
    }

    if (typeof phone === 'string' && phone.trim()) {
      const cleanPhone = phone.replace(/\D/g, '');
      if (cleanPhone.length !== 11) {
        return res.status(400).json({ error: 'Phone number must be 11 digits.' });
      }
      user.phone = cleanPhone;
    }

    if (typeof avatarUrl === 'string') {
      user.avatarUrl = avatarUrl;
    }

    db.users[idx] = user;
    saveDb(db);
    res.json({ user: sanitizeUser(user) });
  });

  // Change Password
  app.post('/api/profile/password', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const { currentPassword, newPassword } = req.body ?? {};
    if (!currentPassword || !newPassword || String(newPassword).length < 6) {
      return res.status(400).json({ error: 'New password must be at least 6 characters.' });
    }

    const db = loadDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: 'User not found.' });

    const user = normalizeUser(db.users[idx]);
    if (!verifyPassword(String(currentPassword), user.passwordHash)) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    user.passwordHash = hashPassword(String(newPassword));
    db.users[idx] = user;
    saveDb(db);
    res.json({ ok: true });
  });

  // Join match
  app.post('/api/matches/:id/join', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const matchId = req.params.id;
    const { slots, slot, players } = req.body ?? {};
    const rawSlotsInput = Array.isArray(slots) ? slots : slot !== undefined ? [slot] : [];
    const cleanSlots = Array.from(new Set(rawSlotsInput.map((s: unknown) => Number(s))));

    const db = loadDb();
    const idx = db.users.findIndex((u) => u.id === userId);
    if (idx === -1) return res.status(404).json({ error: 'Please sign in first.' });
    const user = normalizeUser(db.users[idx]);
    if (user.banned) {
      return res.status(403).json({ error: `Account banned: ${user.banReason || 'Contact Support'}` });
    }

    const match = db.matches.find((m) => m.id === matchId);
    if (!match) return res.status(404).json({ error: 'Match not found.' });
    if (match.status === 'completed') {
      return res.status(400).json({ error: 'Match already completed.' });
    }

    const isBrDuo = match.subCategory === 'br_duo' || (match.category === 'BR' && match.entryType === 'Duo');
    if (cleanSlots.length === 0) {
      return res.status(400).json({ error: 'Select at least 1 slot.' });
    }
    if (isBrDuo) {
      if (cleanSlots.length > 2) {
        return res.status(400).json({ error: 'BR Duo allows selecting 1 or 2 slots.' });
      }
    } else if (cleanSlots.length !== 1) {
      return res.status(400).json({ error: 'Only 1 slot is allowed in this mode.' });
    }

    for (const slotNum of cleanSlots) {
      if (!Number.isInteger(slotNum) || slotNum < 1 || slotNum > match.totalSlots) {
        return res.status(400).json({ error: 'Invalid slot selected.' });
      }
      if (match.participants.some((p) => p.slot === slotNum)) {
        return res.status(409).json({ error: `Slot #${slotNum} is already taken.` });
      }
    }

    if (match.participants.some((p) => p.userId === user.id)) {
      return res.status(409).json({ error: 'You already joined this match.' });
    }

    const rawPlayers = Array.isArray(players) ? players.map((p: unknown) => String(p ?? '').trim()).filter(Boolean) : [];
    if (rawPlayers.length !== cleanSlots.length) {
      return res.status(400).json({
        error:
          cleanSlots.length === 2
            ? 'Please enter 2 player names for your 2 selected slots.'
            : 'Please enter 1 player name (your own IGN).',
      });
    }

    const totalFee = match.entryFee * cleanSlots.length;
    if (user.balance < totalFee) {
      return res.status(400).json({ error: `Insufficient balance (৳${user.balance}). Total entry fee is ৳${totalFee}.` });
    }

    // Deduct from depositedBalance first, then winningBalance
    let remainingFee = totalFee;
    const fromDeposited = Math.min(user.depositedBalance, remainingFee);
    user.depositedBalance -= fromDeposited;
    remainingFee -= fromDeposited;
    if (remainingFee > 0) {
      user.winningBalance = Math.max(0, user.winningBalance - remainingFee);
    }
    user.balance = user.depositedBalance + user.winningBalance;
    user.matchesPlayed += 1;
    db.users[idx] = user;

    const joinedIso = new Date().toISOString();
    cleanSlots.forEach((slotNum, i) => {
      match.participants.push({
        slot: slotNum,
        userId: user.id,
        zvyId: user.zvyId,
        players: [rawPlayers[i]],
        joinedAt: joinedIso,
      });
    });

    const slotLabel = cleanSlots.map((s) => `#${s}`).join(', ');
    const tx: Transaction = {
      id: `tx_${Date.now()}`,
      type: 'entry_fee',
      title: `Joined ${match.matchNumber} · Slot ${slotLabel}`,
      amount: -totalFee,
      status: 'completed',
      createdAt: new Date().toISOString(),
    };

    db.transactionsByUser[user.id] = [tx, ...(db.transactionsByUser[user.id] || [])];
    pushUserNotification(
      db,
      user.id,
      `Slot ${slotLabel} Confirmed (${match.matchNumber})`,
      `Your registration (${rawPlayers.join(' & ')}) for ${match.map} (${match.entryType}) is confirmed. Check Room details 4 mins before start.`,
      'matches',
    );
    saveDb(db);

    res.json({ user: sanitizeUser(user), match, transaction: tx });
  });

  // Mark notifications read
  app.post('/api/notifications/read', (req, res) => {
    const userId = typeof req.headers['x-user-id'] === 'string' ? req.headers['x-user-id'] : '';
    const db = loadDb();
    if (userId && db.notificationsByUser[userId]) {
      db.notificationsByUser[userId] = db.notificationsByUser[userId].map((n) => ({ ...n, read: true }));
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // Support message
  app.post('/api/support', (req, res) => {
    const { subject, message } = req.body ?? {};
    if (!message) return res.status(400).json({ error: 'Message cannot be empty.' });
    res.json({
      reply: `Ticket received for "${subject || 'General Support'}". A TA TOUR moderator will verify your request within 5 minutes. For urgent room issues, keep your screen recording ready.`,
    });
  });

  // Vite integration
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

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TA TOUR server running on http://localhost:${PORT}`);
  });
}

startServer();
