export function formatMinorCurrency(
  amountMinor: number | null | undefined,
  currency: string | null | undefined = 'INR'
): string {
  if (amountMinor === null || amountMinor === undefined) {
    return 'Needs verification';
  }
  const code = (currency || 'INR').toUpperCase();
  const major = amountMinor / 100;
  try {
    return new Intl.NumberFormat(code === 'INR' ? 'en-IN' : 'en-US', {
      style: 'currency',
      currency: code,
      maximumFractionDigits: major % 1 === 0 ? 0 : 2,
    }).format(major);
  } catch {
    return `${major.toFixed(2)} ${code}`;
  }
}

export function formatZonedDateTime(
  isoString: string | null | undefined,
  timeZone: string | null | undefined = 'Asia/Kolkata'
): string {
  if (!isoString) {
    return 'Time missing (needs verification)';
  }
  try {
    const dt = new Date(isoString);
    const tz = timeZone || 'UTC';
    const formatted = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);
    return `${formatted} (${tz})`;
  } catch {
    return isoString;
  }
}

export function formatShortTime(
  isoString: string | null | undefined,
  timeZone: string | null | undefined = 'Asia/Kolkata'
): string {
  if (!isoString) return 'TBD';
  try {
    const dt = new Date(isoString);
    const tz = timeZone || 'UTC';
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(dt);
  } catch {
    return isoString;
  }
}
