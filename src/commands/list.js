import { formatWatch } from '../services/format.js';

export default function register(bot, { store }) {
  bot.command('list', async (ctx) => {
    await store.upsertChat(ctx);
    const rows = await store.listWatches(ctx.chat.id, true);
    if (rows.length === 0) {
      await ctx.reply('No active watch entries yet. Add one with /watch <contract-or-dex-pair-url>.');
      return;
    }
    await ctx.reply(['Active watch entries:', ...rows.slice(0, 30).map(formatWatch)].join('\n'));
  });
}
