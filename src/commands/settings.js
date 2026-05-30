import { formatSettings } from '../services/format.js';
import { requireAdminForMutation } from '../services/permissions.js';

const MAP = {
  liquidity: 'liquidityUsd',
  price: 'priceChangePct',
  volume: 'volume24hUsd',
  mcap: 'marketCapUsd',
  speed: 'pollIntervalSec',
  slippage: 'defaultSlippageBps',
  maxspend: 'maxSpend',
  minliquidity: 'minLiquidityUsd',
  maxselltax: 'maxSellTaxPct',
  maxbuytax: 'maxBuyTaxPct',
  minriskscore: 'minRiskScore',
  snipespeed: 'snipePollIntervalSec',
};

export default function register(bot, { store }) {
  bot.command('settings', async (ctx) => {
    await store.upsertChat(ctx);
    const arg = String(ctx.match || '').trim();
    const current = await store.getSettings(ctx.chat.id);

    if (!arg) {
      await ctx.reply([
        'Current settings:',
        formatSettings(current),
        '',
        'Usage: /settings liquidity|price|volume|mcap|speed|slippage|maxspend|minliquidity|maxselltax|maxbuytax|minriskscore|snipespeed <number>',
        'Examples: /settings slippage 100, /settings minliquidity 25000, /settings maxselltax 12',
      ].join('\n'));
      return;
    }

    if (!(await requireAdminForMutation(ctx))) return;

    const [name, valueRaw] = arg.split(/\s+/, 2);
    const key = MAP[String(name || '').toLowerCase()];
    const value = Number(valueRaw);
    if (!key || !Number.isFinite(value) || value < 0) {
      await ctx.reply('Usage: /settings liquidity|price|volume|mcap|speed|slippage|maxspend|minliquidity|maxselltax|maxbuytax|minriskscore|snipespeed <number>');
      return;
    }

    const patch = { [key]: key === 'pollIntervalSec' || key === 'snipePollIntervalSec' ? Math.max(10, Math.round(value)) : value };
    await store.setSettings(ctx.chat.id, patch);
    const next = await store.getSettings(ctx.chat.id);
    await ctx.reply(['Settings updated:', formatSettings(next)].join('\n'));
  });
}
