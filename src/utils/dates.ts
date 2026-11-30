// Utilidades de fechas operativas con zona horaria America/La_Paz
// Las fechas operativas se almacenan en YYYY-MM-DD y se muestran como DD/MM/YYYY.

export const TIMEZONE_OPERATIVA = 'America/La_Paz';

const ymdFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIMEZONE_OPERATIVA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const dateTimeFormatter = new Intl.DateTimeFormat('es-BO', {
  timeZone: TIMEZONE_OPERATIVA,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

export function getTodayLaPaz(): string {
  return ymdFormatter.format(new Date());
}

export function getCurrentYearLaPaz(): number {
  return Number(getTodayLaPaz().slice(0, 4));
}

export function normalizeDateYmd(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return trimmed;
    }
    // ISO string con tiempo (ej. proveniente de Sheets Date)
    const isoMatch = trimmed.match(/^(\d{4}-\d{2}-\d{2})T/);
    if (isoMatch) {
      return isoMatch[1];
    }
    // Formato DD/MM/YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const dd = dmyMatch[1].padStart(2, '0');
      const mm = dmyMatch[2].padStart(2, '0');
      return `${dmyMatch[3]}-${mm}-${dd}`;
    }
    const parsed = new Date(trimmed);
    if (!Number.isNaN(parsed.getTime())) {
      return ymdFormatter.format(parsed);
    }
  }
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return ymdFormatter.format(value);
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    // Número serial de Excel (base 1899-12-30)
    const excelEpoch = Date.UTC(1899, 11, 30);
    const ms = excelEpoch + Math.round(value) * 86400000;
    const d = new Date(ms);
    if (!Number.isNaN(d.getTime())) {
      return d.toISOString().slice(0, 10);
    }
  }
  return '';
}

export function isValidYmd(ymd: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return false;
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function formatDateDisplay(ymd: string | undefined | null): string {
  if (!ymd) return '—';
  const norm = normalizeDateYmd(ymd);
  if (!norm) return '—';
  const [y, m, d] = norm.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateTimeDisplay(iso: string | undefined | null): string {
  if (!iso) return 'Nunca';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dateTimeFormatter.format(dt);
}

export function parseYmdToUtcMs(ymd: string): number | null {
  if (!isValidYmd(ymd)) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

export function diffDays(fromYmd: string, toYmd: string): number | null {
  const fromMs = parseYmdToUtcMs(fromYmd);
  const toMs = parseYmdToUtcMs(toYmd);
  if (fromMs === null || toMs === null) return null;
  return Math.round((toMs - fromMs) / 86400000);
}

export function getAgeInMonths(birthYmd: string, referenceYmd?: string): number | null {
  const ref = referenceYmd || getTodayLaPaz();
  if (!isValidYmd(birthYmd) || !isValidYmd(ref)) return null;
  const [by, bm, bd] = birthYmd.split('-').map(Number);
  const [ry, rm, rd] = ref.split('-').map(Number);
  let months = (ry - by) * 12 + (rm - bm);
  if (rd < bd) months -= 1;
  return Math.max(0, months);
}

export function formatAge(birthYmd: string, referenceYmd?: string): string {
  const ref = referenceYmd || getTodayLaPaz();
  const days = diffDays(birthYmd, ref);
  if (days === null || days < 0) return '—';
  if (days < 30) {
    return days === 1 ? '1 día' : `${days} días`;
  }
  const monthsTotal = getAgeInMonths(birthYmd, ref);
  if (monthsTotal === null) return '—';
  if (monthsTotal < 12) {
    return monthsTotal === 1 ? '1 mes' : `${monthsTotal} m`;
  }
  const years = Math.floor(monthsTotal / 12);
  const remMonths = monthsTotal % 12;
  if (remMonths === 0) {
    return years === 1 ? '1 año' : `${years} años`;
  }
  return `${years} a ${remMonths} m`;
}

export function formatAgeFull(birthYmd: string, referenceYmd?: string): string {
  const ref = referenceYmd || getTodayLaPaz();
  const days = diffDays(birthYmd, ref);
  if (days === null || days < 0) return '—';
  if (days < 30) {
    return days === 1 ? '1 día' : `${days} días`;
  }
  const monthsTotal = getAgeInMonths(birthYmd, ref);
  if (monthsTotal === null) return '—';
  if (monthsTotal < 12) {
    return monthsTotal === 1 ? '1 mes' : `${monthsTotal} meses`;
  }
  const years = Math.floor(monthsTotal / 12);
  const remMonths = monthsTotal % 12;
  const yearsLabel = years === 1 ? '1 año' : `${years} años`;
  if (remMonths === 0) {
    return yearsLabel;
  }
  const monthsLabel = remMonths === 1 ? '1 mes' : `${remMonths} meses`;
  return `${yearsLabel} ${monthsLabel}`;
}

export function isYearEqual(ymd: string | undefined | null, year: number): boolean {
  if (!ymd) return false;
  const norm = normalizeDateYmd(ymd);
  return norm.startsWith(`${year}-`);
}
