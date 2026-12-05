export function formatMoney(amountMinor?: number | null, currency = 'INR'): string {
  if (amountMinor === null || amountMinor === undefined) return '—';
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: major % 1 === 0 ? 0 : 2,
    }).format(major);
  } catch {
    return `${currency} ${major.toFixed(0)}`;
  }
}

export function formatSignedMoney(amountMinor?: number | null, currency = 'INR'): string {
  if (amountMinor === null || amountMinor === undefined) return '—';
  if (amountMinor === 0) return formatMoney(0, currency);
  const sign = amountMinor > 0 ? '+' : '-';
  return `${sign}${formatMoney(Math.abs(amountMinor), currency)}`;
}

export function formatDuration(minutes?: number | null): string {
  if (minutes === null || minutes === undefined) return '—';
  const abs = Math.abs(minutes);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatLocalTime(utcIso?: string | null, timeZone = 'Asia/Kolkata'): string {
  if (!utcIso) return 'TBD';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(new Date(utcIso));
  } catch {
    return utcIso.slice(11, 16);
  }
}

export function formatLocalDate(utcIso?: string | null, timeZone = 'Asia/Kolkata'): string {
  if (!utcIso) return 'Date TBD';
  try {
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone,
    }).format(new Date(utcIso));
  } catch {
    return utcIso.slice(0, 10);
  }
}
