export default function register(bot, { store, poller }) {
  bot.command('status', async (ctx) => {
    await store.upsertChat(ctx);
    const rows = await store.listWatches(ctx.chat.id, true);
    const settings = await store.getSettings(ctx.chat.id);
    const state = poller.state();
    await ctx.reply([
      'Token Sniper status:',
      `Storage: ${store.hasDb ? 'MongoDB' : 'in-memory fallback'}`,
      `Polling: ${state.running ? 'running' : 'stopped'}`,
      `Paused: ${settings.paused ? 'yes' : 'no'}`,
      `Polling cycles: ${state.cycles}`,
      `Last cycle: ${state.lastCycleAt ? state.lastCycleAt.toISOString() : 'not yet'}`,
      `Active watches: ${rows.length}`,
      `Last error: ${state.lastError || 'none'}`,
    ].join('\n'));
  });
}
