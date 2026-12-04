const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatTimestampNow(date = new Date()): string {
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  const sec = String(date.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${sec}`;
}

export function formatDisplayDate(isoDate?: string): string {
  const date = isoDate ? new Date(`${isoDate.slice(0, 10)}T00:00:00`) : new Date();
  if (Number.isNaN(date.getTime())) {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`;
  }
  return `${String(date.getDate()).padStart(2, '0')} ${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function computeExpiryFromWindow(windowLabel: string): {
  expiryDisplay: string;
  expiresAtIso: string;
} {
  const days = windowLabel.includes('7d') ? 7 : windowLabel.includes('30d') ? 30 : 1;
  const expiry = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const iso = expiry.toISOString();
  return {
    expiryDisplay: formatDisplayDate(iso.slice(0, 10)),
    expiresAtIso: iso,
  };
}
