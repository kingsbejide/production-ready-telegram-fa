import { cfg, tradingConfigSummary } from '../lib/config.js';

export default function register(bot, { store }) {
  bot.command('start', async (ctx) => {
    await store.upsertChat(ctx);
    const trading = tradingConfigSummary();
    await ctx.reply([
      'Welcome to Token Sniper.',
      'I monitor token contracts and DEX pairs, scan contract-address risk, and provide guarded snipe or manual trade flows when configured.',
      '',
      'Main commands: /scan, /risk, /snipe, /snipes, /cancelsnipe, /trade, /watch, /unwatch, /list, /settings, /status, /pause, /resume, /help',
      '',
      `Trading: ${trading.ready ? 'configured' : cfg.TRADING_ENABLED ? 'enabled but setup incomplete' : 'disabled by default'}`,
      'Safety: I never guarantee safety or profit. Live trade submission is blocked unless trading is enabled and wallet/RPC setup is present.',
    ].join('\n'));
  });
}
