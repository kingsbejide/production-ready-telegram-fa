import { cfg } from '../lib/config.js';
import { log, safeErr } from '../lib/log.js';

function withTimeout(ms) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return { ctrl, clear: () => clearTimeout(timer) };
}

async function getJson(url, provider) {
  const { ctrl, clear } = withTimeout(cfg.MARKET_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      headers: { accept: 'application/json', 'user-agent': 'TokenSniperBot/1.0' },
      signal: ctrl.signal,
    });
    if (res.status === 429) log.warn('market provider rate limited', { provider, status: res.status });
    if (!res.ok) throw new Error(`${provider} HTTP ${res.status}`);
    return await res.json();
  } finally {
    clear();
  }
}

export function parseTarget(input) {
  const raw = String(input || '').trim();
  try {
    const url = new URL(raw);
    const parts = url.pathname.split('/').filter(Boolean);
    if (url.hostname.includes('dexscreener.com') && parts.length >= 2) {
      return { target: raw, targetType: 'dexscreener_pair_url', chainId: parts[0], pairAddress: parts[1] };
    }
    if (url.hostname.includes('geckoterminal.com') && parts.includes('pools')) {
      const poolIndex = parts.indexOf('pools');
      return { target: raw, targetType: 'geckoterminal_pool_url', chainId: parts[1] || '', pairAddress: parts[poolIndex + 1] || '' };
    }
    return { target: raw, targetType: 'url' };
  } catch {
    return { target: raw, targetType: raw.startsWith('0x') ? 'contract' : 'query' };
  }
}

function normalizeDex(pair) {
  if (!pair) return null;
  return {
    provider: 'dexscreener',
    chainId: pair.chainId || '',
    dexId: pair.dexId || '',
    pairAddress: pair.pairAddress || '',
    baseToken: pair.baseToken || {},
    quoteToken: pair.quoteToken || {},
    priceUsd: Number(pair.priceUsd || 0),
    liquidityUsd: Number(pair.liquidity?.usd || 0),
    volume24hUsd: Number(pair.volume?.h24 || 0),
    marketCapUsd: Number(pair.marketCap || pair.fdv || 0),
    priceChange24hPct: Number(pair.priceChange?.h24 || 0),
    url: pair.url || '',
  };
}

function normalizeGecko(row) {
  if (!row?.attributes) return null;
  const a = row.attributes;
  return {
    provider: 'geckoterminal',
    chainId: row.relationships?.network?.data?.id || '',
    dexId: row.relationships?.dex?.data?.id || '',
    pairAddress: a.address || row.id || '',
    baseToken: { symbol: a.name || 'Token' },
    quoteToken: {},
    priceUsd: Number(a.base_token_price_usd || 0),
    liquidityUsd: Number(a.reserve_in_usd || 0),
    volume24hUsd: Number(a.volume_usd?.h24 || 0),
    marketCapUsd: Number(a.market_cap_usd || a.fdv_usd || 0),
    priceChange24hPct: Number(a.price_change_percentage?.h24 || 0),
    url: `https://www.geckoterminal.com/${row.relationships?.network?.data?.id || ''}/pools/${a.address || ''}`,
  };
}

async function fetchDex(parsed) {
  if (parsed.targetType === 'dexscreener_pair_url' && parsed.chainId && parsed.pairAddress) {
    const json = await getJson(`https://api.dexscreener.com/latest/dex/pairs/${encodeURIComponent(parsed.chainId)}/${encodeURIComponent(parsed.pairAddress)}`, 'dexscreener');
    return normalizeDex(json.pair);
  }
  const json = await getJson(`https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(parsed.target)}`, 'dexscreener');
  return normalizeDex(Array.isArray(json.pairs) ? json.pairs[0] : null);
}

async function fetchGecko(parsed) {
  const json = await getJson(`https://api.geckoterminal.com/api/v2/search/pools?query=${encodeURIComponent(parsed.target)}`, 'geckoterminal');
  return normalizeGecko(Array.isArray(json.data) ? json.data[0] : null);
}

export async function fetchMarket(target) {
  const parsed = parseTarget(target);
  try {
    const dex = await fetchDex(parsed);
    if (dex) return dex;
    throw new Error('DEX Screener returned no pair');
  } catch (err) {
    log.warn('market provider failed', { provider: 'dexscreener', err: safeErr(err) });
  }

  try {
    const gecko = await fetchGecko(parsed);
    if (gecko) return gecko;
    throw new Error('GeckoTerminal returned no pool');
  } catch (err) {
    log.warn('market provider failed', { provider: 'geckoterminal', err: safeErr(err) });
    throw err;
  }
}
