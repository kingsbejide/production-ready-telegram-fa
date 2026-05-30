import { parseTarget } from '../services/market.js';
import { requireAdminForMutation } from '../services/permissions.js';

export default function register(bot, { store }) {
  bot.command('watch', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;

    const arg = String(ctx.match || '').trim();
    if (!arg) {
      await ctx.reply('Usage: /watch <token-contract-or-dex-pair-url>');
      return;
    }

    const parsed = parseTarget(arg);
    const entry = await store.addWatch({
      chatId: ctx.chat.id,
      target: parsed.target,
      targetType: parsed.targetType,
      addedBy: ctx.from?.id,
    });

    await ctx.reply(`Watching ${entry.shortId}\n${entry.target}\nUse /settings to adjust alert thresholds.`);
  });
}
