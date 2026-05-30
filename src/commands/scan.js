import { formatRiskReport } from '../services/format.js';
import { scanRisk } from '../services/risk.js';

async function handleScan(ctx, store) {
  await store.upsertChat(ctx);
  const target = String(ctx.match || '').trim();
  if (!target) {
    await ctx.reply('Usage: /scan <contract-or-dex-pair-url>');
    return;
  }

  const settings = await store.getSettings(ctx.chat.id);
  try {
    const report = await scanRisk(target, settings);
    await store.saveScanReport(ctx.chat.id, ctx.from?.id, report);
    await ctx.reply(formatRiskReport(report));
  } catch {
    await ctx.reply('I could not scan that target right now. Check the address or URL and try again.');
  }
}

export default function register(bot, { store }) {
  bot.command('scan', (ctx) => handleScan(ctx, store));
  bot.command('risk', (ctx) => handleScan(ctx, store));
}
