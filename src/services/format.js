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
  const base = snapshot?.baseToken?.symbol || snapshot?.baseToken?.name || 'Token';
  const quote = snapshot?.quoteToken?.symbol || '';
  return quote ? `${base}/${quote}` : String(base);
}

export function formatWatch(row) {
  return `${row.shortId}  ${row.targetType}: ${row.target}`;
}

export function formatSettings(settings) {
  return [
    `Liquidity: ${money(settings.liquidityUsd)}`,
    `Price change 24h: ${pct(settings.priceChangePct)}`,
    `Volume 24h: ${money(settings.volume24hUsd)}`,
    `Market cap: ${money(settings.marketCapUsd)}`,
    `Poll speed: ${settings.pollIntervalSec}s`,
    `Paused: ${settings.paused ? 'yes' : 'no'}`,
  ].join('\n');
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
  if (snapshot.url) lines.push(`Chart: ${snapshot.url}`);
  lines.push('Safety: alerts only. This bot never stores wallets or executes trades.');
  return lines.join('\n');
}
