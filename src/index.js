import 'dotenv/config';
import { run } from '@grammyjs/runner';

process.on('unhandledRejection', (err) => {
  console.error(JSON.stringify({ level: 'error', msg: 'unhandled rejection', err: err?.message || String(err) }));
  process.exit(1);
});

process.on('uncaughtException', (err) => {
  console.error(JSON.stringify({ level: 'error', msg: 'uncaught exception', err: err?.message || String(err) }));
  process.exit(1);
});

async function boot() {
  try {
    const { cfg } = await import('./lib/config.js');
    const { log, safeErr } = await import('./lib/log.js');
    const { connectDb, closeDb } = await import('./lib/db.js');
    const { createStore } = await import('./services/store.js');
    const { createBot } = await import('./bot.js');
    const { createPoller } = await import('./services/poller.js');
    const { registerCommands } = await import('./commands/loader.js');

    log.info('boot start', {
      telegramBotTokenSet: Boolean(cfg.TELEGRAM_BOT_TOKEN),
      mongodbUriSet: Boolean(cfg.MONGODB_URI),
      tradingEnabled: Boolean(cfg.TRADING_ENABLED),
      evmRpcUrlSet: Boolean(cfg.EVM_RPC_URL),
      solanaRpcUrlSet: Boolean(cfg.SOLANA_RPC_URL),
      riskApiKeySet: Boolean(cfg.RISK_API_KEY),
      walletPrivateKeySet: Boolean(cfg.TRADING_WALLET_PRIVATE_KEY),
    });

    if (!cfg.TELEGRAM_BOT_TOKEN) {
      console.error('TELEGRAM_BOT_TOKEN is required. Add it in your environment and redeploy.');
      process.exit(1);
    }

    const db = await connectDb(cfg.MONGODB_URI);
    const store = createStore(db);
    const bot = createBot(cfg.TELEGRAM_BOT_TOKEN);
    await bot.init();

    const poller = createPoller({ bot, store });
    await registerCommands(bot, { store, poller });

    await bot.api.setMyCommands([
      { command: 'start', description: 'Welcome and safety summary' },
      { command: 'help', description: 'Show commands and admin rules' },
      { command: 'scan', description: 'Scan token or pair risk' },
      { command: 'risk', description: 'Alias for scan' },
      { command: 'snipe', description: 'Create guarded snipe target' },
      { command: 'snipes', description: 'List snipe targets' },
      { command: 'cancelsnipe', description: 'Cancel a snipe target' },
      { command: 'trade', description: 'Guarded trade preview and confirmation' },
      { command: 'watch', description: 'Add token contract or DEX pair URL' },
      { command: 'unwatch', description: 'Remove a watch entry' },
      { command: 'list', description: 'Show active watch entries' },
      { command: 'settings', description: 'Show or update alert and sniper settings' },
      { command: 'status', description: 'Show health, trading, and polling state' },
      { command: 'pause', description: 'Admin only pause alerts' },
      { command: 'resume', description: 'Admin only resume alerts' },
    ]);

    poller.start().catch((err) => log.error('market poller stopped unexpectedly', { err: safeErr(err) }));

    let backoffMs = 2000;
    let runner = null;
    let shuttingDown = false;

    async function stop() {
      if (shuttingDown) return;
      shuttingDown = true;
      log.info('shutdown start');
      poller.stop();
      if (runner) await runner.stop();
      await closeDb();
      process.exit(0);
    }

    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);

    while (!shuttingDown) {
      try {
        log.info('telegram polling preparing');
        await bot.api.deleteWebhook({ drop_pending_updates: true });
        log.info('telegram webhook cleared', { dropPendingUpdates: true });
        runner = run(bot, { runner: { concurrency: cfg.CONCURRENCY } });
        log.info('telegram polling started', { concurrency: cfg.CONCURRENCY });
        await runner.task();
        backoffMs = 2000;
      } catch (err) {
        const msg = safeErr(err);
        log.warn('telegram polling failure', { err: msg, backoffMs });
        if (runner) {
          try { await runner.stop(); } catch {}
          runner = null;
        }
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        backoffMs = Math.min(20000, backoffMs === 2000 ? 5000 : backoffMs * 2);
      }
    }
  } catch (err) {
    console.error(JSON.stringify({ level: 'error', msg: 'boot failed', code: err?.code, err: err?.message || String(err) }));
    if (err?.code === 'ERR_MODULE_NOT_FOUND') console.error('Check that all relative ESM imports include .js and files exist.');
    process.exit(1);
  }
}

boot();
