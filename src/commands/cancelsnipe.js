import { requireAdminForMutation } from '../services/permissions.js';

export default function register(bot, { store }) {
  bot.command('cancelsnipe', async (ctx) => {
    await store.upsertChat(ctx);
    if (!(await requireAdminForMutation(ctx))) return;
    if (!store.hasDb) {
      await ctx.reply('Sniping persistence is disabled because MONGODB_URI is not configured.');
      return;
    }

    const selector = String(ctx.match || '').trim();
    if (!selector) {
      await ctx.reply('Usage: /cancelsnipe <id-or-target>');
      return;
    }

    const row = await store.getSnipe(ctx.chat.id, selector);
    if (!row || !['active', 'pending_confirmation', 'preview_only'].includes(row.status)) {
      await ctx.reply('No active or pending snipe matched that id or target.');
      return;
    }

    await store.updateSnipe(row.shortId, { status: 'cancelled', cancelledBy: String(ctx.from?.id || ''), cancelledAt: new Date() });
    await ctx.reply(`Cancelled snipe ${row.shortId}.`);
  });
}
