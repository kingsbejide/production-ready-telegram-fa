export default function register(bot) {
  bot.command('help', async (ctx) => {
    await ctx.reply([
      'Token Sniper commands:',
      '/start - welcome and safety summary',
      '/help - show this help',
      '/scan <contract-or-url> - read-only CA or pair risk scan',
      '/risk <contract-or-url> - alias for /scan',
      '/snipe <contract-or-url> [amount] - create guarded snipe target',
      '/snipes - list active and recent snipes',
      '/cancelsnipe <id-or-target> - cancel an active snipe',
      '/trade <buy|sell> <contract-or-url> <amount|percent> - guarded manual trade preview',
      '/watch <contract-or-dex-pair-url> - add a watch entry',
      '/unwatch <id-or-target> - remove a watch entry',
      '/list - show active watch entries',
      '/settings - show thresholds and sniper settings',
      '/settings slippage|maxspend|minliquidity|maxselltax|maxbuytax|minriskscore|snipespeed <number> - update sniper settings',
      '/status - show bot health, trading setup, risk availability, and polling state',
      '/pause - pause alerts for this chat',
      '/resume - resume alerts for this chat',
      '',
      'Group rule: regular members can scan, view snipes, list watches, and check status. Only Telegram chat admins can create, cancel, pause, resume, or edit snipes, trades, watchlists, and settings.',
      'Safety: scans are read-only. Trading and sniping are disabled unless TRADING_ENABLED is true and required wallet/RPC settings are present. No result guarantees safety or profit.',
    ].join('\n'));
  });
}
