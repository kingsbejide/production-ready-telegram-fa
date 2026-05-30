import { MongoClient } from 'mongodb';
import { log, safeErr } from './log.js';

let client = null;
let db = null;

export async function connectDb(mongoUri) {
  if (!mongoUri) {
    log.warn('mongodb disabled, using in-memory fallback', { collection: 'all', operation: 'connect' });
    return null;
  }
  if (db) return db;

  try {
    client = new MongoClient(mongoUri, {
      maxPoolSize: 8,
      ignoreUndefined: true,
    });
    await client.connect();
    db = client.db();
    await ensureIndexes(db);
    log.info('mongodb connected', { mongodbUriSet: true });
    return db;
  } catch (err) {
    log.error('mongodb connect failed', {
      collection: 'all',
      operation: 'connect',
      err: safeErr(err),
    });
    return null;
  }
}

async function ensureIndexes(database) {
  await database.collection('chats').createIndex({ chatId: 1 }, { unique: true });
  await database.collection('watchlist_entries').createIndex({ chatId: 1, active: 1 });
  await database.collection('watchlist_entries').createIndex({ chatId: 1, shortId: 1 }, { unique: true });
  await database.collection('chat_settings').createIndex({ chatId: 1 }, { unique: true });
  await database.collection('market_snapshots').createIndex({ entryId: 1 }, { unique: true });
  await database.collection('alert_history').createIndex({ chatId: 1, createdAt: -1 });
  await database.collection('scan_reports').createIndex({ chatId: 1, target: 1, createdAt: -1 });
  await database.collection('scan_reports').createIndex({ targetKey: 1, createdAt: -1 });
  await database.collection('snipe_entries').createIndex({ chatId: 1, status: 1, createdAt: -1 });
  await database.collection('snipe_entries').createIndex({ shortId: 1 }, { unique: true });
  await database.collection('trade_history').createIndex({ chatId: 1, createdAt: -1 });
  await database.collection('trade_history').createIndex({ shortId: 1 }, { unique: true });
}

export async function closeDb() {
  if (!client) return;
  await client.close();
  client = null;
  db = null;
}
