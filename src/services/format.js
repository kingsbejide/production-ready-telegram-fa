export function money(n) {
  const value = Number(n || 0);
  if (!Number.isFinite(value)) return '$0';
  return '$' + value.toLocaleString('en-US', { maximumFractionDigits: value < 1 ? 6 : 0 });
}

export function pct(n) {
  const value = Number(n || 0);
  return `${value.toFixed(2)}%`;
}

export function formatPairName(snapshot) {
  const base = snapshot?.baseToken?.symbol || snapshot?.symbol || snapshot?.baseToken?.name || 'Token';
  const quote = snapshot?.quoteToken?.symbol || '';
  return quote ? `${base}/${quote}` : String(base);
}

export function formatWatch(row) {
  return `${row.shortId}  ${row.targetType}: ${row.target}`;
}

export function formatSettings(settings) {
  return [
    `Alert liquidity: ${money(settings.liquidityUsd)}`,
    `Alert price change 24h: ${pct(settings.priceChangePct)}`,
    `Alert volume 24h: ${money(settings.volume24hUsd)}`,
    `Alert market cap: ${money(settings.marketCapUsd)}`,
    `Default slippage: ${settings.defaultSlippageBps} bps`,
    `Max spend: ${settings.maxSpend}`,
    `Minimum liquidity: ${money(settings.minLiquidityUsd)}`,
    `Max buy tax: ${pct(settings.maxBuyTaxPct)}`,
    `Max sell tax: ${pct(settings.maxSellTaxPct)}`,
    `Minimum risk score: ${settings.minRiskScore}`,
    `Poll speed: ${settings.pollIntervalSec}s`,
    `Snipe poll speed: ${settings.snipePollIntervalSec}s`,
    `Paused: ${settings.paused ? 'yes' : 'no'}`,
  ].join('\n');
}

export function formatRiskReport(report) {
  const r = report?.resolved || {};
  const m = report?.market || {};
  return [
    `Risk verdict: ${report.verdict} (${report.score}/100)`,
    `Token: ${r.symbol || 'Token'} ${r.name ? `(${r.name})` : ''}`,
    `Chain: ${r.chain || 'unknown'}`,
    `Token address: ${r.tokenAddress || 'unknown'}`,
    `Pair: ${r.marketPair || r.pairAddress || 'unknown'}`,
    `DEX: ${r.dex || 'unknown'}`,
    `Price: ${money(m.priceUsd)}`,
    `Liquidity: ${money(m.liquidityUsd)}`,
    `Volume 24h: ${money(m.volume24hUsd)}`,
    `FDV/MCap: ${money(m.marketCapUsd || m.fdvUsd)}`,
    `Age: ${m.ageHours === null || m.ageHours === undefined ? 'unknown' : `${m.ageHours.toFixed(1)}h`}`,
    `Buys/Sells 24h: ${m.buys24h || 0}/${m.sells24h || 0}`,
    `Price change 24h: ${pct(m.priceChange24hPct)}`,
    `Red flags: ${report.redFlags.length ? report.redFlags.slice(0, 8).join('; ') : 'none'}`,
    `Missing data: ${report.missingData.length ? report.missingData.slice(0, 8).join('; ') : 'none'}`,
    `Explanation: ${report.explanation}`,
    m.url ? `Chart: ${m.url}` : '',
    'This scan is read-only and does not guarantee safety or profit.',
  ].filter(Boolean).join('\n');
}

export function formatSnipe(row) {
  const risk = row.riskSnapshot || {};
  const resolved = risk.resolved || {};
  const created = row.createdAt ? new Date(row.createdAt).toISOString() : 'unknown';
  return `${row.shortId}  ${resolved.symbol || row.target}  ${resolved.chain || row.chain || 'unknown'}  amount ${row.amount}  ${row.status}  ${risk.verdict || 'not scanned'}  ${created}`;
}

export function formatAlert(snapshot, reasons) {
  const lines = [
    `Token Sniper alert: ${formatPairName(snapshot)}`,
    `Matched: ${reasons.join(', ')}`,
    `Price: ${money(snapshot.priceUsd)}`,
    `Liquidity: ${money(snapshot.liquidityUsd)}`,
    `Volume 24h: ${money(snapshot.volume24hUsd)}`,
    `Market cap: ${money(snapshot.marketCapUsd)}`,
    `Change 24h: ${pct(snapshot.priceChange24hPct)}`,
  ];
  if (snapshot.risk?.verdict) lines.push(`Latest risk: ${snapshot.risk.verdict} (${snapshot.risk.score}/100)`);
  if (snapshot.url) lines.push(`Chart: ${snapshot.url}`);
  lines.push('Safety: alerts and guarded previews only. Never assume profit or safety.');
  return lines.join('\n');
}
