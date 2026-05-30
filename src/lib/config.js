export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  MONGODB_URI: process.env.MONGODB_URI || '',
  POLL_MIN_INTERVAL_SEC: Math.max(10, Number(process.env.POLL_MIN_INTERVAL_SEC || 15)),
  MARKET_TIMEOUT_MS: Math.max(3000, Number(process.env.MARKET_TIMEOUT_MS || 10000)),
  CONCURRENCY: Math.max(1, Math.min(50, Number(process.env.CONCURRENCY || 20))),
};
