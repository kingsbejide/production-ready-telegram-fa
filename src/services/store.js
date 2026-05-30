import crypto from 'node:crypto';
import { log, safeErr } from '../lib/log.js';

const DEFAULT_SETTINGS = {
  liquidityUsd: 10000,
  priceChangePct: 10,
  volume24hUsd: 50000,
  marketCapUsd: 0,
  pollIntervalSec: 30,
  alertCooldownSec: 900,
  paused: false,
  defaultSlippageBps: 100,
  maxSpend: 0.05,
  minLiquidityUsd: 10000,
  maxSellTaxPct: 15,
  maxBuyTaxPct: 15,
  minRiskScore: 70,
  snipePollIntervalSec: 20,
};

function now() {
  return new Date();
}

function cleanMutable(obj) {
  const copy = { ...obj };
  delete copy._id;
  delete copy.createdAt;
  return copy;
}

function shortId() {
  return crypto.randomBytes(4).toString('hex');
}

export function createStore(db) {
  const mem = {
    chats: new Map(),
    settings: new Map(),
    watches: new Map(),
    snapshots: new Map(),
    alerts: [],
    scans: [],
  };

  function memWatches(chatId) {
    const key = String(chatId);
    if (!mem.watches.has(key)) mem.watches.set(key, []);
    return mem.watches.get(key);
  }

  async function run(collection, operation, fn, fallback) {
    if (!db) return fallback();
    try {
      return await fn(db.collection(collection));
    } catch (err) {
      log.error('mongodb operation failed', { collection, operation, err: safeErr(err) });
      return fallback();
    }
  }

  return {
    hasDb: Boolean(db),

    defaultSettings() {
      return { ...DEFAULT_SETTINGS };
    },

    async upsertChat(ctx) {
      const chat = ctx.chat || {};
      const mutable = cleanMutable({
        chatId: String(chat.id),
        type: chat.type || 'unknown',
        title: chat.title || '',
        username: chat.username || '',
        updatedAt: now(),
      });
      mem.chats.set(String(chat.id), { ...mutable, createdAt: now() });
      return run('chats', 'updateOne', (col) => col.updateOne(
        { chatId: String(chat.id) },
        { $setOnInsert: { createdAt: now() }, $set: mutable },
        { upsert: true },
      ), () => null);
    },

    async getSettings(chatId) {
      const key = String(chatId);
      if (!db) return { ...DEFAULT_SETTINGS, ...(mem.settings.get(key) || {}) };
      return run('chat_settings', 'findOne', async (col) => {
        const row = await col.findOne({ chatId: key });
        return { ...DEFAULT_SETTINGS, ...(row || {}) };
      }, () => ({ ...DEFAULT_SETTINGS, ...(mem.settings.get(key) || {}) }));
    },

    async setSettings(chatId, patch) {
      const key = String(chatId);
      const old = mem.settings.get(key) || DEFAULT_SETTINGS;
      const next = cleanMutable({ ...old, ...patch, chatId: key, updatedAt: now() });
      mem.settings.set(key, next);
      return run('chat_settings', 'updateOne', (col) => col.updateOne(
        { chatId: key },
        { $setOnInsert: { createdAt: now() }, $set: next },
        { upsert: true },
      ), () => null);
    },

    async addWatch({ chatId, target, targetType, addedBy }) {
      const entry = {
        shortId: shortId(),
        chatId: String(chatId),
        target: String(target),
        targetType: String(targetType || 'unknown'),
        addedBy: String(addedBy || ''),
        active: true,
        lastAlertAt: null,
        updatedAt: now(),
      };
      memWatches(chatId).push(entry);
      if (!db) return entry;
      return run('watchlist_entries', 'insertOne', async (col) => {
        await col.insertOne(entry);
        return entry;
      }, () => entry);
    },

    async unwatch(chatId, selector) {
      const key = String(chatId);
      const wanted = String(selector).trim().toLowerCase();
      const list = memWatches(key);
      let count = 0;
      for (const row of list) {
        if (row.active && (row.shortId.toLowerCase() === wanted || row.target.toLowerCase() === wanted)) {
          row.active = false;
          row.updatedAt = now();
          count += 1;
        }
      }
      if (!db) return count;
      return run('watchlist_entries', 'updateMany', async (col) => {
        const res = await col.updateMany(
          { chatId: key, active: true, $or: [{ shortId: selector }, { target: selector }] },
          { $set: { active: false, updatedAt: now() } },
        );
        return res.modifiedCount || count;
      }, () => count);
    },

    async listWatches(chatId, activeOnly = true) {
      const key = String(chatId);
      if (!db) return memWatches(key).filter((row) => !activeOnly || row.active);
      return run('watchlist_entries', 'find', (col) => col.find({ chatId: key, ...(activeOnly ? { active: true } : {}) }).toArray(), () => memWatches(key).filter((row) => !activeOnly || row.active));
    },

    async listActiveWatches() {
      if (!db) return Array.from(mem.watches.values()).flat().filter((row) => row.active);
      return run('watchlist_entries', 'findActive', (col) => col.find({ active: true }).toArray(), () => Array.from(mem.watches.values()).flat().filter((row) => row.active));
    },

    async saveSnapshot(entryId, snapshot) {
      const key = String(entryId);
      const mutable = cleanMutable({ entryId: key, snapshot, updatedAt: now() });
      mem.snapshots.set(key, mutable);
      return run('market_snapshots', 'updateOne', (col) => col.updateOne(
        { entryId: key },
        { $setOnInsert: { }, $set: mutable },
        { upsert: true },
      ), () => null);
    },

    async markWatchAlert(entry, alert) {
      const at = now();
      entry.lastAlertAt = at;
      entry.updatedAt = at;
      mem.alerts.push({ ...alert, createdAt: at });
      if (mem.alerts.length > 5000) mem.alerts.splice(0, mem.alerts.length - 5000);
      await run('watchlist_entries', 'updateOne', (col) => col.updateOne(
        { shortId: entry.shortId, chatId: String(entry.chatId) },
        { $set: { lastAlertAt: at, updatedAt: at } },
      ), () => null);
      return run('alert_history', 'insertOne', (col) => col.insertOne({ ...alert, }), () => null);
    },

    async saveScanReport(chatId, userId, report) {
      const row = { ...report, chatId: String(chatId), userId: String(userId || ''), createdAt: now() };
      mem.scans.push(row);
      if (mem.scans.length > 500) mem.scans.splice(0, mem.scans.length - 500);
      if (!db) return row;
      return run('scan_reports', 'insertOne', async (col) => {
        await col.insertOne(row);
        return row;
      }, () => row);
    },

    async getLatestScanByTarget(target) {
      const key = String(target || '').trim().toLowerCase();
      if (!db) return [...mem.scans].reverse().find((row) => row.targetKey === key || String(row.target).toLowerCase() === key) || null;
      return run('scan_reports', 'findOne', (col) => col.findOne({ $or: [{ targetKey: key }, { target }] }, { sort: { createdAt: -1 } }), () => null);
    },

    async createSnipe(data) {
      if (!db) return null;
      const at = now();
      const row = cleanMutable({ ...data, shortId: shortId(), chatId: String(data.chatId), ownerUserId: String(data.ownerUserId || ''), createdAt: at, updatedAt: at });
      row.createdAt = at;
      await run('snipe_entries', 'insertOne', (col) => col.insertOne(row), () => null);
      return row;
    },

    async getSnipe(chatId, selector) {
      if (!db) return null;
      const key = String(selector || '').trim();
      return run('snipe_entries', 'findOne', (col) => col.findOne({ chatId: String(chatId), $or: [{ shortId: key }, { target: key }] }), () => null);
    },

    async updateSnipe(shortIdValue, patch) {
      if (!db) return null;
      const mutable = cleanMutable({ ...patch, updatedAt: now() });
      return run('snipe_entries', 'updateOne', (col) => col.updateOne({ shortId: String(shortIdValue) }, { $set: mutable }), () => null);
    },

    async listSnipes(chatId) {
      if (!db) return [];
      return run('snipe_entries', 'find', (col) => col.find({ chatId: String(chatId) }).sort({ createdAt: -1 }).limit(25).toArray(), () => []);
    },

    async listActiveSnipes() {
      if (!db) return [];
      return run('snipe_entries', 'findActive', (col) => col.find({ status: 'active' }).toArray(), () => []);
    },

    async createTrade(data) {
      if (!db) return null;
      const at = now();
      const row = cleanMutable({ ...data, shortId: shortId(), chatId: String(data.chatId), ownerUserId: String(data.ownerUserId || ''), createdAt: at, updatedAt: at });
      row.createdAt = at;
      await run('trade_history', 'insertOne', (col) => col.insertOne(row), () => null);
      return row;
    },

    async getTrade(chatId, selector) {
      if (!db) return null;
      return run('trade_history', 'findOne', (col) => col.findOne({ chatId: String(chatId), shortId: String(selector) }), () => null);
    },

    async updateTrade(shortIdValue, patch) {
      if (!db) return null;
      const mutable = cleanMutable({ ...patch, updatedAt: now() });
      return run('trade_history', 'updateOne', (col) => col.updateOne({ shortId: String(shortIdValue) }, { $set: mutable }), () => null);
    },
  };
}
