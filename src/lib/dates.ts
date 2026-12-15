// Todas as datas do app usam o formato texto "AAAA-MM-DD" (horário local).

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO(): string {
  return toISO(new Date());
}

export function nowTime(): string {
  const d = new Date();
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function addDays(iso: string, days: number): string {
  const d = parseISO(iso);
  d.setDate(d.getDate() + days);
  return toISO(d);
}

export function addMonths(iso: string, months: number): string {
  const d = parseISO(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDayOfMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDayOfMonth));
  return toISO(d);
}

// Diferença em dias: a - b
export function diffDays(a: string, b: string): number {
  return Math.round((parseISO(a).getTime() - parseISO(b).getTime()) / 86400000);
}

export function formatBR(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function monthKey(iso: string): string {
  return iso.slice(0, 7);
}

// Mês de referência: offset 0 = mês atual, 1 = próximo, -1 = anterior
export function monthInfo(offset: number): { key: string; label: string } {
  const now = new Date();
  const d = new Date(now.getFullYear(), now.getMonth() + offset, 1);
  const key = `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
  const raw = d.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return { key, label: raw.charAt(0).toUpperCase() + raw.slice(1) };
}

export function dayAndMonth(iso: string): { day: string; month: string } {
  const d = parseISO(iso);
  const month = d.toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  return { day: pad(d.getDate()), month };
}

// Meses completos (e dias que sobram) entre duas datas
export function monthsBetween(from: string, to: string): { months: number; days: number } {
  const a = parseISO(from);
  const b = parseISO(to);
  let months = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth());
  while (months > 0 && addMonths(from, months) > to) months -= 1;
  const days = diffDays(to, addMonths(from, months));
  return { months, days };
}

// Ex.: "6 meses", "1 mês e 12 dias", "20 dias". Vazio se a data final não for depois da inicial.
export function formatInterval(from: string, to: string): string {
  if (!from || !to || to <= from) return '';
  const { months, days } = monthsBetween(from, to);
  const parts: string[] = [];
  if (months > 0) parts.push(`${months} ${months === 1 ? 'mês' : 'meses'}`);
  if (days > 0) parts.push(`${days} ${days === 1 ? 'dia' : 'dias'}`);
  return parts.join(' e ');
}
