// Sample data, sums and chart drawing shared by the three mockups, so they show identical figures.
const STAGES = [
  { id: 'New', fill: '#06D6A0', on: '#073B4C', p: 10 },
  { id: 'Qualified', fill: '#FFC145', on: '#073B4C', p: 25 },
  { id: 'Proposal', fill: '#F78C6B', on: '#073B4C', p: 50 },
  { id: 'Negotiation', fill: '#118AB2', on: '#FFFFFF', p: 75 },
  { id: 'Won', fill: '#04785A', on: '#FFFFFF', p: 100 },
  { id: 'Lost', fill: '#8FA3AA', on: '#073B4C', p: 0 },
];
const OPEN = STAGES.slice(0, 4);
const stage = id => STAGES.find(s => s.id === id);
const TODAY = '2026-12-23';

// stage, name, organization, value, close date, probability if set by hand
const openDeals = [
  ['New', 'Warehouse sensors', 'Northgate Logistics', 34000, '2027-03-12'],
  ['New', 'Patient check-in desks', 'Harborview Clinics', 52000, '2027-03-26'],
  ['New', 'Menu boards', 'Copper Kettle Cafes', 12500, '2027-02-18'],
  ['New', 'Site survey package', 'Ridgeline Builders', 18000, '2027-03-05'],
  ['New', 'Classroom tablets', 'Maple Street Schools', 47000, '2027-03-30'],
  ['New', 'Fleet tracking trial', 'Bluebird Couriers', 9500, '2027-02-09', 20],
  ['Qualified', 'Loading dock upgrade', 'Northgate Logistics', 61000, '2027-02-26'],
  ['Qualified', 'Booking system', 'Seaglass Hotels', 38500, '2027-02-12'],
  ['Qualified', 'Greenhouse controls', 'Fernhill Farms', 27000, '2026-12-17'],
  ['Qualified', 'Store refit, phase 1', 'Juniper Home Goods', 44000, '2027-02-20', 35],
  ['Qualified', 'Staff training days', 'Larkspur Dental', 8800, '2027-01-29'],
  ['Proposal', 'Regional rollout', 'Harborview Clinics', 96000, '2027-02-05'],
  ['Proposal', 'Packing line upgrade', 'Millbrook Foods', 72000, '2027-01-22'],
  ['Proposal', 'Office move', 'Alder & Finch Law', 31000, '2026-12-11'],
  ['Proposal', 'Service contract', 'Tidewater Marine', 24500, '2027-01-15', 60],
  ['Proposal', 'Event hire, spring', 'Seaglass Hotels', 19000, '2027-01-27'],
  ['Negotiation', 'Cold storage units', 'Millbrook Foods', 88000, '2027-01-08'],
  ['Negotiation', 'Three-year support plan', 'Beacon Credit Union', 64000, '2027-01-14', 85],
  ['Negotiation', 'Workshop equipment', 'Ridgeline Builders', 41000, '2026-12-19'],
  ['Negotiation', 'Delivery vans, 6 units', 'Bluebird Couriers', 57500, '2027-01-20'],
];
// name, organization, value, close date
const wonDeals = [
  ['Branch network refresh', 'Beacon Credit Union', 118000, '2026-12-18'],
  ['Dock scheduling', 'Tidewater Marine', 56000, '2026-12-10'],
  ['Reception refit', 'Larkspur Dental', 37000, '2026-12-03'],
  ['Production line sensors', 'Millbrook Foods', 75000, '2026-11-24'],
  ['Room tablets', 'Seaglass Hotels', 68000, '2026-11-16'],
  ['Route planning', 'Bluebird Couriers', 49000, '2026-11-05'],
  ['Clinic phones', 'Harborview Clinics', 96000, '2026-10-28'],
  ['Site cameras', 'Ridgeline Builders', 52000, '2026-10-20'],
  ['Irrigation controls', 'Fernhill Farms', 34000, '2026-10-13'],
  ['Till replacement', 'Copper Kettle Cafes', 28000, '2026-10-02'],
  ['Yard gates', 'Northgate Logistics', 84000, '2026-09-25'],
  ['Library fit-out', 'Maple Street Schools', 47000, '2026-09-15'],
  ['Document storage', 'Alder & Finch Law', 38000, '2026-09-04'],
  ['Kitchen upgrade', 'Seaglass Hotels', 52000, '2026-08-21'],
  ['Shop lighting', 'Juniper Home Goods', 30000, '2026-08-07'],
  ['Shelving system', 'Northgate Logistics', 72000, '2026-07-29'],
  ['Science lab benches', 'Maple Street Schools', 41000, '2026-07-21'],
  ['Mooring sensors', 'Tidewater Marine', 36000, '2026-07-14'],
  ['Exam chairs', 'Larkspur Dental', 25000, '2026-07-03'],
  ['Cash counters', 'Beacon Credit Union', 58000, '2026-06-23'],
  ['Scaffold hire', 'Ridgeline Builders', 44000, '2026-06-09'],
  ['Ward displays', 'Harborview Clinics', 65000, '2026-05-27'],
  ['Seed store', 'Fernhill Farms', 33000, '2026-05-18'],
  ['Courier lockers', 'Bluebird Couriers', 27000, '2026-05-06'],
  ['Mixing tanks', 'Millbrook Foods', 48000, '2026-04-22'],
  ['Showroom displays', 'Juniper Home Goods', 39000, '2026-04-08'],
  ['Forklift service', 'Northgate Logistics', 54000, '2026-03-26'],
  ['Meeting room kit', 'Alder & Finch Law', 31000, '2026-03-17'],
  ['Coffee machines', 'Copper Kettle Cafes', 22000, '2026-03-04'],
  ['Playground repairs', 'Maple Street Schools', 36000, '2026-02-12'],
  ['Harbor lights', 'Tidewater Marine', 42000, '2026-01-27'],
  ['Laundry equipment', 'Seaglass Hotels', 28000, '2026-01-13'],
];
// name, organization, value, close date, furthest open stage reached
const lostDeals = [
  ['Night security', 'Northgate Logistics', 45000, '2026-12-08', 'Proposal'],
  ['Payroll service', 'Copper Kettle Cafes', 11000, '2026-11-19', 'Qualified'],
  ['Barn conversion', 'Fernhill Farms', 83000, '2026-10-30', 'Negotiation'],
  ['Website rebuild', 'Juniper Home Goods', 26000, '2026-09-22', 'Proposal'],
  ['Lobby furniture', 'Beacon Credit Union', 32000, '2026-08-14', 'Qualified'],
  ['Sports hall floor', 'Maple Street Schools', 58000, '2026-06-30', 'Negotiation'],
  ['X-ray suite', 'Larkspur Dental', 92000, '2026-05-12', 'Proposal'],
  ['Spare parts deal', 'Bluebird Couriers', 17000, '2026-03-20', 'New'],
];
const deals = [
  ...openDeals.map(([st, name, org, value, date, p]) => ({ stage: st, name, org, value, date, p: p ?? stage(st).p, furthest: st, late: date < TODAY })),
  ...wonDeals.map(([name, org, value, date]) => ({ stage: 'Won', name, org, value, date, p: 100, furthest: 'Won' })),
  ...lostDeals.map(([name, org, value, date, furthest]) => ({ stage: 'Lost', name, org, value, date, p: 0, furthest })),
];
// due date, type, what to do, who with
const followUps = [
  ['2026-12-18', 'Call', 'Call back about the revised price', 'Priya Nair', 'Workshop equipment'],
  ['2026-12-21', 'Email', 'Send the signed office plans', 'Tom Alder', 'Office move'],
  ['2026-12-22', 'Call', 'Ask who signs off the budget', 'Grace Okafor', 'Greenhouse controls'],
  ['2026-12-23', 'Email', 'Send final contract terms', 'Daniel Reyes', 'Cold storage units'],
  ['2026-12-23', 'Call', 'Confirm the January start date', 'Mei Tanaka', 'Three-year support plan'],
  ['2026-12-28', 'Note', 'Prepare the rollout timeline', 'Helen Marsh', 'Regional rollout'],
  ['2026-12-30', 'Call', 'Check the trial went well', 'Omar Haddad', 'Fleet tracking trial'],
  ['2027-01-04', 'Email', 'Share the case study', 'Lucia Romano', 'Booking system'],
  ['2027-01-06', 'Call', 'Book the site visit', 'Ben Whitlock', 'Loading dock upgrade'],
].map(([due, type, text, who, deal]) => ({ due, type, text, who, deal, state: due < TODAY ? 'Overdue' : due === TODAY ? 'Today' : 'Upcoming' }));
// type, text, linked record, when
const recent = [
  ['Move', 'Moved from Proposal to Negotiation', 'Delivery vans, 6 units', 'Today, 9:42 AM'],
  ['Call', 'Talked through delivery dates with Daniel', 'Cold storage units', 'Today, 9:10 AM'],
  ['Email', 'Sent the updated proposal', 'Packing line upgrade', 'Yesterday, 4:25 PM'],
  ['Note', 'Budget is approved for the first two sites', 'Regional rollout', 'Yesterday, 2:05 PM'],
  ['Move', 'Moved from Qualified to Proposal', 'Service contract', 'Yesterday, 11:30 AM'],
  ['Call', 'Left a message with the front desk', 'Lucia Romano', 'Dec 21, 2026'],
  ['Move', 'Moved from Negotiation to Won', 'Branch network refresh', 'Dec 18, 2026'],
  ['Email', 'Introduced the support team', 'Mei Tanaka', 'Dec 18, 2026'],
  ['Note', 'Wants a price for four more stores', 'Store refit, phase 1', 'Dec 17, 2026'],
  ['Call', 'First call, keen to see a demo', 'Classroom tablets', 'Dec 16, 2026'],
].map(([type, text, link, when]) => ({ type, text, link, when }));

// Sums
const sum = (list, f) => list.reduce((t, x) => t + f(x), 0);
const value = list => sum(list, d => d.value);
const expected = list => Math.round(sum(list, d => d.value * d.p) / 100);
const inStage = id => deals.filter(d => d.stage === id);
const open = deals.filter(d => OPEN.some(s => s.id === d.stage));
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthly = MONTHS.map((m, i) => {
  const won = inStage('Won').filter(d => +d.date.slice(5, 7) === i + 1);
  return { m, count: won.length, revenue: value(won) };
});
const order = ['New', 'Qualified', 'Proposal', 'Negotiation', 'Won'];
const funnel = order.map((id, i) => {
  const reached = deals.filter(d => order.indexOf(d.furthest) >= i);
  return { id, count: reached.length, value: value(reached), fill: stage(id).fill, on: stage(id).on };
});
const thisMonth = monthly[11], lastMonth = monthly[10];

// Formatting
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => '$' + n.toLocaleString('en-US');
const short = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/0$/, '') + 'M' : n ? '$' + Math.round(n / 1000) + 'K' : '$0';
const day = iso => { const [y, m, d] = iso.split('-'); return `${MONTHS[m - 1]} ${+d}, ${y}`; };
const mono = s => String(s).replace(/\$?\d[\d,]*/g, n => `<span class="mono">${n}</span>`); // numbers in the number font
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Icons, drawn in the style of Lucide
const PATHS = {
  Dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  Organizations: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4"/>',
  Contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1M16 4.2a4 4 0 0 1 0 7.6M22 21v-1a6 6 0 0 0-4-5.6"/>',
  Deals: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18"/>',
  Pipeline: '<rect x="3" y="4" width="5" height="16" rx="1"/><rect x="10" y="4" width="5" height="11" rx="1"/><rect x="17" y="4" width="4" height="7" rx="1"/>',
  Note: '<path d="M5 3h14v12l-6 6H5zM13 21v-6h6"/>',
  Call: '<path d="M21 16.5v3a2 2 0 0 1-2.2 2A18 18 0 0 1 2.5 5.2 2 2 0 0 1 4.5 3h3l2 5-2.3 1.7a14 14 0 0 0 7.1 7.1L16 14.5z"/>',
  Email: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  Move: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  Plus: '<path d="M12 5v14M5 12h14"/>',
};
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[name]}</svg>`;
const NAV = ['Dashboard', 'Organizations', 'Contacts', 'Deals', 'Pipeline'];
const navHTML = () => NAV.map(n => {
  const live = n === 'Dashboard' || n === 'Pipeline';
  return `<a ${live ? `href="#${n.toLowerCase()}" data-nav="${n.toLowerCase()}"` : 'aria-disabled="true" title="Not part of this mockup"'}>${icon(n)}<span>${n}</span></a>`;
}).join('');

// Tooltip
const tip = Object.assign(document.createElement('div'), { className: 'tip', hidden: true });
const showTip = (e, html) => {
  tip.innerHTML = html; tip.hidden = false;
  const w = tip.offsetWidth;
  tip.style.left = Math.min(innerWidth - w - 8, Math.max(8, e.clientX - w / 2)) + 'px';
  tip.style.top = e.clientY - 48 + 'px';
};
addEventListener('mousemove', e => {
  const t = e.target.closest?.('[data-tip]');
  if (t) showTip(e, t.dataset.tip); else tip.hidden = true;
});

// Charts
const DEFAULTS = { h: 240, color: '#06D6A0', surface: '#FFFFFF', text: '#4A6A76', strong: '#073B4C', grid: '#E3EAEC', area: .1, width: 2.5 };
function niceTicks(max, n = 4) {
  const raw = max / n, mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max([1, 2, 2.5, 5, 10].find(s => s * mag >= raw) * mag, 1);
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step);
}
function smooth(pts) { // monotone curve: never rises above or falls below the data
  const n = pts.length, s = [], t = [];
  for (let i = 0; i < n - 1; i++) s.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) t.push(i === 0 ? s[0] : i === n - 1 ? s[n - 2] : s[i - 1] * s[i] <= 0 ? 0 : 2 * s[i - 1] * s[i] / (s[i - 1] + s[i]));
  return pts.map(([x, y], i) => {
    if (!i) return `M${x},${y}`;
    const [px, py] = pts[i - 1], d = (x - px) / 3;
    return `C${px + d},${py + t[i - 1] * d} ${x - d},${y - t[i] * d} ${x},${y}`;
  }).join('');
}
function chart(el, kind, rows, opts = {}) {
  const o = { ...DEFAULTS, ...opts }, fmt = o.fmt || (v => v);
  const draw = () => {
    const w = el.clientWidth; if (!w) return;
    const h = o.h, L = o.left ?? 52, R = 20, T = 26, B = 28;
    const ticks = niceTicks(Math.max(...rows.map(r => r.v)), o.ticks), top = ticks.at(-1);
    const band = (w - L - R) / rows.length;
    const x = i => L + band * (i + .5), y = v => T + (h - T - B) * (1 - v / top);
    const text = (tx, ty, s, a = 'middle', c = o.text, weight = 400) => `<text x="${tx}" y="${ty}" text-anchor="${a}" fill="${c}" font-size="12" font-weight="${weight}" font-family="JetBrains Mono, monospace">${s}</text>`;
    let g = ticks.map(t => `<line x1="${L}" x2="${w - R}" y1="${y(t)}" y2="${y(t)}" stroke="${o.grid}"/>${text(L - 10, y(t) + 4, fmt(t), 'end')}`).join('');
    g += rows.map((r, i) => text(x(i), h - 7, r.m)).join('');
    const last = rows.length - 1;
    if (kind === 'line') {
      const pts = rows.map((r, i) => [x(i), y(r.v)]), d = smooth(pts);
      if (o.area) g += `<path d="${d}L${x(last)},${y(0)}L${x(0)},${y(0)}Z" fill="${o.color}" opacity="${o.area}"/>`;
      g += `<path d="${d}" fill="none" stroke="${o.color}" stroke-width="${o.width}" stroke-linecap="round"/>`;
      g += pts.map(([px, py], i) => i === last || o.dots ? `<circle cx="${px}" cy="${py}" r="${i === last ? 6 : 4}" fill="${o.color}" stroke="${o.surface}" stroke-width="2"/>` : '').join('');
      g += text(x(last) + 8, y(rows[last].v) - 14, money(rows[last].v), 'end', o.strong, 600);
    } else {
      const bw = Math.min(o.bar ?? 24, band * .62);
      g += rows.map((r, i) => {
        const X = x(i) - bw / 2, Y = y(r.v), H = y(0) - Y; if (!r.v) return '';
        return `<path d="M${X},${Y + H}V${Y + 4}q0,-4 4,-4h${bw - 8}q4,0 4,4V${Y + H}Z" fill="${o.color}"/>` + text(x(i), Y - 7, r.v, 'middle', o.strong, 500);
      }).join('');
    }
    g += rows.map((r, i) => `<rect x="${L + band * i}" y="${T}" width="${band}" height="${h - T - B}" fill="transparent" data-tip="${r.m} 2026${i === last ? ' so far' : ''} &nbsp;<b>${o.tip(r.v)}</b>"/>`).join('');
    el.innerHTML = `<svg width="${w}" height="${h}" role="img" aria-label="${o.label}: ${rows.map(r => r.m + ' ' + o.tip(r.v)).join(', ')}">${g}</svg>`;
  };
  new ResizeObserver(draw).observe(el);
}
const revenueChart = (el, o) => chart(el, 'line', monthly.map(r => ({ m: r.m, v: r.revenue })), { fmt: short, tip: money, label: 'Revenue won by month', ...o });
const countChart = (el, o) => chart(el, 'bar', monthly.map(r => ({ m: r.m, v: r.count })), { left: 28, color: '#118AB2', tip: v => plural(v, 'deal'), label: 'Deals won by month', ...o });

// Switch between the dashboard and the pipeline from the sidebar
function route() {
  const v = location.hash === '#pipeline' ? 'pipeline' : 'dashboard';
  document.body.dataset.view = v;
  document.querySelectorAll('[data-nav]').forEach(a => a.dataset.nav === v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  scrollTo(0, 0);
}
function start() {
  document.body.append(tip);
  document.querySelectorAll('nav').forEach(n => n.innerHTML = navHTML());
  addEventListener('hashchange', route); route();
}
