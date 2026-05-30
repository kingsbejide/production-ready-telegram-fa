import { formatSnipe } from '../services/format.js';

export default function register(bot, { store }) {
  bot.command('snipes', async (ctx) => {
    await store.upsertChat(ctx);
    if (!store.hasDb) {
      await ctx.reply('Sniping persistence is disabled because MONGODB_URI is not configured.');
      return;
    }
    const rows = await store.listSnipes(ctx.chat.id);
    if (rows.length === 0) {
      await ctx.reply('No active or recent snipes for this chat.');
      return;
    }
    await ctx.reply(['Snipe targets:', ...rows.slice(0, 20).map(formatSnipe)].join('\n'));
  });
}
