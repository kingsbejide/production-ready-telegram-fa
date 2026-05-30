import { requireAdminForMutation } from '../services/permissions.js';

export default function register(bot, { store }) {
  bot.command('resume', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;
    await store.setSettings(ctx.chat.id, { paused: false });
    await ctx.reply('Alerts resumed for this chat.');
  });
}
