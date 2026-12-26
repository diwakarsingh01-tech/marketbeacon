/**
 * Shared INR currency, Crore, and ISO 8601 date formatting utilities.
 */

const INR_ZERO_FORMATTER = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const IST_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function formatINR(value: unknown, digits = 2): string {
  if (value === null || value === undefined || value === '') {
    return 'Not available';
  }
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return 'Not available';
  }
  if (digits === 0) {
    return INR_ZERO_FORMATTER.format(num);
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: Math.max(0, digits),
  }).format(num);
}

export function formatCrore(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return 'Not available';
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num <= 0) {
    return 'Not available';
  }
  const crores = num / 10_000_000;
  return `₹${crores.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`;
}

export function formatReportedCrore(value: unknown): string {
  if (value === null || value === undefined || value === '') {
    return 'Not available';
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num === 0) {
    return 'Not available';
  }
  const sign = num < 0 ? '-' : '';
  return `${sign}₹${Math.abs(num).toLocaleString('en-IN', { maximumFractionDigits: 0 })} Cr`;
}

export function formatDateISO(input: unknown): string {
  if (input === null || input === undefined || input === '') {
    return 'Not available';
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    if (!trimmed) return 'Not available';
    if (/^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) {
      return 'Not available';
    }
    return IST_DATE_FORMATTER.format(parsed);
  }
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return 'Not available';
    return IST_DATE_FORMATTER.format(input);
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) return 'Not available';
    return IST_DATE_FORMATTER.format(parsed);
  }
  return 'Not available';
}
