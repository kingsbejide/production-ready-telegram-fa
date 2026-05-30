Token Sniper Bot

Token Sniper is a Telegram security-first contract-address scanner, liquidity monitor, and guarded sniping or trading assistant. It preserves the original watchlist behavior while adding read-only risk scans, guarded snipe targets, and manual trade previews.

Safety limitations

This bot does not guarantee safety or profit. Risk scoring is deterministic, but it depends on available market and security data. Missing security data is treated as risk. Trading and sniping are optional and disabled by default. The bot will not submit a live trade unless TRADING_ENABLED is true and the required wallet and RPC settings are present. If configuration is incomplete, trade and snipe flows remain scan or preview only.

Risk verdict meanings

SAFE means no critical red flags were detected, liquidity and tax thresholds pass, and enough positive data is available.

CAUTION means some data is missing or moderate risks exist, such as a new pool, low liquidity, unverified source, unknown ownership, concentrated holders, moderate taxes, or incomplete metadata.

UNSAFE means a critical risk was detected or strongly inferred, such as honeypot behavior, blocked sells, extreme taxes, blacklist traps, mint or freeze danger, dangerous pause controls, suspicious proxy controls, fake or unverifiable liquidity, or malicious provider flags.

Commands

/start
Shows the welcome message, CA risk scanning summary, guarded sniping and trading summary, and main commands.
Usage: /start

/help
Shows all public commands, examples, and group admin rules.
Usage: /help

/scan <contract-or-dex-pair-url>
Runs a read-only risk scan. Accepts EVM addresses, Solana mint-like addresses, DEX Screener URLs, GeckoTerminal pool URLs, and search targets where providers can resolve them.
Examples:
/scan 0x1234567890abcdef1234567890abcdef12345678
/scan https://dexscreener.com/ethereum/0xpair

/risk <contract-or-dex-pair-url>
Alias for /scan.
Usage: /risk <contract-or-dex-pair-url>

/snipe <contract-or-url> [amount]
Creates a guarded snipe target for the current chat. The bot scans risk before saving. SAFE, CAUTION, and UNSAFE all require explicit confirmation before activation when trading is configured. If trading is disabled or setup is incomplete, the snipe is saved as preview-only and will not execute.
Usage: /snipe <contract-or-url> [amount]
Example: /snipe 0x1234567890abcdef1234567890abcdef12345678 0.05
Group rule: Telegram chat admins only.

/snipes
Lists active and recently completed, failed, cancelled, or preview-only snipe targets for the current chat. Shows id, token, chain, amount, status, latest verdict, and creation time.
Usage: /snipes
Group rule: read-only, available to regular members.

/cancelsnipe <id-or-target>
Cancels an active, pending, or preview-only snipe by id or exact target.
Usage: /cancelsnipe a1b2c3d4
Group rule: Telegram chat admins only.

/trade <buy|sell> <contract-or-url> <amount|percent>
Runs a fresh risk scan, prepares a guarded trade preview, and asks for explicit confirmation when trading is configured. The confirmation shows token, chain, side, amount, slippage, estimated output, price impact when available, gas/network estimate when available, verdict, and key risks.
Examples:
/trade buy 0x1234567890abcdef1234567890abcdef12345678 0.05
/trade sell 0x1234567890abcdef1234567890abcdef12345678 50%
Group rule: Telegram chat admins only.

/watch <contract-or-dex-pair-url>
Adds a token contract, search query, DEX Screener pair URL, or GeckoTerminal pool URL to the current chat watchlist. Existing behavior is preserved. Watch alerts may include the latest risk verdict when that target has been scanned before.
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
Shows current alert thresholds and sniper safety settings.
Usage: /settings

/settings liquidity|price|volume|mcap|speed <number>
Updates original watch alert thresholds or polling speed.
Examples:
/settings liquidity 25000
/settings price 15
/settings volume 100000
/settings mcap 1000000
/settings speed 30

/settings slippage|maxspend|minliquidity|maxselltax|maxbuytax|minriskscore|snipespeed <number>
Updates sniper and trading guard settings.
Examples:
/settings slippage 100
/settings maxspend 0.05
/settings minliquidity 25000
/settings maxselltax 12
/settings maxbuytax 12
/settings minriskscore 70
/settings snipespeed 20
Group rule: viewing is public; updates are Telegram chat admins only.

/status
Shows storage mode, trading enabled/disabled status, configured chain support booleans, active snipe count, last snipe cycle time, last trade error summary, risk API key availability, polling state, active watches, and last polling error. Secrets are never shown.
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

Group admin rules

In private chats, the user can manage their own watchlist, settings, snipes, and trade previews. In group and supergroup chats, only Telegram chat administrators can run mutation commands: /watch, /unwatch, /settings updates, /pause, /resume, /snipe, /cancelsnipe, and /trade. Regular group members can use /help, /scan, /risk, /snipes, /list, and /status.

Environment variables

TELEGRAM_BOT_TOKEN
Required. Telegram bot token from BotFather. The bot exits with a clear message if this is missing.

MONGODB_URI
Recommended for production and required for sniping or trade history persistence. MongoDB stores chats, settings, watch entries, scan reports, snipe entries, trade history, snapshots, and alerts. If missing, watch alerts still use the existing in-memory fallback, but sniping and trade history are disabled with a clear status message.

TRADING_ENABLED
Optional. Defaults to false. Must be true before any live execution path is considered.

DEFAULT_CHAIN
Optional. Defaults to ethereum. Used when an address does not include chain context.

EVM_RPC_URL
Optional. EVM RPC endpoint. Required for EVM live trading readiness.

SOLANA_RPC_URL
Optional. Solana RPC endpoint. Required for Solana live trading readiness.

TRADING_WALLET_PRIVATE_KEY
Optional secret. Required for live trading readiness. The bot never logs this value and never displays it in Telegram.

TRADE_MAX_SPEND
Optional. Default maximum trade spend used by quick snipe flows. Defaults to 0.05.

TRADE_DEFAULT_SLIPPAGE_BPS
Optional. Default slippage in basis points. Defaults to 100.

RISK_API_KEY
Optional secret. Indicates external risk provider availability. If missing, deterministic heuristic scanning still works but missing provider data contributes to CAUTION or UNSAFE outcomes.

POLL_MIN_INTERVAL_SEC
Optional. Minimum loop delay for the market and snipe poller. Default is 15 seconds.

MARKET_TIMEOUT_MS
Optional. Timeout for market-data provider calls. Default is 10000 ms.

CONCURRENCY
Optional. Telegram runner concurrency. Default is 20.

MongoDB collections

chats: Telegram chat metadata.
chat_settings: per-chat alert and sniper settings.
watchlist_entries: active and inactive watch targets.
market_snapshots: latest normalized market snapshot per watch entry.
alert_history: alert records with reasons and snapshot data.
scan_reports: risk scan reports and deterministic verdict snapshots.
snipe_entries: guarded snipe targets with status, risk snapshot, amount, slippage, chat id, owner id, createdAt, and updatedAt.
trade_history: manual trade previews, confirmations, execution attempts, and final status.

MongoDB write safety

Updates use createdAt only in $setOnInsert and updatedAt in $set. Mutable objects remove _id and createdAt before $set. The project does not create or modify the default _id index.

Setup

1) Install dependencies with npm install.
2) Copy .env.sample to .env.
3) Set TELEGRAM_BOT_TOKEN.
4) Set MONGODB_URI for production persistence and for sniping/trade history.
5) Keep TRADING_ENABLED=false unless you intentionally configure trading.
6) Set EVM_RPC_URL or SOLANA_RPC_URL and TRADING_WALLET_PRIVATE_KEY only if you understand the risk.
7) Run npm run dev locally or npm start in production.

Deployment notes

The bot is a single Node.js process. It uses grammY long polling with @grammyjs/runner. On startup it clears any Telegram webhook with drop_pending_updates to avoid webhook and polling conflicts. If Telegram returns a polling conflict during deploy overlap, the process backs off and retries instead of tight-looping.

Operational logging

Startup logs show only boolean environment sanity checks, never secrets. The bot logs MongoDB failures, risk scan starts/success/failures, trading quote and execution attempts, polling start and cycles, active snipe checks, rate-limit or timeout failures, and Telegram fallback attempts. Error extraction uses err?.response?.data?.error?.message || err?.response?.data?.message || err?.message || String(err).

Market data providers

The bot tries DEX Screener first. If DEX Screener fails or returns no pair, it tries GeckoTerminal. Provider failures are logged and do not crash the process.
