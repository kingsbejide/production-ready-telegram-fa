export default function register(bot) {
  bot.command('help', async (ctx) => {
    await ctx.reply([
      'Token Sniper commands:',
      '/start - welcome and safety summary',
      '/help - show this help',
      '/watch <contract-or-dex-pair-url> - add a watch entry',
      '/unwatch <id-or-target> - remove a watch entry',
      '/list - show active watch entries',
      '/settings - show thresholds',
      '/settings liquidity|price|volume|mcap|speed <number> - update thresholds or polling speed',
      '/status - show bot health and polling state',
      '/pause - pause alerts for this chat',
      '/resume - resume alerts for this chat',
      '',
      'Group rule: only Telegram chat admins can change watchlists, thresholds, or polling state. Regular members can use /help, /list, and /status.',
      'Safety: this bot sends alerts only and never executes trades.',
    ].join('\n'));
  });
}
