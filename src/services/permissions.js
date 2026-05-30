import { log, safeErr } from '../lib/log.js';

export function isGroupChat(ctx) {
  return ctx.chat?.type === 'group' || ctx.chat?.type === 'supergroup';
}

export async function canMutate(ctx) {
  if (!isGroupChat(ctx)) return true;
  try {
    const member = await ctx.api.getChatMember(ctx.chat.id, ctx.from.id);
    return member.status === 'creator' || member.status === 'administrator';
  } catch (err) {
    log.warn('admin check failed', { chatId: String(ctx.chat?.id || ''), err: safeErr(err) });
    return false;
  }
}

export async function requireAdminForMutation(ctx) {
  if (await canMutate(ctx)) return true;
  await ctx.reply('Only Telegram chat admins can change watchlists, thresholds, or polling state in groups.');
  return false;
}
