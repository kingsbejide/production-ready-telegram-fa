Token Sniper Bot

Token Sniper is a Telegram liquidity and launch monitoring assistant. Users and group admins can add token contracts or DEX pair URLs to a watchlist. The bot polls DEX Screener first and falls back to GeckoTerminal when needed. It sends concise Telegram alerts when liquidity, price movement, 24h volume, or market-cap thresholds are met.

Safety limitations

This bot is alert-only. It does not store private keys, seed phrases, wallet credentials, API trading keys, or execute trades. Alerts may include external chart links. Users are responsible for verifying every token and every external site before taking action.

Commands

/start
Shows the welcome message, safety summary, and main commands.
Usage: /start

/help
Shows all public commands and group admin rules.
Usage: /help

/watch <contract-or-dex-pair-url>
Adds a token contract, search query, DEX Screener pair URL, or GeckoTerminal pool URL to the current chat watchlist.
Usage: /watch 0x123...
Usage: /watch https://dexscreener.com/ethereum/0xpair...
Group rule: Telegram chat admins only.

/unwatch <id-or-target>
Removes an active watch entry by watch id or exact target.
Usage: /unwatch a1b2c3d4
Group rule: Telegram chat admins only.

/list
Shows active watch entries for the current chat.
Usage: /list
Group rule: read-only, available to regular members.

/settings
Shows current thresholds and polling speed.
Usage: /settings

/settings liquidity|price|volume|mcap|speed <number>
Updates one threshold or polling speed.
Examples:
/settings liquidity 25000
/settings price 15
/settings volume 100000
/settings mcap 1000000
/settings speed 30
Group rule: Telegram chat admins only.

/status
Shows storage mode, polling state, active watches, cycle count, and last polling error.
Usage: /status
Group rule: read-only, available to regular members.

/pause
Pauses alerts for the current chat.
Usage: /pause
Group rule: Telegram chat admins only.

/resume
Resumes alerts for the current chat.
Usage: /resume
Group rule: Telegram chat admins only.

Admin rules

In private chats, the user can manage their own watchlist and settings. In group and supergroup chats, only Telegram chat administrators can run mutation commands: /watch, /unwatch, /settings updates, /pause, and /resume. Regular group members may use /help, /list, and /status.

Environment variables

TELEGRAM_BOT_TOKEN
Required. Telegram bot token from BotFather. The bot exits with a clear message if this is missing.

MONGODB_URI
Recommended for production. MongoDB connection string used to persist chats, settings, watchlist entries, market snapshots, and alert history. If missing, the bot runs with an in-memory fallback, but state is lost on restart.

POLL_MIN_INTERVAL_SEC
Optional. Minimum loop delay for the market poller. Default is 15 seconds.

MARKET_TIMEOUT_MS
Optional. Timeout for market-data provider calls. Default is 10000 ms.

CONCURRENCY
Optional. Telegram runner concurrency. Default is 20.

MongoDB collections

chats: Telegram chat metadata.
chat_settings: per-chat thresholds, polling speed, cooldowns, and pause state.
watchlist_entries: active and inactive watch targets.
market_snapshots: latest normalized market snapshot per watch entry.
alert_history: alert records with reasons and snapshot data.

MongoDB write safety

Updates use createdAt only in $setOnInsert and updatedAt in $set. Mutable objects remove _id and createdAt before $set. The project does not create or modify the default _id index.

Setup

1) Install dependencies with npm install.
2) Copy .env.sample to .env.
3) Set TELEGRAM_BOT_TOKEN.
4) Set MONGODB_URI for production persistence.
5) Run npm run dev locally or npm start in production.

Deployment notes

The bot is a single Node.js process. It uses grammY long polling with @grammyjs/runner. On startup it clears any Telegram webhook with drop_pending_updates to avoid webhook and polling conflicts. If polling fails or Telegram returns a conflict during deploy overlap, the process backs off and retries instead of tight-looping.

Operational logging

Startup logs show only boolean environment sanity checks, never secrets. The bot logs MongoDB connection failures, market provider failures, polling start and cycles, rate-limit or timeout failures, alert send attempts, and Telegram message fallback attempts. Error extraction uses err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err).

Market data providers

The bot tries DEX Screener first. If DEX Screener fails or returns no pair, it tries GeckoTerminal. Provider failures are logged and do not crash the process.
