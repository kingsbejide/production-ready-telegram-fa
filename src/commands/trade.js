import { InlineKeyboard } from 'grammy';
import { tradingConfigSummary } from '../lib/config.js';
import { requireAdminForMutation } from '../services/permissions.js';
import { formatRiskReport } from '../services/format.js';
import { scanRisk } from '../services/risk.js';
import { quoteTrade } from '../services/trading.js';

export default function register(bot, { store }) {
  bot.command('trade', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;

    const parts = String(ctx.match || '').trim().split(/\s+/).filter(Boolean);
    const side = String(parts[0] || '').toLowerCase();
    const target = parts[1] || '';
    const amount = parts[2] || '';
    if (!['buy', 'sell'].includes(side) || !target || !amount) {
      await ctx.reply('Usage: /trade <buy|sell> <contract-or-url> <amount|percent>');
      return;
    }
    if (!store.hasDb) {
      await ctx.reply('MongoDB is required for trade confirmation and history. Add MONGODB_URI, then try again. You can still use /scan.');
      return;
    }

    const settings = await store.getSettings(ctx.chat.id);
    const risk = await scanRisk(target, settings);
    await store.saveScanReport(ctx.chat.id, ctx.from?.id, risk);
    const quote = await quoteTrade({ side, amount, target, risk });
    const trading = tradingConfigSummary(risk.resolved?.chain);
    const row = await store.createTrade({
      chatId: ctx.chat.id,
      ownerUserId: ctx.from?.id,
      side,
      target,
      amount,
      status: trading.ready ? 'pending_confirmation' : 'preview_only',
      riskSnapshot: risk,
      quote,
    });

    const lines = [
      formatRiskReport(risk),
      '',
      `Trade id: ${row.shortId}`,
      `Side: ${side}`,
      `Amount: ${amount}`,
      `Slippage: ${quote.slippageBps} bps`,
      `Estimated output: ${quote.estimatedOutput === null ? 'unavailable' : quote.estimatedOutput}`,
      `Price impact: ${quote.priceImpactPct === null ? 'unavailable' : `${quote.priceImpactPct}%`}`,
      `Gas/network estimate: ${quote.gasEstimate || 'unavailable'}`,
      `Trading ready: ${trading.ready ? 'yes' : 'no'}`,
    ];

    if (!trading.ready) {
      lines.push('Setup required: trading is disabled or wallet/RPC configuration is missing. No trade will be submitted.');
      await ctx.reply(lines.join('\n'));
      return;
    }

    lines.push('Confirm only if you understand the risk. No safety or profit is guaranteed.');
    const keyboard = new InlineKeyboard()
      .text('Confirm trade', `trade_confirm:${row.shortId}`)
      .text('Cancel', `trade_cancel:${row.shortId}`);
    await ctx.reply(lines.join('\n'), { reply_markup: keyboard });
  });
}
