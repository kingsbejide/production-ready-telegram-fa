import { requireAdminForMutation } from '../services/permissions.js';

export default function register(bot, { store }) {
  bot.command('pause', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;
    await store.setSettings(ctx.chat.id, { paused: true });
    await ctx.reply('Alerts are paused for this chat. Use /resume to continue.');
  });
}
