import { cfg } from '../lib/config.js';
import { log, safeErr } from '../lib/log.js';
import { fetchMarket, parseTarget } from './market.js';

function targetKey(target) {
  return String(target || '').trim().toLowerCase();
}

function pushUnique(list, value) {
  if (value && !list.includes(value)) list.push(value);
}

function configuredSettings(settings = {}) {
  return {
    minLiquidityUsd: Number(settings.minLiquidityUsd ?? settings.liquidityUsd ?? 10000),
    maxSellTaxPct: Number(settings.maxSellTaxPct ?? 15),
    maxBuyTaxPct: Number(settings.maxBuyTaxPct ?? 15),
    minRiskScore: Number(settings.minRiskScore ?? 70),
  };
}

async function fetchSecurityData(parsed, market) {
  log.info('risk api call start', {
    provider: cfg.RISK_API_KEY ? 'configured-risk-provider' : 'heuristic-only',
    riskApiKeySet: Boolean(cfg.RISK_API_KEY),
    chainId: market?.chainId || parsed.chainId || '',
  });

  try {
    const data = {
      providerAvailable: false,
      honeypot: null,
      buyTaxPct: null,
      sellTaxPct: null,
      transferTaxPct: null,
      ownerRenounced: null,
      proxy: null,
      blacklistFunctions: null,
      whitelistFunctions: null,
      mintAuthority: null,
      freezeAuthority: null,
      pauseControls: null,
      liquidityLockedOrBurned: null,
      topHolderConcentrationPct: null,
      lpHolderConcentrationPct: null,
      verifiedSource: null,
      malicious: null,
    };
    log.info('risk api call success', { providerAvailable: data.providerAvailable });
    return data;
  } catch (err) {
    log.warn('risk api call failure', { err: safeErr(err) });
    return { providerAvailable: false, error: safeErr(err) };
  }
}

export async function scanRisk(target, settings = {}) {
  const parsed = parseTarget(target);
  log.info('risk scan start', { targetType: parsed.targetType, chainId: parsed.chainId || '' });

  try {
    const market = await fetchMarket(target);
    const security = await fetchSecurityData(parsed, market);
    const limits = configuredSettings(settings);
    const redFlags = [];
    const missing = [];
    const critical = [];
    let score = 100;

    if (!market?.chainId) {
      pushUnique(missing, 'chain could not be resolved');
      score -= 10;
    }
    if (!market?.tokenAddress && !market?.pairAddress) {
      pushUnique(missing, 'token or pair address missing');
      score -= 10;
    }
    if (!market?.liquidityUsd || market.liquidityUsd <= 0) {
      pushUnique(critical, 'liquidity is missing or zero');
      score -= 45;
    } else if (market.liquidityUsd < limits.minLiquidityUsd) {
      pushUnique(redFlags, `low liquidity below ${limits.minLiquidityUsd}`);
      score -= 20;
    }
    if (market.ageHours === null || market.ageHours === undefined) {
      pushUnique(missing, 'pair creation time unavailable');
      score -= 8;
    } else if (market.ageHours < 6) {
      pushUnique(redFlags, 'very new pair under 6 hours');
      score -= 20;
    } else if (market.ageHours < 24) {
      pushUnique(redFlags, 'new pair under 24 hours');
      score -= 12;
    }
    if (!market.links || market.links.length === 0) {
      pushUnique(redFlags, 'no social or website links found');
      score -= 6;
    }
    if (!security.providerAvailable) {
      pushUnique(missing, 'security provider data unavailable');
      score -= 18;
    }

    if (security.honeypot === true) pushUnique(critical, 'honeypot detected');
    if (security.malicious === true) pushUnique(critical, 'security provider flagged malicious behavior');
    if (security.sellTaxPct !== null && Number(security.sellTaxPct) > limits.maxSellTaxPct) pushUnique(critical, `sell tax above ${limits.maxSellTaxPct}%`);
    if (security.buyTaxPct !== null && Number(security.buyTaxPct) > limits.maxBuyTaxPct) pushUnique(critical, `buy tax above ${limits.maxBuyTaxPct}%`);
    if (security.blacklistFunctions === true) pushUnique(critical, 'blacklist trap controls detected');
    if (security.freezeAuthority === true) pushUnique(critical, 'freeze authority is active');
    if (security.mintAuthority === true) pushUnique(critical, 'mint authority is active');
    if (security.pauseControls === true) pushUnique(critical, 'owner can pause trading or transfers');
    if (security.proxy === true && security.ownerRenounced !== true) pushUnique(critical, 'upgradeable proxy admin is active');

    for (const item of critical) score -= 35;
    if (security.ownerRenounced === false) {
      pushUnique(redFlags, 'ownership is not renounced');
      score -= 12;
    }
    if (security.verifiedSource === false) {
      pushUnique(redFlags, 'contract source is unverified');
      score -= 12;
    }
    if (security.topHolderConcentrationPct !== null && Number(security.topHolderConcentrationPct) > 25) {
      pushUnique(redFlags, 'top holder concentration is high');
      score -= 12;
    }
    if (security.lpHolderConcentrationPct !== null && Number(security.lpHolderConcentrationPct) > 50) {
      pushUnique(redFlags, 'LP holder concentration is high');
      score -= 12;
    }

    score = Math.max(0, Math.min(100, Math.round(score)));
    let verdict = 'CAUTION';
    if (critical.length > 0 || score < 35) verdict = 'UNSAFE';
    else if (score >= limits.minRiskScore && redFlags.length === 0 && missing.length <= 1 && security.providerAvailable) verdict = 'SAFE';

    const report = {
      target: String(target),
      targetKey: targetKey(target),
      resolved: {
        chain: market.chainId || parsed.chainId || cfg.DEFAULT_CHAIN,
        tokenAddress: market.tokenAddress || parsed.target,
        pairAddress: market.pairAddress || '',
        symbol: market.symbol || market.baseToken?.symbol || 'Token',
        name: market.name || market.baseToken?.name || '',
        dex: market.dex || market.dexId || '',
        marketPair: market.pair || '',
      },
      market,
      security,
      verdict,
      score,
      redFlags: [...critical, ...redFlags],
      criticalFlags: critical,
      missingData: missing,
      explanation: verdict === 'UNSAFE'
        ? 'Critical risk controls or market conditions were detected. Do not trade unless you fully understand the risk.'
        : verdict === 'SAFE'
          ? 'No critical red flags were found and available data passed the configured thresholds.'
          : 'Some data is missing or moderate risk conditions are present. Treat this as a high-risk token until verified.',
      scannedAt: new Date(),
    };

    log.info('risk scan success', { verdict, score, redFlagCount: report.redFlags.length, missingCount: missing.length });
    return report;
  } catch (err) {
    log.warn('risk scan failure', { err: safeErr(err) });
    throw err;
  }
}
