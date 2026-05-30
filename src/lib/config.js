function numberEnv(name, fallback, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const value = Number(process.env[name] || fallback);
  if (!Number.isFinite(value)) return fallback;
  return Math.max(min, Math.min(max, value));
}

function boolEnv(name, fallback = false) {
  const raw = String(process.env[name] || String(fallback)).trim().toLowerCase();
  return raw === 'true' || raw === '1' || raw === 'yes' || raw === 'on';
}

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN || '',
  MONGODB_URI: process.env.MONGODB_URI || '',
  POLL_MIN_INTERVAL_SEC: numberEnv('POLL_MIN_INTERVAL_SEC', 15, 10, 3600),
  MARKET_TIMEOUT_MS: numberEnv('MARKET_TIMEOUT_MS', 10000, 3000, 120000),
  CONCURRENCY: numberEnv('CONCURRENCY', 20, 1, 50),
  DEFAULT_CHAIN: process.env.DEFAULT_CHAIN || 'ethereum',
  TRADING_ENABLED: boolEnv('TRADING_ENABLED', false),
  EVM_RPC_URL: process.env.EVM_RPC_URL || '',
  SOLANA_RPC_URL: process.env.SOLANA_RPC_URL || '',
  TRADING_WALLET_PRIVATE_KEY: process.env.TRADING_WALLET_PRIVATE_KEY || '',
  TRADE_MAX_SPEND: numberEnv('TRADE_MAX_SPEND', 0.05, 0, 1000000),
  TRADE_DEFAULT_SLIPPAGE_BPS: numberEnv('TRADE_DEFAULT_SLIPPAGE_BPS', 100, 1, 10000),
  RISK_API_KEY: process.env.RISK_API_KEY || '',
};

export function tradingConfigSummary(chain = cfg.DEFAULT_CHAIN) {
  const normalized = String(chain || '').toLowerCase();
  const hasRpc = normalized.includes('sol') ? Boolean(cfg.SOLANA_RPC_URL) : Boolean(cfg.EVM_RPC_URL);
  return {
    tradingEnabled: cfg.TRADING_ENABLED,
    walletConfigured: Boolean(cfg.TRADING_WALLET_PRIVATE_KEY),
    evmRpcConfigured: Boolean(cfg.EVM_RPC_URL),
    solanaRpcConfigured: Boolean(cfg.SOLANA_RPC_URL),
    chainRpcConfigured: hasRpc,
    ready: Boolean(cfg.TRADING_ENABLED && cfg.TRADING_WALLET_PRIVATE_KEY && hasRpc),
  };
}
