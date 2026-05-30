import { InlineKeyboard } from 'grammy';
import { cfg, tradingConfigSummary } from '../lib/config.js';
import { requireAdminForMutation } from '../services/permissions.js';
import { formatRiskReport } from '../services/format.js';
import { scanRisk } from '../services/risk.js';

export default function register(bot, { store }) {
  bot.command('snipe', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;

    const parts = String(ctx.match || '').trim().split(/\s+/).filter(Boolean);
    const target = parts[0] || '';
    const amount = parts[1] || String(cfg.TRADE_MAX_SPEND || 0.05);
    if (!target) {
      await ctx.reply('Usage: /snipe <contract-or-url> [amount]');
      return;
    }
    if (!store.hasDb) {
      await ctx.reply('MongoDB is required to persist snipes. Add MONGODB_URI, then try again. You can still use /scan for read-only risk checks.');
      return;
    }

    const settings = await store.getSettings(ctx.chat.id);
    const risk = await scanRisk(target, settings);
    await store.saveScanReport(ctx.chat.id, ctx.from?.id, risk);
    const trading = tradingConfigSummary(risk.resolved?.chain);
    const status = trading.ready ? 'pending_confirmation' : 'preview_only';
    const row = await store.createSnipe({
      chatId: ctx.chat.id,
      ownerUserId: ctx.from?.id,
      target,
      chain: risk.resolved?.chain || cfg.DEFAULT_CHAIN,
      amount,
      slippageBps: settings.defaultSlippageBps,
      status,
      riskSnapshot: risk,
      latestRiskSnapshot: risk,
    });

    const lines = [
      formatRiskReport(risk),
      '',
      `Snipe id: ${row.shortId}`,
      `Amount: ${amount}`,
      `Slippage: ${settings.defaultSlippageBps} bps`,
      `Trading ready: ${trading.ready ? 'yes' : 'no'}`,
    ];

    if (!trading.ready) {
      lines.push('Snipe saved as preview only. It will not execute until trading is enabled and wallet/RPC configuration is present.');
      await ctx.reply(lines.join('\n'));
      return;
    }

    if (risk.verdict === 'UNSAFE') {
      lines.push('UNSAFE verdict. This snipe is not active by default. Only confirm if you fully understand the risks.');
    } else if (risk.verdict === 'CAUTION') {
      lines.push('CAUTION verdict. Explicit confirmation is required before activation.');
    } else {
      lines.push('SAFE verdict based on available data. Confirmation is still required before activation.');
    }

    const keyboard = new InlineKeyboard()
      .text('Confirm snipe', `snipe_confirm:${row.shortId}`)
      .text('Cancel', `snipe_cancel:${row.shortId}`);
    await ctx.reply(lines.join('\n'), { reply_markup: keyboard });
  });
}
