import { formatNumber, type WrapStats } from './computeWrap';

const W = 1080;
const H = 1920;

const cssVar = (name: string, fallback: string) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value || fallback;
};

export function cardStats(stats: WrapStats) {
  const list: { label: string; value: string }[] = [];
  if (stats.showHours) list.push({ label: 'Hours', value: formatNumber(stats.totalHours, 1) });
  list.push({ label: 'Days in service', value: formatNumber(stats.daysOut) });
  list.push({ label: 'Return visits', value: formatNumber(stats.returnVisits) });
  if (stats.studentsCount > 0) list.push({ label: 'Bible students', value: formatNumber(stats.studentsCount) });
  else list.push({ label: 'Meetings', value: formatNumber(stats.meetings) });
  if (!stats.showHours) list.push({ label: 'Months active', value: formatNumber(stats.monthsActive) });
  return list.slice(0, 4);
}

/** Draws the year's summary as a 1080×1920 story image. Fonts are the ones the page already loaded. */
export async function renderShareCard(stats: WrapStats, fonts: { display: string; serif: string }): Promise<Blob | null> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const body = cssVar('--font-body', "'Outfit', sans-serif");

  // Background: deep ink with a violet bloom at the top and a gold one at the bottom.
  ctx.fillStyle = '#07060b';
  ctx.fillRect(0, 0, W, H);
  const bloom = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(7,6,11,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };
  bloom(200, 260, 900, 'rgba(124,58,237,0.55)');
  bloom(980, 1750, 900, 'rgba(245,210,122,0.32)');
  bloom(1000, 700, 500, 'rgba(255,79,123,0.18)');

  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = 'rgba(245,243,255,0.7)';
  ctx.font = `600 34px ${body}`;
  ctx.letterSpacing = '10px';
  ctx.fillText('MYREPORT  ·  WRAPPED', 90, 150);
  ctx.letterSpacing = '0px';

  const yearGradient = ctx.createLinearGradient(90, 0, 990, 0);
  yearGradient.addColorStop(0, '#c4b5fd');
  yearGradient.addColorStop(0.55, '#ffffff');
  yearGradient.addColorStop(1, '#f5d27a');
  ctx.fillStyle = yearGradient;
  ctx.font = `800 360px ${fonts.display}`;
  ctx.fillText(String(stats.year), 70, 500);

  ctx.fillStyle = '#f5f3ff';
  ctx.font = `italic 400 92px ${fonts.serif}`;
  ctx.fillText(`${stats.firstName}'s year`, 90, 640);
  ctx.fillText('in service', 90, 740);

  // Persona pill.
  ctx.font = `700 46px ${fonts.display}`;
  const label = stats.persona.title;
  const pillW = ctx.measureText(label).width + 100;
  ctx.fillStyle = 'rgba(245,210,122,0.14)';
  ctx.strokeStyle = 'rgba(245,210,122,0.7)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(90, 820, pillW, 100, 50);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#f5d27a';
  ctx.fillText(label, 140, 886);

  // Stat grid.
  const grid = cardStats(stats);
  grid.forEach((item, i) => {
    const x = 90 + (i % 2) * 460;
    const y = 1100 + Math.floor(i / 2) * 290;
    ctx.fillStyle = 'rgba(245,243,255,0.55)';
    ctx.font = `500 38px ${body}`;
    ctx.fillText(item.label.toUpperCase(), x, y);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 150px ${fonts.display}`;
    ctx.fillText(item.value, x - 6, y + 150);
  });

  if (stats.topMonth) {
    ctx.fillStyle = 'rgba(245,243,255,0.55)';
    ctx.font = `500 38px ${body}`;
    ctx.fillText('BIGGEST MONTH', 90, 1720);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 64px ${fonts.display}`;
    ctx.fillText(stats.topMonth.name, 90, 1800);
  }

  ctx.fillStyle = 'rgba(245,243,255,0.45)';
  ctx.font = `italic 400 44px ${fonts.serif}`;
  ctx.textAlign = 'right';
  ctx.fillText('It all had purpose.', 990, 1800);

  return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
}
