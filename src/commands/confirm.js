import { tradingConfigSummary } from '../lib/config.js';
import { executeTrade } from '../services/trading.js';

export default function register(bot, { store }) {
  bot.callbackQuery(/^snipe_confirm:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const id = ctx.match[1];
    const row = await store.getSnipe(ctx.chat.id, id);
    if (!row) {
      await ctx.reply('That snipe no longer exists.');
      return;
    }
    const trading = tradingConfigSummary(row.chain || row.riskSnapshot?.resolved?.chain);
    if (!trading.ready) {
      await store.updateSnipe(row.shortId, { status: 'preview_only', lastError: 'Trading setup incomplete.' });
      await ctx.reply('Trading setup is incomplete. Snipe remains preview-only and will not execute.');
      return;
    }
    await store.updateSnipe(row.shortId, { status: 'active', confirmedBy: String(ctx.from?.id || ''), confirmedAt: new Date() });
    await ctx.reply(`Snipe ${row.shortId} is active. It will only execute if future risk and market checks pass.`);
  });

  bot.callbackQuery(/^snipe_cancel:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const id = ctx.match[1];
    const row = await store.getSnipe(ctx.chat.id, id);
    if (row) await store.updateSnipe(row.shortId, { status: 'cancelled', cancelledBy: String(ctx.from?.id || ''), cancelledAt: new Date() });
    await ctx.reply('Snipe cancelled.');
  });

  bot.callbackQuery(/^trade_confirm:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const id = ctx.match[1];
    const row = await store.getTrade(ctx.chat.id, id);
    if (!row) {
      await ctx.reply('That trade request no longer exists.');
      return;
    }
    const result = await executeTrade({ side: row.side, amount: row.amount, target: row.target, risk: row.riskSnapshot });
    await store.updateTrade(row.shortId, {
      status: result.ok ? 'submitted' : 'failed',
      txId: result.txId || '',
      lastError: result.ok ? '' : result.reason,
      confirmedBy: String(ctx.from?.id || ''),
      confirmedAt: new Date(),
    });
    await ctx.reply(result.ok ? `Trade submitted. Tx: ${result.txId || 'submitted'}` : `Trade not submitted: ${result.reason}`);
  });

  bot.callbackQuery(/^trade_cancel:(.+)$/, async (ctx) => {
    await ctx.answerCallbackQuery();
    const id = ctx.match[1];
    const row = await store.getTrade(ctx.chat.id, id);
    if (row) await store.updateTrade(row.shortId, { status: 'cancelled', cancelledBy: String(ctx.from?.id || ''), cancelledAt: new Date() });
    await ctx.reply('Trade request cancelled.');
  });
}
