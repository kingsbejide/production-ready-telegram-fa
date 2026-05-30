import { cfg, tradingConfigSummary } from '../lib/config.js';
import { log, safeErr } from '../lib/log.js';

export function tradingStatus(chain) {
  return tradingConfigSummary(chain);
}

export async function quoteTrade({ side, amount, target, risk }) {
  log.info('trade quote start', {
    side,
    chain: risk?.resolved?.chain || '',
    tradingEnabled: Boolean(cfg.TRADING_ENABLED),
  });

  try {
    const price = Number(risk?.market?.priceUsd || 0);
    const numericAmount = Number(String(amount).replace('%', ''));
    const estimatedOutput = Number.isFinite(numericAmount) && price > 0 ? numericAmount / price : null;
    const quote = {
      side,
      amount: String(amount),
      target: String(target),
      estimatedOutput,
      priceImpactPct: null,
      gasEstimate: null,
      slippageBps: cfg.TRADE_DEFAULT_SLIPPAGE_BPS,
      setupReady: tradingStatus(risk?.resolved?.chain).ready,
    };
    log.info('trade quote success', { setupReady: quote.setupReady, chain: risk?.resolved?.chain || '' });
    return quote;
  } catch (err) {
    log.warn('trade quote failure', { err: safeErr(err) });
    throw err;
  }
}

export async function executeTrade({ side, amount, target, risk }) {
  const status = tradingStatus(risk?.resolved?.chain);
  log.info('trade execution start', {
    side,
    chain: risk?.resolved?.chain || '',
    tradingEnabled: status.tradingEnabled,
    walletConfigured: status.walletConfigured,
    chainRpcConfigured: status.chainRpcConfigured,
  });

  try {
    if (!status.ready) {
      const reason = 'Trading is disabled or missing wallet/RPC configuration.';
      log.warn('trade execution failure', { reason });
      return { ok: false, reason, txId: '' };
    }

    const reason = 'Live execution adapter is not configured in this security-first build. Trade was not submitted.';
    log.warn('trade execution failure', { reason });
    return { ok: false, reason, txId: '' };
  } catch (err) {
    log.warn('trade execution failure', { err: safeErr(err) });
    return { ok: false, reason: safeErr(err), txId: '' };
  }
}
