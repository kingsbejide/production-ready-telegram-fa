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
    if (/^0x[a-fA-F0-9]{40}$/.test(raw)) return { target: raw, targetType: 'evm_contract', chainId: cfg.DEFAULT_CHAIN };
    if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(raw)) return { target: raw, targetType: 'solana_mint', chainId: 'solana' };
    return { target: raw, targetType: raw.startsWith('0x') ? 'contract' : 'query', chainId: cfg.DEFAULT_CHAIN };
  }
}

function normalizeDex(pair) {
  if (!pair) return null;
  const createdAtMs = Number(pair.pairCreatedAt || 0);
  return {
    provider: 'dexscreener',
    chainId: pair.chainId || '',
    dexId: pair.dexId || '',
    dex: pair.dexId || '',
    pairAddress: pair.pairAddress || '',
    tokenAddress: pair.baseToken?.address || '',
    baseToken: pair.baseToken || {},
    quoteToken: pair.quoteToken || {},
    name: pair.baseToken?.name || '',
    symbol: pair.baseToken?.symbol || '',
    pair: `${pair.baseToken?.symbol || 'TOKEN'}/${pair.quoteToken?.symbol || ''}`.replace(/\/$/, ''),
    priceUsd: Number(pair.priceUsd || 0),
    liquidityUsd: Number(pair.liquidity?.usd || 0),
    volume24hUsd: Number(pair.volume?.h24 || 0),
    marketCapUsd: Number(pair.marketCap || pair.fdv || 0),
    fdvUsd: Number(pair.fdv || 0),
    priceChange5mPct: Number(pair.priceChange?.m5 || 0),
    priceChange1hPct: Number(pair.priceChange?.h1 || 0),
    priceChange6hPct: Number(pair.priceChange?.h6 || 0),
    priceChange24hPct: Number(pair.priceChange?.h24 || 0),
    buys24h: Number(pair.txns?.h24?.buys || 0),
    sells24h: Number(pair.txns?.h24?.sells || 0),
    pairCreatedAt: createdAtMs ? new Date(createdAtMs).toISOString() : '',
    ageHours: createdAtMs ? Math.max(0, (Date.now() - createdAtMs) / 3600000) : null,
    links: pair.info?.websites || pair.info?.socials || [],
    url: pair.url || '',
  };
}

function normalizeGecko(row) {
  if (!row?.attributes) return null;
  const a = row.attributes;
  const createdAt = a.pool_created_at ? new Date(a.pool_created_at) : null;
  return {
    provider: 'geckoterminal',
    chainId: row.relationships?.network?.data?.id || '',
    dexId: row.relationships?.dex?.data?.id || '',
    dex: row.relationships?.dex?.data?.id || '',
    pairAddress: a.address || row.id || '',
    tokenAddress: '',
    baseToken: { symbol: a.name || 'Token', name: a.name || '' },
    quoteToken: {},
    name: a.name || '',
    symbol: a.name || '',
    pair: a.name || 'Token',
    priceUsd: Number(a.base_token_price_usd || 0),
    liquidityUsd: Number(a.reserve_in_usd || 0),
    volume24hUsd: Number(a.volume_usd?.h24 || 0),
    marketCapUsd: Number(a.market_cap_usd || a.fdv_usd || 0),
    fdvUsd: Number(a.fdv_usd || 0),
    priceChange5mPct: Number(a.price_change_percentage?.m5 || 0),
    priceChange1hPct: Number(a.price_change_percentage?.h1 || 0),
    priceChange6hPct: Number(a.price_change_percentage?.h6 || 0),
    priceChange24hPct: Number(a.price_change_percentage?.h24 || 0),
    buys24h: Number(a.transactions?.h24?.buys || 0),
    sells24h: Number(a.transactions?.h24?.sells || 0),
    pairCreatedAt: createdAt ? createdAt.toISOString() : '',
    ageHours: createdAt ? Math.max(0, (Date.now() - createdAt.getTime()) / 3600000) : null,
    links: [],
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
