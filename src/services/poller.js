import { cfg } from '../lib/config.js';
import { log, safeErr } from '../lib/log.js';
import { fetchMarket } from './market.js';
import { formatAlert } from './format.js';
import { scanRisk } from './risk.js';
import { executeTrade, tradingStatus } from './trading.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function shouldAlert(snapshot, settings) {
  const reasons = [];
  if (settings.liquidityUsd > 0 && snapshot.liquidityUsd >= settings.liquidityUsd) reasons.push('liquidity');
  if (settings.volume24hUsd > 0 && snapshot.volume24hUsd >= settings.volume24hUsd) reasons.push('volume');
  if (settings.marketCapUsd > 0 && snapshot.marketCapUsd >= settings.marketCapUsd) reasons.push('market cap');
  if (settings.priceChangePct > 0 && Math.abs(snapshot.priceChange24hPct) >= settings.priceChangePct) reasons.push('price move');
  return reasons;
}

export function createPoller({ bot, store }) {
  let running = false;
  let stopped = false;
  let cycles = 0;
  let lastCycleAt = null;
  let lastSnipeCycleAt = null;
  let lastTradeError = '';
  let lastError = '';
  let lastMemLog = 0;
  const lastPollByChat = new Map();

  async function sendAlert(chatId, text) {
    log.info('alert send attempt', { chatId: String(chatId), rich: true });
    try {
      await bot.api.sendMessage(chatId, text, { link_preview_options: { is_disabled: false } });
    } catch (err) {
      log.warn('rich alert failed, falling back to plain message', { chatId: String(chatId), err: safeErr(err) });
      try {
        await bot.api.sendMessage(chatId, text.replace(/https?:\/\/\S+/g, '').trim());
      } catch (fallbackErr) {
        log.error('plain alert send failed', { chatId: String(chatId), err: safeErr(fallbackErr) });
      }
    }
  }

  async function watchCycle(active, now) {
    for (const entry of active) {
      const settings = await store.getSettings(entry.chatId);
      if (settings.paused) continue;

      const lastChatPoll = lastPollByChat.get(String(entry.chatId)) || 0;
      if (now - lastChatPoll < settings.pollIntervalSec * 1000) continue;
      lastPollByChat.set(String(entry.chatId), now);

      try {
        const snapshot = await fetchMarket(entry.target);
        const latestRisk = await store.getLatestScanByTarget(entry.target);
        if (latestRisk) snapshot.risk = { verdict: latestRisk.verdict, score: latestRisk.score };
        await store.saveSnapshot(entry.shortId, snapshot);
        const reasons = shouldAlert(snapshot, settings);
        if (reasons.length === 0) continue;

        const lastAlertMs = entry.lastAlertAt ? new Date(entry.lastAlertAt).getTime() : 0;
        if (now - lastAlertMs < settings.alertCooldownSec * 1000) continue;

        const message = formatAlert(snapshot, reasons);
        await sendAlert(entry.chatId, message);
        await store.markWatchAlert(entry, {
          chatId: String(entry.chatId),
          entryId: entry.shortId,
          target: entry.target,
          reasons,
          snapshot,
        });
      } catch (err) {
        lastError = safeErr(err);
        log.warn('poll entry failed', { chatId: String(entry.chatId), entryId: entry.shortId, err: lastError });
      }
    }
  }

  async function snipeCycle() {
    lastSnipeCycleAt = new Date();
    const snipes = await store.listActiveSnipes();
    log.info('active snipe checks', { activeSnipeCount: snipes.length });

    for (const snipe of snipes) {
      try {
        const settings = await store.getSettings(snipe.chatId);
        const risk = await scanRisk(snipe.target, settings);
        await store.updateSnipe(snipe.shortId, { latestRiskSnapshot: risk, chain: risk.resolved?.chain || snipe.chain });

        if (risk.verdict !== 'SAFE' || risk.score < Number(settings.minRiskScore || 70)) {
          continue;
        }
        if (Number(risk.market?.liquidityUsd || 0) < Number(settings.minLiquidityUsd || 0)) {
          continue;
        }

        const status = tradingStatus(risk.resolved?.chain);
        if (!status.ready) {
          lastTradeError = 'Trading disabled or missing wallet/RPC configuration.';
          await store.updateSnipe(snipe.shortId, { status: 'blocked_config', lastError: lastTradeError });
          continue;
        }

        const result = await executeTrade({ side: 'buy', amount: snipe.amount, target: snipe.target, risk });
        if (result.ok) {
          await store.updateSnipe(snipe.shortId, { status: 'completed', txId: result.txId || '', completedAt: new Date() });
          await bot.api.sendMessage(snipe.chatId, `Snipe ${snipe.shortId} completed. Tx: ${result.txId || 'submitted'}`);
        } else {
          lastTradeError = result.reason || 'Trade execution failed.';
          await store.updateSnipe(snipe.shortId, { status: 'failed', lastError: lastTradeError });
        }
      } catch (err) {
        lastTradeError = safeErr(err);
        log.warn('snipe check failed', { snipeId: snipe.shortId, err: lastTradeError });
      }
    }
  }

  async function cycle() {
    cycles += 1;
    lastCycleAt = new Date();
    log.info('market polling cycle', { cycle: cycles });
    const active = await store.listActiveWatches();
    const now = Date.now();
    await watchCycle(active, now);
    await snipeCycle();

    if (Date.now() - lastMemLog > 60000) {
      lastMemLog = Date.now();
      const m = process.memoryUsage();
      log.info('memory usage', { rssMB: Math.round(m.rss / 1e6), heapUsedMB: Math.round(m.heapUsed / 1e6) });
    }
  }

  async function start() {
    if (running) return;
    running = true;
    stopped = false;
    log.info('market polling started', { minIntervalSec: cfg.POLL_MIN_INTERVAL_SEC });
    while (!stopped) {
      try {
        await cycle();
      } catch (err) {
        lastError = safeErr(err);
        log.error('polling cycle failure', { err: lastError });
      }
      await sleep(cfg.POLL_MIN_INTERVAL_SEC * 1000);
    }
    running = false;
  }

  function stop() {
    stopped = true;
  }

  function state() {
    return {
      running,
      cycles,
      lastCycleAt,
      lastSnipeCycleAt,
      lastTradeError,
      lastError,
    };
  }

  return { start, stop, state };
}
