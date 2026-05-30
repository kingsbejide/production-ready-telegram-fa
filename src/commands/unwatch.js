import { requireAdminForMutation } from '../services/permissions.js';

export default function register(bot, { store }) {
  bot.command('unwatch', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;

    const arg = String(ctx.match || '').trim();
    if (!arg) {
      await ctx.reply('Usage: /unwatch <watch-id-or-exact-target>');
      return;
    }

    const removed = await store.unwatch(ctx.chat.id, arg);
    await ctx.reply(removed > 0 ? `Removed ${removed} watch entry.` : 'No matching active watch entry found.');
  });
}
