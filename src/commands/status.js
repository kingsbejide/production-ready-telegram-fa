import { cfg, tradingConfigSummary } from '../lib/config.js';

export default function register(bot, { store, poller }) {
  bot.command('status', async (ctx) => {
    await store.upsertChat(ctx);
    const rows = await store.listWatches(ctx.chat.id, true);
    const snipes = await store.listSnipes(ctx.chat.id);
    const settings = await store.getSettings(ctx.chat.id);
    const state = poller.state();
    const trading = tradingConfigSummary(settings.defaultChain);
    await ctx.reply([
      'Token Sniper status:',
      `Storage: ${store.hasDb ? 'MongoDB' : 'in-memory fallback'}`,
      `Trading enabled: ${cfg.TRADING_ENABLED ? 'true' : 'false'}`,
      `Trading ready: ${trading.ready ? 'true' : 'false'}`,
      `EVM RPC configured: ${trading.evmRpcConfigured ? 'true' : 'false'}`,
      `Solana RPC configured: ${trading.solanaRpcConfigured ? 'true' : 'false'}`,
      `Wallet configured: ${trading.walletConfigured ? 'true' : 'false'}`,
      `Risk API key set: ${cfg.RISK_API_KEY ? 'true' : 'false'}`,
      `Polling: ${state.running ? 'running' : 'stopped'}`,
      `Paused: ${settings.paused ? 'yes' : 'no'}`,
      `Polling cycles: ${state.cycles}`,
      `Last cycle: ${state.lastCycleAt ? state.lastCycleAt.toISOString() : 'not yet'}`,
      `Last snipe cycle: ${state.lastSnipeCycleAt ? state.lastSnipeCycleAt.toISOString() : 'not yet'}`,
      `Active watches: ${rows.length}`,
      `Active snipes: ${snipes.filter((row) => row.status === 'active').length}`,
      `Last trade error: ${state.lastTradeError || 'none'}`,
      `Last polling error: ${state.lastError || 'none'}`,
      store.hasDb ? '' : 'Sniping and trade history persistence are disabled until MONGODB_URI is configured.',
    ].filter(Boolean).join('\n'));
  });
}
