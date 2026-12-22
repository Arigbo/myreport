import type { MonthTotals, ReportEntry, Role, SentReport } from './types';
import { isPioneerRole, summarizeMonth } from './reportTotals';
import { formatDate, monthLabel } from './dates';

const ROLE_LABEL: Record<Role, string> = {
  baptised: 'Publisher',
  auxiliary: 'Auxiliary pioneer',
  regular: 'Regular pioneer',
  special: 'Special pioneer',
};

export const roleLabel = (role?: Role) => (role ? ROLE_LABEL[role] : 'Publisher');

interface ReportInfo {
  name: string;
  role?: Role;
  month: string;
  totals: MonthTotals;
  comments?: string;
}

/** The rows of a monthly report, in the order a report card lists them. */
export function reportRows({ role, totals }: Pick<ReportInfo, 'role' | 'totals'>) {
  const pioneer = isPioneerRole(role);
  const rows: [string, string][] = [
    ['Shared in the ministry', totals.attendance || totals.attendanceCount > 0 ? `Yes (${totals.attendanceCount} day${totals.attendanceCount === 1 ? '' : 's'})` : 'No'],
    ['Bible studies', String(totals.bibleStudies)],
  ];
  if (pioneer) rows.push(['Hours', String(totals.hours)]);
  rows.push(['Return visits', String(totals.returnVisits)]);
  if (pioneer) rows.push(['Publications', String(totals.publications)]);
  return rows;
}

/** Plain-text report, ready to paste into an email or a chat. */
export function buildReportText(info: ReportInfo): string {
  const lines = [
    `Field service report: ${monthLabel(info.month)}`,
    '',
    `Name: ${info.name || '—'}`,
    `Role: ${roleLabel(info.role)}`,
    ...reportRows(info).map(([label, value]) => `${label}: ${value}`),
  ];
  if (info.comments?.trim()) lines.push('', `Comments: ${info.comments.trim()}`);
  lines.push('', 'Sent with MyReport');
  return lines.join('\n');
}

export const reportSubject = (info: Pick<ReportInfo, 'name' | 'month'>) =>
  `Field service report: ${monthLabel(info.month)}${info.name ? ` (${info.name})` : ''}`;

export function mailtoLink(to: string, subject: string, body: string) {
  return `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/** Opens WhatsApp with the text filled in; with a number it goes straight to that chat. */
export function whatsappLink(text: string, phone?: string) {
  const digits = (phone || '').replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers / insecure contexts.
    const area = document.createElement('textarea');
    area.value = text;
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}

function download(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** A one-page PDF of the month's report (jsPDF is loaded only when needed). */
export async function downloadReportPdf(info: ReportInfo & { status?: string; logs?: ReportEntry[] }) {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF();
  const pioneer = isPioneerRole(info.role);

  doc.setFontSize(20);
  doc.setTextColor(124, 58, 237);
  doc.text('Field Service Report', 14, 22);
  doc.setFontSize(11);
  doc.setTextColor(75, 85, 99);
  doc.text(`Name: ${info.name || 'Not set'}`, 14, 32);
  doc.text(`Role: ${roleLabel(info.role)}`, 14, 38);
  doc.text(`Month: ${monthLabel(info.month)}`, 14, 44);
  if (info.status) doc.text(`Status: ${info.status}`, 14, 50);

  autoTable(doc, {
    startY: 58,
    head: [['', '']],
    showHead: 'never',
    body: reportRows(info),
    theme: 'grid',
    styles: { fontSize: 11, cellPadding: 5 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 70 } },
  });

  if (info.logs?.length) {
    const sorted = [...info.logs].sort((a, b) => a.date.localeCompare(b.date));
    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10,
      head: [['Date', ...(pioneer ? ['Hours'] : []), 'Return visits', 'Bible studies', ...(pioneer ? ['Publications'] : [])]],
      body: sorted.map(r => [
        formatDate(r.date),
        ...(pioneer ? [String(r.hours || 0)] : []),
        String(r.returnVisits || 0),
        String(Object.keys(r.studentStudyCounts || {}).length || r.bibleStudies || 0),
        ...(pioneer ? [String(r.publications || 0)] : []),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [124, 58, 237] },
      styles: { fontSize: 9, cellPadding: 3 },
    });
  }
  if (info.comments?.trim()) {
    const y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10;
    doc.setFontSize(10);
    doc.text(doc.splitTextToSize(`Comments: ${info.comments.trim()}`, 180), 14, y);
  }
  doc.save(`field-service-report-${info.month}.pdf`);
}

const csvCell = (v: string | number) => {
  let s = String(v ?? '');
  // Text starting with = + - @ would run as a formula in Excel or Sheets (a student named
  // "=HYPERLINK(...)", say), so it gets a leading apostrophe and stays plain text.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** Every daily log plus a month-by-month summary, as a CSV file for spreadsheets. */
export function downloadHistoryCsv(reports: ReportEntry[], sentReports: SentReport[], studentNames: Record<string, string>) {
  const rows: (string | number)[][] = [['Daily logs'], ['Date', 'Shared in ministry', 'Hours', 'Return visits', 'Bible studies', 'Students', 'Publications']];
  [...reports]
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach(r => {
      // Students who have since been deleted are left out, as they are everywhere else.
      const ids = Object.keys(r.studentStudyCounts || {}).filter(id => studentNames[id]);
      rows.push([
        r.date,
        r.attendance ? 'Yes' : 'No',
        r.hours || 0,
        r.returnVisits || 0,
        ids.length || r.bibleStudies || 0,
        ids.map(id => studentNames[id]).join('; '),
        r.publications || 0,
      ]);
    });

  const months = Array.from(new Set([...reports.map(r => r.date.slice(0, 7)), ...sentReports.map(s => s.month)])).sort();
  rows.push([], ['Monthly totals'], ['Month', 'Days in ministry', 'Hours', 'Return visits', 'Bible studies', 'Publications', 'Sent']);
  months.forEach(m => {
    const { totals, sent } = summarizeMonth(m, reports, sentReports);
    rows.push([m, totals.attendanceCount, totals.hours, totals.returnVisits, totals.bibleStudies, totals.publications, sent ? 'Yes' : 'No']);
  });

  const csv = rows.map(r => r.map(csvCell).join(',')).join('\r\n');
  download(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }), `myreport-history-${new Date().toISOString().slice(0, 10)}.csv`);
}

export { download as downloadBlob };
