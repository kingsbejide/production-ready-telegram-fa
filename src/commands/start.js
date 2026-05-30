export default function register(bot, { store }) {
  bot.command('start', async (ctx) => {
    await store.upsertChat(ctx);
    await ctx.reply([
      'Welcome to Token Sniper.',
      'I monitor token contracts and DEX pairs, then send alerts when liquidity, price, volume, or market-cap thresholds are met.',
      '',
      'Commands: /watch, /unwatch, /list, /settings, /status, /pause, /resume, /help',
      '',
      'Safety: alerts only. I never store private keys, seed phrases, wallet credentials, or execute trades.',
    ].join('\n'));
  });
}
