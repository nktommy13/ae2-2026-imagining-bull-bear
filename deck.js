/* MEW2026 deck engine + data-driven figures.
 * All numbers come from deck_data.js (built by tmp/mew_deck/extract.py, which asserts them
 * against MEW2026.tex) or are quoted verbatim from MEW2026.tex. */
(() => {
const Q = new URLSearchParams(location.search);
const STATIC = Q.has('static');
if (STATIC) document.documentElement.classList.add('static');
const root = document.documentElement;
try { const th = Q.get('theme') || localStorage.getItem('mew-theme'); if (th === 'light') root.dataset.theme = 'light'; } catch (e) {}
const DUR = ms => STATIC ? 0 : ms;
const D = window.DECK;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const MINUS = s => String(s).replace(/^-/, '−');
const pct = (x, dp = 2) => MINUS((x * 100).toFixed(dp) + '%');
const f2 = x => MINUS(x.toFixed(2));
const comma = d3.format(',');
const css = v => getComputedStyle(root).getPropertyValue(v).trim();
const themeHooks = [];
const NAME = { bh: 'Buy-and-hold', lr: 'Single-window LR', ms: 'Markov switching', mw: 'MW-LR' };
const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const ymLabel = t => { const y = Math.floor(t), m = Math.min(11, Math.floor((t - y) * 12)); return `${MONTHS[m]} ${y}`; };

/* ---------------- stage scaling ---------------- */
const deck = $('#deck');
function fit() { const k = Math.min(innerWidth / 1600, innerHeight / 900); deck.style.transform = `translate(-50%,-50%) scale(${k})`; }
addEventListener('resize', fit); fit();

/* ---------------- math ---------------- */
renderMathInElement(document.body, {
  delimiters: [{ left: '\\[', right: '\\]', display: true }, { left: '\\(', right: '\\)', display: false }],
  throwOnError: false
});

/* ---------------- helpers ---------------- */
function svgIn(host, w, h) {
  host = typeof host === 'string' ? $(host) : host;
  if (!host.style.position) host.style.position = 'relative';
  return d3.select(host).append('svg').attr('width', w).attr('height', h).attr('viewBox', `0 0 ${w} ${h}`).style('overflow', 'visible');
}
function drawIn(sel, dur = 1800, delay = 0) {
  sel.each(function () {
    const L = this.getTotalLength();
    d3.select(this).interrupt('draw').attr('stroke-dasharray', `${L} ${L}`).attr('stroke-dashoffset', L)
      .transition('draw').delay(DUR(delay)).duration(DUR(dur)).ease(d3.easeCubicInOut).attr('stroke-dashoffset', 0)
      .on('end', function () { d3.select(this).attr('stroke-dasharray', null); });
  });
}
function tipIn(host) { const t = document.createElement('div'); t.className = 'tip'; (typeof host === 'string' ? $(host) : host).appendChild(t); return t; }
function placeTip(tip, x, y, w) {
  tip.style.opacity = 1;
  const tw = tip.offsetWidth;
  tip.style.left = (x + 18 + tw > w ? x - 18 - tw : x + 18) + 'px';
  tip.style.top = Math.max(0, y - 20) + 'px';
}
const sw = k => `<span class="sw" style="background:var(--${k})"></span>`;
function yearAxis(g, x, h, ticks) {
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${h})`)
    .call(d3.axisBottom(x).tickValues(ticks).tickFormat(d3.format('d')).tickSizeOuter(0));
}
function runsStrips(host, w, rows, runs, x0, x1, opts = {}) {
  const svg = svgIn(host, w, opts.h || 250);
  const L = 150, R = 10, rowH = opts.rowH || 34, gap = opts.gap || 12;
  const x = d3.scaleLinear().domain([x0, x1]).range([L, w - R]);
  rows.forEach((r, i) => {
    const y = 10 + i * (rowH + gap);
    const g = svg.append('g').attr('class', 'strip').attr('data-i', i);
    g.append('rect').attr('x', L).attr('y', y).attr('width', w - L - R).attr('height', rowH).attr('rx', 4)
      .style('fill', 'var(--card2)').style('stroke', 'var(--line)');
    g.selectAll('rect.b').data(runs[r.key]).join('rect').attr('class', 'b')
      .attr('x', d => x(d[0])).attr('y', y).attr('height', rowH)
      .attr('width', d => Math.max(0.8, x(d[1] + (opts.unit || 1 / 52)) - x(d[0])))
      .style('fill', 'var(--bearInk)');
    g.append('text').attr('x', L - 14).attr('y', y + rowH / 2 + 5).attr('text-anchor', 'end')
      .attr('class', 'dlab').style('fill', r.key === 'ps' ? 'var(--ink)' : `var(--${r.key})`).text(r.label);
  });
  const yb = 10 + rows.length * (rowH + gap) - gap + 6;
  svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${yb})`)
    .call(d3.axisBottom(x).tickValues(opts.ticks).tickFormat(d3.format('d')).tickSizeOuter(0));
  svg.append('g').attr('transform', `translate(${L},${yb + 40})`).call(g => {
    g.append('rect').attr('width', 14).attr('height', 12).attr('rx', 3).style('fill', 'var(--bearInk)');
    g.append('text').attr('x', 22).attr('y', 11).text('bear (PS dating or model prediction)');
  });
  return svg;
}

/* ---------------- slide hooks ---------------- */
const HOOK = {};

/* ===== S1 title hero ===== */
HOOK.s1 = {
  init(el) {
    const W = 1600, H = 560, w = D.weekly;
    const svg = d3.select('#heroSvg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'none');
    const x = d3.scaleLinear().domain(d3.extent(w.t)).range([0, W]);
    const y = d3.scaleLog().domain(d3.extent(w.c)).range([H - 30, 120]);
    const defs = svg.append('defs');
    const gr = defs.append('linearGradient').attr('id', 'heroG').attr('x1', 0).attr('x2', 1);
    [['0%', 'var(--lr)'], ['55%', 'var(--mw)'], ['100%', 'var(--gold)']].forEach(([o, c]) => gr.append('stop').attr('offset', o).style('stop-color', c));
    const ga = defs.append('linearGradient').attr('id', 'heroA').attr('x1', 0).attr('x2', 0).attr('y1', 0).attr('y2', 1);
    ga.append('stop').attr('offset', '0%').style('stop-color', 'var(--mw)').style('stop-opacity', .18);
    ga.append('stop').attr('offset', '100%').style('stop-color', 'var(--mw)').style('stop-opacity', 0);
    this.bands = svg.append('g').selectAll('rect').data(w.phases.filter(p => !p.bull)).join('rect').attr('class', 'bearband')
      .attr('x', p => x(w.t[p.s])).attr('width', p => Math.max(1, x(w.t[Math.min(p.e + 1, w.t.length - 1)]) - x(w.t[p.s])))
      .attr('y', 0).attr('height', H).style('opacity', 0);
    const pts = w.t.map((t, i) => [x(t), y(w.c[i])]);
    this.area = svg.append('path').attr('d', d3.area().x(d => d[0]).y0(H).y1(d => d[1])(pts)).style('fill', 'url(#heroA)').style('opacity', 0);
    this.line = svg.append('path').attr('d', d3.line()(pts)).attr('class', 'ln').style('stroke', 'url(#heroG)').style('stroke-width', 2.2);
  },
  cycle() {  // draw the century, hold, fade out, repeat while the title slide is shown
    this.line.interrupt('fade').style('opacity', 1);
    drawIn(this.line, 3200, 300);
    this.area.interrupt().style('opacity', 0).transition().delay(DUR(2200)).duration(DUR(1400)).style('opacity', 1);
    this.bands.interrupt().style('opacity', 0).transition().delay((d, i) => DUR(900 + i * 70)).duration(DUR(600)).style('opacity', .55);
    if (STATIC) return;
    this.t1 = setTimeout(() => {
      [this.line, this.area].forEach(sel => sel.transition('fade').duration(900).style('opacity', 0));
      this.bands.transition().duration(900).style('opacity', 0);
      this.t2 = setTimeout(() => this.cycle(), 1200);
    }, 8000);
  },
  enter() { this.leave(); this.cycle(); },
  leave() { clearTimeout(this.t1); clearTimeout(this.t2); }
};

/* ===== S2 century ===== */
HOOK.s2 = {
  steps: 2,
  init() {
    const W = 1470, H = 520, m = { l: 70, r: 24, t: 96, b: 36 }, w = D.weekly;
    const svg = svgIn('#s2chart', W, H);
    const x = d3.scaleLinear().domain(d3.extent(w.t)).range([m.l, W - m.r]);
    const y = d3.scaleLog().domain([d3.min(w.l) * 0.9, d3.max(w.h) * 1.1]).range([H - m.b, m.t]);
    svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).tickValues([5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000]).tickFormat(d3.format(',')).tickSize(-(W - m.l - m.r)));
    yearAxis(svg, x, H - m.b, d3.range(1930, 2030, 10));
    this.bands = svg.append('g').selectAll('rect').data(w.phases.filter(p => !p.bull)).join('rect').attr('class', 'bearband')
      .attr('x', p => x(w.t[p.s])).attr('width', p => Math.max(1.2, x(w.t[Math.min(p.e + 1, w.t.length - 1)]) - x(w.t[p.s])))
      .attr('y', m.t).attr('height', H - m.b - m.t).style('opacity', 0);
    this.line = svg.append('path').attr('class', 'ln s-ink').style('stroke-width', 1.6)
      .attr('d', d3.line().x((d, i) => x(w.t[i])).y(d => y(d))(w.c));
    // named episodes: each label is attached only if PS dates that week as a bear (row = label tier)
    const events = [
      ['1930-06-01', 'Great Depression', 0], ['1974-06-01', 'Oil crisis', 0], ['1987-10-19', 'Black Monday', 1],
      ['2001-06-01', 'Dot-com bust', 0], ['2008-10-01', 'Global Financial Crisis', 1], ['2022-06-01', 'Inflation & rate hikes', 0]];
    const ann = [];
    events.forEach(([pd, name, row]) => {
      const i = d3.bisectLeft(w.date, pd), ph = w.phases.find(p => p.s <= i && i <= p.e);
      if (ph && !ph.bull) ann.push({ ph, name, row });
    });
    const yrs = p => { const a = w.date[p.s].slice(0, 4), b = w.date[p.e].slice(0, 4); return a === b ? a : `${a}–${b.slice(2)}`; };
    this.ann = svg.append('g').selectAll('g').data(ann).join('g').style('opacity', 0).call(g => {
      const cx = d => (x(w.t[d.ph.s]) + x(w.t[d.ph.e + 1] ?? w.t[d.ph.e])) / 2;
      const anchor = d => cx(d) > W - m.r - 90 ? 'end' : cx(d) < m.l + 90 ? 'start' : 'middle';
      const ty = d => 16 + d.row * 42;
      g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', d => ty(d) + 24).attr('y2', m.t)
        .style('stroke', 'var(--bearInk)').style('stroke-width', 1).style('opacity', .6);
      const lx = d => anchor(d) === 'end' ? cx(d) + 6 : anchor(d) === 'start' ? cx(d) - 6 : cx(d);
      g.append('text').attr('x', lx).attr('y', ty).attr('text-anchor', anchor)
        .call(t => {
          t.append('tspan').attr('x', lx).style('fill', 'var(--bearInk)').style('font-weight', 650).style('font-size', '16px').text(d => d.name);
          t.append('tspan').attr('x', lx).attr('dy', 18).style('fill', 'var(--mute)').style('font-size', '14px').text(d => yrs(d.ph));
        });
    });
    // hover
    const tip = tipIn('#s2chart'), hair = svg.append('line').attr('class', 'xhair').attr('y1', m.t).attr('y2', H - m.b).style('opacity', 0);
    const dot = svg.append('circle').attr('r', 5).style('fill', 'var(--gold)').style('opacity', 0);
    svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
      .on('mousemove', ev => {
        const [px] = d3.pointer(ev), i = Math.max(0, Math.min(w.t.length - 1, d3.bisectCenter(w.t, x.invert(px))));
        const ph = w.phases.find(p => p.s <= i && i <= p.e);
        hair.attr('x1', x(w.t[i])).attr('x2', x(w.t[i])).style('opacity', 1);
        dot.attr('cx', x(w.t[i])).attr('cy', y(w.c[i])).style('opacity', 1);
        tip.innerHTML = `<b>Week of ${w.date[i]}</b><br><span class="k">Close</span> ${w.c[i].toLocaleString('en-US', { minimumFractionDigits: 2 })}<br>` +
          `<span class="k">Phase</span> <b style="color:var(--${ph.bull ? 'bullInk' : 'bearInk'})">${ph.bull ? 'Bull' : 'Bear'}</b> <span class="k">${w.date[ph.s]} → ${w.date[ph.e]}</span>`;
        placeTip(tip, x(w.t[i]), y(w.c[i]), W);
      })
      .on('mouseleave', () => { tip.style.opacity = 0; hair.style('opacity', 0); dot.style('opacity', 0); });
  },
  enter() { drawIn(this.line, 2400); },
  step(s) {
    this.bands.transition().delay((d, i) => s >= 1 ? DUR(i * 35) : 0).duration(DUR(500)).style('opacity', s >= 1 ? 1 : 0);
    this.ann.transition().delay(s >= 2 ? DUR(200) : 0).duration(DUR(500)).style('opacity', s >= 2 ? 1 : 0);
  }
};

/* ===== S3 noisy returns vs regimes ===== */
HOOK.s3 = {
  init() {
    const W = 680, H = 330, m = { l: 54, r: 10, t: 36, b: 64 }, w = D.weekly;
    const i0 = d3.bisectLeft(w.date, '1995-01-01'), i1 = d3.bisectLeft(w.date, '2013-01-01');
    const t = w.t.slice(i0, i1), r = d3.range(i0, i1).map(i => Math.log(w.c[i] / w.c[i - 1]));
    const svg = svgIn('#s3chart', W, H);
    svg.append('text').attr('x', m.l).attr('y', 14).style('fill', 'var(--ink2)').style('font-weight', 600)
      .text('Weekly S&P 500 log returns, 1995–2012');
    const x = d3.scaleLinear().domain([t[0], t[t.length - 1]]).range([m.l, W - m.r]);
    const ext = d3.max(r.map(Math.abs));
    const y = d3.scaleLinear().domain([-ext, ext]).range([H - m.b, m.t]);
    w.phases.filter(p => !p.bull && p.e >= i0 && p.s < i1).forEach(p => {
      const a = Math.max(p.s, i0), b = Math.min(p.e + 1, i1 - 1);
      svg.append('rect').attr('class', 'bearband').attr('x', x(w.t[a])).attr('width', x(w.t[b]) - x(w.t[a])).attr('y', m.t).attr('height', H - m.b - m.t);
    });
    svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(${m.l},0)`)
      .call(d3.axisLeft(y).ticks(5).tickFormat(d => MINUS(d3.format('.0%')(d))).tickSize(-(W - m.l - m.r)));
    this.bars = svg.append('g').selectAll('line').data(r).join('line')
      .attr('x1', (d, k) => x(t[k])).attr('x2', (d, k) => x(t[k])).attr('y1', y(0)).attr('y2', y(0))
      .style('stroke', 'var(--ink2)').style('stroke-width', 1).style('opacity', .8);
    this.r = r; this.y = y;
    yearAxis(svg, x, H - m.b, [1996, 2000, 2004, 2008, 2012]);
    svg.append('g').attr('transform', `translate(${m.l},${H - 18})`).call(g => {
      g.append('rect').attr('width', 14).attr('height', 12).attr('rx', 3).attr('y', -10).attr('class', 'bearband').style('stroke', 'var(--bearInk)');
      g.append('text').attr('x', 22).text('PS bear market');
    });
  },
  enter() {
    this.bars.attr('y2', this.y(0)).transition().delay((d, k) => DUR(k * 1.6)).duration(DUR(300)).attr('y2', d => this.y(d));
  }
};

/* ===== S4 candlestick anatomy ===== */
HOOK.s4 = {
  init() {
    const w = D.weekly, M = D.meta;
    $('#s4cap').innerHTML = `Week <i>t</i> = 1000: all 1,000 weekly candles from ${M.t1000_first} to ${M.t1000_last}.`;
    let up = -1, dn = -1;
    for (let i = 999; i >= 0 && (up < 0 || dn < 0); i--) {
      const wick = w.h[i] > Math.max(w.o[i], w.c[i]) * 1.003 && w.l[i] < Math.min(w.o[i], w.c[i]) * 0.997, body = Math.abs(w.c[i] - w.o[i]) / w.o[i] > .005;
      if (up < 0 && wick && body && w.c[i] > w.o[i]) up = i;
      if (dn < 0 && wick && body && w.c[i] < w.o[i]) dn = i;
    }
    const idx = [up, dn].sort((a, b) => a - b);
    const W = 560, H = 250, svg = svgIn('#s4anat', W, H);
    const GREEN = '#1f9d4a', RED = '#e5484d';
    idx.forEach((i, k) => {
      const y = d3.scaleLinear().domain([w.l[i], w.h[i]]).range([H - 40, 18]);
      const cx = 110 + k * 280, isUp = w.c[i] > w.o[i], col = isUp ? GREEN : RED, bw = 44;
      const g = svg.append('g').attr('class', 'cdl').style('opacity', 0);
      g.append('line').attr('x1', cx).attr('x2', cx).attr('y1', y(w.h[i])).attr('y2', y(w.l[i])).style('stroke', col).style('stroke-width', 3);
      g.append('rect').attr('x', cx - bw / 2).attr('width', bw).attr('y', y(Math.max(w.o[i], w.c[i])))
        .attr('height', Math.max(2, Math.abs(y(w.o[i]) - y(w.c[i])))).attr('rx', 3).style('fill', col);
      const lab = (v, txt, yy, side) => {
        const xx = side > 0 ? cx + bw / 2 + 10 : cx - bw / 2 - 10;
        g.append('line').attr('x1', side > 0 ? cx + (txt === 'High' || txt === 'Low' ? 3 : bw / 2) : cx - bw / 2).attr('x2', xx - side * 4).attr('y1', yy).attr('y2', yy).style('stroke', 'var(--faint)').style('stroke-dasharray', '2 3');
        g.append('text').attr('x', xx).attr('y', yy + 5).attr('text-anchor', side > 0 ? 'start' : 'end').style('font-size', '15px').style('fill', 'var(--ink2)')
          .html(`<tspan style="font-weight:600">${txt}</tspan> <tspan style="fill:var(--mute)">${v.toFixed(2)}</tspan>`);
      };
      lab(w.h[i], 'High', y(w.h[i]), 1); lab(w.l[i], 'Low', y(w.l[i]), 1);
      lab(w.o[i], 'Open', y(w.o[i]), -1); lab(w.c[i], 'Close', y(w.c[i]), -1);
      g.append('text').attr('x', cx).attr('y', H - 6).attr('text-anchor', 'middle').style('fill', col).style('font-weight', 600)
        .text(`${isUp ? 'Up' : 'Down'} · week of ${w.date[i]}`);
    });
    this.cdl = svg.selectAll('.cdl');
  },
  enter() {
    const img = $('#s4img');
    img.style.clipPath = 'inset(0 100% 0 0)';
    requestAnimationFrame(() => requestAnimationFrame(() => { img.style.clipPath = 'inset(0 0 0 0)'; }));
    this.cdl.style('opacity', 0).transition().delay((d, i) => DUR(600 + i * 400)).duration(DUR(600)).style('opacity', 1);
  },
  leave() { $('#s4img').style.clipPath = 'inset(0 100% 0 0)'; }
};

/* ===== S5 DINOv3 pipeline ===== */
HOOK.s5 = {
  steps: 4,
  init() {
    const st = $('#s5stage'); st.style.position = 'absolute';
    const P = 24, S = P * 14, X0 = 10, Y0 = 50;
    st.insertAdjacentHTML('beforeend', `
      <div class="paper" style="position:absolute;left:${X0}px;top:${Y0}px;width:${S}px;height:${S}px"><img src="img/t1000_224.png" alt="" style="width:${S}px;height:${S}px;image-rendering:pixelated;display:block" id="s5base"></div>
      <div style="position:absolute;left:${X0}px;top:${Y0 + S + 14}px;width:${S}px;text-align:center;font-size:17px" class="mute">224 × 224 × 3 input, <i>t</i> = 1000</div>
      <div id="s5patches" style="position:absolute;left:0;top:0"></div>
      <div id="s5tokLab" style="position:absolute;left:440px;top:${Y0 + 230}px;width:220px;text-align:center;font-size:17px;opacity:0;transition:opacity .5s" class="mute">196 patch tokens<br>(16 × 16 pixels each)</div>
      <div id="s5enc" style="position:absolute;left:720px;top:${Y0 + 40}px;width:250px;height:250px;border-radius:22px;border:1.5px solid var(--line2);
           background:linear-gradient(160deg,color-mix(in srgb,var(--lr) 26%,transparent),color-mix(in srgb,var(--mw) 18%,transparent));display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;opacity:0;transform:scale(.9);transition:opacity .6s, transform .7s cubic-bezier(.2,.75,.2,1), box-shadow .8s">
        <div style="font-size:15px;letter-spacing:.14em;color:var(--mute);font-family:'JetBrains Mono'">FROZEN</div>
        <div style="font-size:28px;font-weight:700;margin:8px 0">Transformer<br>encoder</div>
        <div style="font-size:16px;color:var(--ink2)">ViT-B/16 · 12 layers</div>
      </div>
      <div id="s5embLab" style="position:absolute;left:1060px;top:${Y0 + S + 14}px;width:340px;text-align:center;font-size:17px;opacity:0;transition:opacity .5s" class="mute">[CLS] embedding \\(x_t \\in \\mathbb{R}^{768}\\)<br><span class="faint" style="font-size:14px">actual values for <i>t</i> = 1000 (768 entries)</span></div>`);
    renderMathInElement($('#s5embLab'), { delimiters: [{ left: '\\(', right: '\\)', display: false }] });
    // arrows
    const svg = d3.select(st).append('svg').attr('width', 1408).attr('height', 470).style('position', 'absolute').style('left', 0).style('top', 0).style('pointer-events', 'none').style('overflow', 'visible');
    const defs = svg.append('defs');
    defs.append('marker').attr('id', 'arr').attr('viewBox', '0 0 10 10').attr('refX', 8).attr('refY', 5).attr('markerWidth', 7).attr('markerHeight', 7).attr('orient', 'auto')
      .append('path').attr('d', 'M0,0 L10,5 L0,10 z').style('fill', 'var(--gold)');
    const arrow = (x1, x2, yy) => svg.append('line').attr('x1', x1).attr('x2', x2).attr('y1', yy).attr('y2', yy).style('stroke', 'var(--gold)').style('stroke-width', 2).attr('marker-end', 'url(#arr)').style('opacity', 0);
    this.a1 = arrow(370, 425, Y0 + S / 2); this.a2 = arrow(665, 712, Y0 + S / 2); this.a3 = arrow(980, 1050, Y0 + S / 2);
    // grid overlay
    const g = svg.append('g').attr('class', 'grid14').style('opacity', 0);
    for (let k = 1; k < 14; k++) {
      g.append('line').attr('x1', X0 + k * P).attr('x2', X0 + k * P).attr('y1', Y0).attr('y2', Y0 + S).style('stroke', 'var(--gold)').style('stroke-width', 1);
      g.append('line').attr('y1', Y0 + k * P).attr('y2', Y0 + k * P).attr('x1', X0).attr('x2', X0 + S).style('stroke', 'var(--gold)').style('stroke-width', 1);
    }
    this.grid = g;
    // patches
    const host = $('#s5patches'); this.patches = [];
    for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) {
      const d = document.createElement('div');
      Object.assign(d.style, {
        position: 'absolute', left: (X0 + c * P) + 'px', top: (Y0 + r * P) + 'px', width: P + 'px', height: P + 'px',
        backgroundImage: 'url(img/t1000_224.png)', backgroundSize: `${S}px ${S}px`, backgroundPosition: `${-c * P}px ${-r * P}px`,
        imageRendering: 'pixelated', backgroundColor: '#fff', transformOrigin: '0 0', opacity: 0,
        transition: `transform .9s cubic-bezier(.3,.7,.2,1) ${(r * 14 + c) * 4}ms, opacity .5s ease ${(r * 14 + c) * 4}ms`,
        borderRadius: '2px', outline: '1px solid rgba(0,0,0,.08)'
      });
      host.appendChild(d); this.patches.push({ d, r, c, x: X0 + c * P, y: Y0 + r * P });
    }
    this.geo = { X0, Y0, S, P };
    // [CLS] embedding as a column vector: 768 real entries, each a signed bar (top = entry 1)
    const e = D.x1000, mx = d3.max(e.map(Math.abs)), n = e.length;
    const vx = 1180, half = 58, vy0 = Y0 + 4, vy1 = Y0 + S - 4, dy = (vy1 - vy0) / (n - 1);
    const vec = svg.append('g').style('opacity', 0);
    const br = (x, dir) => vec.append('path').attr('d', `M${x + dir * 10},${Y0 - 6} H${x} V${Y0 + S + 6} H${x + dir * 10}`)
      .style('fill', 'none').style('stroke', 'var(--ink2)').style('stroke-width', 2);
    br(vx - half - 14, 1); br(vx + half + 14, -1);
    vec.append('line').attr('x1', vx).attr('x2', vx).attr('y1', vy0).attr('y2', vy1).style('stroke', 'var(--line2)');
    this.bars = vec.append('g').selectAll('line').data(e).join('line')
      .attr('x1', vx).attr('x2', vx).attr('y1', (v, i) => vy0 + i * dy).attr('y2', (v, i) => vy0 + i * dy)
      .style('stroke', v => v >= 0 ? 'var(--gold)' : 'var(--lr)').style('stroke-width', 0.9);
    this.vec = vec; this.vx = vx; this.vscale = v => vx + v / mx * half;
    vec.append('text').attr('x', vx - half - 22).attr('y', vy0 + 5).attr('text-anchor', 'end').style('font-size', '13px').style('fill', 'var(--faint)').text('1');
    vec.append('text').attr('x', vx - half - 22).attr('y', vy1 + 4).attr('text-anchor', 'end').style('font-size', '13px').style('fill', 'var(--faint)').text('768');
    const f3 = v => MINUS(v.toFixed(3));
    const rows = [[1, e[0]], [2, e[1]], [3, e[2]], null, [768, e[767]]];
    const sub = k => String(k).split('').map(c => '₀₁₂₃₄₅₆₇₈₉'[+c]).join('');
    rows.forEach((r, k) => {
      const yy = k < 3 ? Y0 + 16 + k * 22 : k === 3 ? Y0 + S / 2 : Y0 + S - 6;
      vec.append('text').attr('x', vx + half + 30).attr('y', yy).style('font-size', '14px').style('font-family', 'JetBrains Mono, monospace')
        .style('fill', 'var(--ink2)').text(r ? `x${sub(r[0])} = ${f3(r[1])}` : '⋮');
    });
  },
  step(s) {
    const { X0, Y0, P } = this.geo;
    this.grid.transition().duration(DUR(500)).style('opacity', s === 1 ? .9 : 0);
    this.a1.transition().duration(DUR(400)).style('opacity', s >= 2 ? 1 : 0);
    this.a2.transition().delay(DUR(s >= 3 ? 300 : 0)).duration(DUR(400)).style('opacity', s >= 3 ? 1 : 0);
    this.a3.transition().duration(DUR(400)).style('opacity', s >= 4 ? 1 : 0);
    $('#s5tokLab').style.opacity = s >= 2 ? 1 : 0;
    $('#s5enc').style.opacity = s >= 3 ? 1 : 0;
    $('#s5enc').style.transform = s >= 3 ? 'none' : 'scale(.9)';
    $('#s5enc').style.boxShadow = s >= 3 ? '0 0 60px color-mix(in srgb,var(--mw) 45%,transparent)' : 'none';
    $('#s5embLab').style.opacity = s >= 4 ? 1 : 0;
    this.patches.forEach(p => {
      let tx = 0, ty = 0, sc = 1, op = 0;
      if (s === 2) { tx = 440 + p.c * 15.5 - p.x; ty = Y0 + 10 + p.r * 15.5 - p.y; sc = 0.5; op = 1; }
      if (s >= 3) { tx = 440 + p.c * 15.5 - p.x; ty = Y0 + 10 + p.r * 15.5 - p.y; sc = 0.5; op = 0.35; }
      if (s <= 1) { op = 0; }
      p.d.style.transform = `translate(${tx}px,${ty}px) scale(${sc})`;
      p.d.style.opacity = op;
    });
    this.vec.interrupt().transition().duration(DUR(300)).style('opacity', s >= 4 ? 1 : 0);
    this.bars.interrupt().transition().delay((v, i) => s >= 4 ? DUR(200 + i * 1.8) : 0).duration(DUR(300))
      .attr('x2', v => s >= 4 ? this.vscale(v) : this.vx);
  }
};

/* ===== S6 four windows ===== */
HOOK.s6 = {
  steps: 3,
  init() {
    const st = $('#s6stage');
    const FW = 560, FH = 332, CW = 280, CH = 166, CY = 430;
    const card = (key, x, y, w, h, title) => `
      <div class="paper s6card" data-k="${key}" style="position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:#fff">
        <img src="img/last_${key}.webp" alt="" class="wide" style="position:absolute;inset:0;width:100%;height:100%;transition:opacity .6s">
        <img src="img/last_${key}_224.png" alt="" class="sq" style="position:absolute;top:0;left:${(w - h) / 2}px;width:${h}px;height:${h}px;image-rendering:pixelated;opacity:0;transition:opacity .6s;outline:1px solid #ccd">
      </div>
      <div class="s6lab" data-k="${key}" style="position:absolute;left:${x}px;top:${y + h + 10}px;width:${w}px;font-size:16px;color:var(--ink2)">${title}</div>`;
    st.insertAdjacentHTML('beforeend',
      card('full', 0, 26, FW, FH, '<b>Expanding</b> <span class="mute">· full history, 5,103 weeks</span>') +
      card('w10', 0, CY, CW, CH, '<b>Rolling 10-year</b> <span class="mute">· 520 weeks</span>') +
      card('w5', 300, CY, CW, CH, '<b>Rolling 5-year</b> <span class="mute">· 260 weeks</span>') +
      card('w1', 600, CY, CW, CH, '<b>Rolling 1-year</b> <span class="mute">· 52 weeks</span>') +
      `<div class="faint" style="position:absolute;left:${FW + 30}px;top:40px;width:260px;font-size:16px;line-height:1.5">Charts at the final period: data through ${D.meta.final_chart_last}. Shaded spans on the expanding chart mark the rolling windows.</div>`);
    const svg = d3.select(st).append('svg').attr('width', 880).attr('height', 620).style('position', 'absolute').style('left', 0).style('top', 0).style('pointer-events', 'none').style('overflow', 'visible');
    const N = 5103, spans = [['w10', 520, 150], ['w5', 260, 440], ['w1', 52, 740]];
    this.spans = spans.map(([k, n, cx]) => {
      const x0 = FW * (1 - n / N);
      const g = svg.append('g').style('opacity', 0);
      g.append('rect').attr('x', x0).attr('y', 26).attr('width', Math.max(2, FW - x0)).attr('height', FH)
        .style('fill', 'color-mix(in srgb,var(--mw) 16%,transparent)').style('stroke', 'var(--mw)').style('stroke-width', 1.2);
      g.append('path').attr('d', `M${(x0 + FW) / 2},${26 + FH} C${(x0 + FW) / 2},${CY - 30} ${cx},${26 + FH + 20} ${cx},${CY - 4}`)
        .style('fill', 'none').style('stroke', 'var(--mw)').style('stroke-width', 1.5).style('stroke-dasharray', '4 4');
      return { k, g };
    });
  },
  step(s) {
    const vis = { w10: s >= 1, w5: s >= 2, w1: s >= 2 };
    this.spans.forEach(({ k, g }) => g.transition().duration(DUR(500)).style('opacity', vis[k] && s < 3 ? 1 : 0));
    $$('#s6stage .s6card, #s6stage .s6lab').forEach(c => {
      const k = c.dataset.k, on = k === 'full' || vis[k];
      c.style.transition = 'opacity .6s, transform .7s cubic-bezier(.2,.75,.2,1)';
      c.style.opacity = on ? 1 : 0; c.style.transform = on ? 'none' : 'translateY(16px)';
    });
    $$('#s6stage .wide').forEach(i => i.style.opacity = s >= 3 ? 0 : 1);
    $$('#s6stage .sq').forEach(i => i.style.opacity = s >= 3 ? 1 : 0);
    $$('#s6stage .paper').forEach(p => p.style.background = s >= 3 ? 'transparent' : '#fff');
    $$('#s6stage .paper').forEach(p => p.style.boxShadow = s >= 3 ? 'none' : '');
  }
};

/* ===== S7 stacking ===== */
HOOK.s7 = {
  steps: 3,
  init() {
    const W = 820, H = 400, svg = svgIn('#s7stack', W, H), L = 30, BW = 760;
    const blocks = [['full', 'Expanding', 1], ['10y', 'Rolling 10-year', .78], ['5y', 'Rolling 5-year', .58], ['1y', 'Rolling 1-year', .4]];
    this.blocks = blocks.map(([k, lab, op], i) => {
      const g = svg.append('g');
      g.append('rect').attr('width', BW / 4 - 4).attr('height', 34).attr('rx', 5).style('fill', 'var(--mw)').style('opacity', op);
      g.append('text').attr('x', 10).attr('y', 22).style('fill', 'var(--bg)').style('font-weight', 650).style('font-size', '14px').text(`x${'ₜ'} ${k} · 768`);
      g.append('text').attr('class', 'lab').attr('x', BW / 4 + 8).attr('y', 22).style('fill', 'var(--ink2)').text(lab);
      return { g, i };
    });
    this.L = L; this.BW = BW;
    const mk = (y, n, keep, col, lab) => {
      const g = svg.append('g').attr('transform', `translate(${L},${y})`).style('opacity', 0);
      const w = BW * n / 3072, wk = w * keep / n;
      g.append('rect').attr('width', w).attr('height', 34).attr('rx', 5).style('fill', 'var(--card2)').style('stroke', 'var(--line2)');
      g.append('rect').attr('class', 'keep').attr('width', 0).attr('height', 34).attr('rx', 5).style('fill', `var(--${col})`);
      g.append('text').attr('y', -10).style('fill', 'var(--ink2)').style('font-weight', 600).text(lab);
      g.append('text').attr('class', 'kv').attr('x', Math.max(wk, 0) + 10 > w ? w + 12 : w + 12).attr('y', 23).style('fill', `var(--${col})`).style('font-weight', 700)
        .text(`${comma(keep)} of ${comma(n)} kept (${(100 * keep / n).toFixed(1)}%)`);
      return { g, wk };
    };
    this.mw = mk(250, 3072, 2772, 'mw', 'MW-LR: 3,072 slopes after LASSO');
    this.lr = mk(340, 768, 643, 'lr', 'Single-window LR: 768 slopes after LASSO');
  },
  step(s) {
    const { L, BW } = this;
    this.blocks.forEach(({ g, i }) => {
      const stacked = s >= 1;
      g.transition().duration(DUR(800)).delay(DUR(i * 80))
        .attr('transform', stacked ? `translate(${L + i * BW / 4},150)` : `translate(${L},${10 + i * 44})`);
      g.select('.lab').transition().duration(DUR(400)).style('opacity', stacked ? 0 : 1);
    });
    const show = (o, on, dl) => {
      o.g.transition().duration(DUR(400)).delay(DUR(on ? dl : 0)).style('opacity', on ? 1 : 0);
      o.g.select('.keep').transition().duration(DUR(1100)).delay(DUR(on ? dl + 300 : 0)).attr('width', on ? o.wk : 0);
    };
    show(this.mw, s >= 1, 700); show(this.lr, s >= 2, 0);
  }
};

/* ===== S8 MS densities + timeline ===== */
HOOK.s8 = {
  steps: 1,
  init() {
    const p = D.ms_weekly_last, W = 640, H = 250, m = { l: 10, r: 10, t: 10, b: 52 };
    const svg = svgIn('#s8dens', W, H);
    const x = d3.scaleLinear().domain([-0.14, 0.14]).range([m.l, W - m.r]);
    const pdf = (z, mu, s2) => Math.exp(-((z - mu) ** 2) / (2 * s2)) / Math.sqrt(2 * Math.PI * s2);
    const zs = d3.range(-0.14, 0.1401, 0.001);
    const y = d3.scaleLinear().domain([0, pdf(p.mu_bull, p.mu_bull, p.sigma2_bull) * 1.08]).range([H - m.b, m.t]);
    const area = (mu, s2) => d3.area().x(z => x(z)).y0(y(0)).y1(z => y(pdf(z, mu, s2)))(zs);
    this.areas = [
      svg.append('path').attr('d', area(p.mu_bear, p.sigma2_bear)).style('fill', 'color-mix(in srgb,var(--bearInk) 35%,transparent)').style('stroke', 'var(--bearInk)').style('stroke-width', 2),
      svg.append('path').attr('d', area(p.mu_bull, p.sigma2_bull)).style('fill', 'color-mix(in srgb,var(--bullInk) 30%,transparent)').style('stroke', 'var(--bullInk)').style('stroke-width', 2)
    ];
    svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).ticks(7).tickFormat(d => MINUS(d3.format('.0%')(d))).tickSizeOuter(0));
    const sd = v => (Math.sqrt(v) * 100).toFixed(2), mu = v => MINUS((v * 100).toFixed(2));
    svg.append('text').attr('x', x(p.mu_bull) + 56).attr('y', y(pdf(p.mu_bull, p.mu_bull, p.sigma2_bull)) + 22).style('fill', 'var(--bullInk)').style('font-weight', 600)
      .text(`Bull: μ₁ = +${mu(p.mu_bull)}%, σ₁ = ${sd(p.sigma2_bull)}%`);
    svg.append('text').attr('x', x(-0.135)).attr('y', y(pdf(p.mu_bear, p.mu_bear, p.sigma2_bear)) - 14).style('fill', 'var(--bearInk)').style('font-weight', 600)
      .text(`Bear: μ₀ = ${mu(p.mu_bear)}%, σ₀ = ${sd(p.sigma2_bear)}%`);
    svg.append('text').attr('x', W / 2).attr('y', H - 8).attr('text-anchor', 'middle').style('fill', 'var(--faint)')
      .text('Weekly return densities at the final re-estimation');
    // timeline (schematic, expanding window)
    const T = svgIn('#s8tl', 704, 230), n = 6, x0 = 10, x1 = 690, init = 230, stepw = 56;
    this.rows = d3.range(n).map(k => {
      const yy = 8 + k * 30, g = T.append('g').style('opacity', 0);
      const isGap = k === 4;
      if (isGap) { g.append('text').attr('x', x0 + init / 2).attr('y', yy + 16).style('fill', 'var(--faint)').style('font-size', '20px').text('⋮'); return g; }
      const kk = k === 5 ? 78 : k, tw = k === 5 ? x1 - x0 - stepw : init + kk * stepw;
      g.append('rect').attr('x', x0).attr('y', yy).attr('width', tw).attr('height', 20).attr('rx', 4).style('fill', 'color-mix(in srgb,var(--lr) 40%,transparent)');
      g.append('rect').attr('x', x0 + tw + 3).attr('y', yy).attr('width', stepw - 3).attr('height', 20).attr('rx', 4).style('fill', 'var(--gold)');
      g.append('text').attr('x', x0 + 10).attr('y', yy + 15).style('fill', 'var(--ink)').style('font-size', '13px').style('font-weight', 600)
        .text(k === 0 ? 'estimate on first 520 obs' : k === 5 ? 'step 79: final re-estimation' : `step ${k + 1}: + ${k * 52} weeks`);
      return g;
    });
    T.append('g').attr('transform', 'translate(10,200)').call(g => {
      g.append('rect').attr('width', 14).attr('height', 12).attr('rx', 3).style('fill', 'color-mix(in srgb,var(--lr) 40%,transparent)');
      g.append('text').attr('x', 22).attr('y', 11).text('estimation sample');
      g.append('rect').attr('x', 190).attr('width', 14).attr('height', 12).attr('rx', 3).style('fill', 'var(--gold)');
      g.append('text').attr('x', 212).attr('y', 11).text('next 52 weekly forecasts (schematic)');
    });
  },
  step(s) { this.rows.forEach((g, k) => g.transition().delay(DUR(s >= 1 ? 300 + k * 220 : 0)).duration(DUR(400)).style('opacity', s >= 1 ? 1 : 0)); }
};

/* ===== S9 accuracy ===== */
HOOK.s9 = {
  steps: 2,
  init() {
    const M = D.oos_weekly.m, order = ['bh', 'ms', 'lr', 'mw'];
    const lab = { bh: 'Always Bull', ms: 'Markov switching', lr: 'Single-window LR', mw: 'MW-LR' };
    // dot plot
    const W = 640, H = 300, m = { l: 170, r: 30, t: 40, b: 40 }, svg = svgIn('#s9dots', W, H);
    svg.append('text').attr('x', 0).attr('y', 14).style('fill', 'var(--ink2)').style('font-weight', 600).text('Accuracy');
    const x = d3.scaleLinear().domain([0.70, 0.79]).range([m.l, W - m.r]);
    const y = d3.scalePoint().domain(order).range([m.t + 20, H - m.b - 10]);
    svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(0,${H - m.b})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat(d3.format('.0%')).tickSize(-(H - m.b - m.t)));
    svg.append('line').attr('x1', x(M.bh.acc)).attr('x2', x(M.bh.acc)).attr('y1', m.t).attr('y2', H - m.b).style('stroke', 'var(--gold)').style('stroke-dasharray', '5 4').style('stroke-width', 1.5);
    svg.append('text').attr('x', x(M.bh.acc) + 6).attr('y', H - m.b - 8).style('fill', 'var(--gold)').style('font-size', '13px').style('font-weight', 600).text('Always-Bull hurdle');
    this.dots = order.map(k => {
      const g = svg.append('g');
      g.append('text').attr('x', m.l - 16).attr('y', y(k) + 5).attr('text-anchor', 'end').attr('class', 'dlab').text(lab[k]);
      g.append('circle').attr('cx', x(0.70)).attr('cy', y(k)).attr('r', 9).style('fill', `var(--${k})`).style('stroke', 'var(--bg)').style('stroke-width', 2);
      g.append('text').attr('class', 'val').attr('x', x(M[k].acc)).attr('y', y(k) - 16).attr('text-anchor', 'middle').style('fill', 'var(--ink)').style('font-weight', 650).style('opacity', 0).text(pct(M[k].acc));
      return { g, k };
    });
    this.x = x; this.M = M;
    // bars: bear and bull identified
    const B = svgIn('#s9bars', 704, 300), mods = ['ms', 'lr', 'mw'];
    const panel = (ox, key, total, title) => {
      const xb = d3.scaleLinear().domain([0, total]).range([0, 240]);
      B.append('text').attr('x', ox).attr('y', 14).style('fill', 'var(--ink2)').style('font-weight', 600).text(title);
      return mods.map((k, i) => {
        const yy = 50 + i * 70;
        B.append('rect').attr('x', ox).attr('y', yy).attr('width', 240).attr('height', 26).attr('rx', 4).style('fill', 'var(--card2)');
        const r = B.append('rect').attr('x', ox).attr('y', yy).attr('width', 0).attr('height', 26).attr('rx', 4).style('fill', `var(--${k})`);
        B.append('text').attr('x', ox).attr('y', yy - 7).style('font-size', '13px').style('fill', 'var(--mute)').text(lab[k]);
        const t = B.append('text').attr('x', ox + 250).attr('y', yy + 19).style('fill', 'var(--ink)').style('font-weight', 650).style('font-size', '17px').text(comma(M[k][key]));
        return { r, w: xb(M[k][key]), t };
      });
    };
    this.bars = [...panel(0, 'bear', 1076, 'Bear weeks identified (of 1,076)'), ...panel(380, 'bull', 2988, 'Bull weeks identified (of 2,988)')];
    // strips
    runsStrips('#s9strips', 1408, [{ key: 'ps', label: 'PS dating' }, { key: 'mw', label: 'MW-LR' }, { key: 'ms', label: 'Markov sw.' }, { key: 'lr', label: 'Single LR' }],
      D.runs_weekly, D.oos_weekly.t[0], D.oos_weekly.t[D.oos_weekly.t.length - 1] + 1 / 52, { ticks: d3.range(1950, 2030, 10), rowH: 30, gap: 10, h: 250 });
  },
  enter() {
    const { x, M } = this;
    this.dots.forEach(({ g, k }, i) => {
      g.select('circle').attr('cx', x(0.70)).transition().delay(DUR(200 + i * 180)).duration(DUR(900)).ease(d3.easeCubicOut).attr('cx', x(M[k].acc));
      g.select('.val').style('opacity', 0).transition().delay(DUR(900 + i * 180)).duration(DUR(400)).style('opacity', 1);
    });
    this.bars.forEach((b, i) => b.r.attr('width', 0).transition().delay(DUR(500 + i * 90)).duration(DUR(900)).attr('width', b.w));
  }
};

/* ===== generic multi-line time chart with hover ===== */
function timeChart(host, W, H, t, series, opt) {
  const m = Object.assign({ l: 70, r: 120, t: 20, b: 36 }, opt.m || {});
  const svg = svgIn(host, W, H);
  const x = d3.scaleLinear().domain(opt.xdom || d3.extent(t)).range([m.l, W - m.r]);
  const y = (opt.log ? d3.scaleLog() : d3.scaleLinear()).domain(opt.ydom).range([H - m.b, m.t]);
  if (opt.log) y.clamp(true);
  const clipId = 'clip' + Math.random().toString(36).slice(2);
  svg.append('clipPath').attr('id', clipId).append('rect').attr('x', m.l).attr('y', m.t - 4).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b + 8);
  const gy = svg.append('g').attr('class', 'axis gridl').attr('transform', `translate(${m.l},0)`);
  const gx = svg.append('g').attr('class', 'axis').attr('transform', `translate(0,${H - m.b})`);
  const yAx = () => d3.axisLeft(y).tickValues(opt.yticks || null).ticks(opt.yticks ? null : 6).tickFormat(opt.yfmt).tickSize(-(W - m.l - m.r));
  const xAx = () => {
    const ax = d3.axisBottom(x).tickSizeOuter(0);
    if (opt.xfmt) return ax.ticks(opt.xticks || 8).tickFormat(opt.xfmt);
    const [a, b] = x.domain(), st = b - a > 50 ? 10 : b - a > 12 ? 5 : 1;
    return ax.tickValues(d3.range(Math.ceil(a / st) * st, b + 1e-9, st)).tickFormat(d3.format('d'));
  };
  gy.call(yAx()); gx.call(xAx());
  if (opt.zero) svg.append('line').attr('x1', m.l).attr('x2', W - m.r).attr('y1', y(0)).attr('y2', y(0)).style('stroke', 'var(--line2)');
  const g = svg.append('g').attr('clip-path', `url(#${clipId})`);
  const line = d3.line().x((d, i) => x(t[i])).y(d => y(d));
  const paths = series.map(s => g.append('path').attr('class', `ln s-${s.k}`).style('stroke-width', s.k === 'mw' ? 2.6 : 1.8).attr('d', line(s.v)));
  const labs = series.map(s => svg.append('text').attr('class', `lbl ${s.k}`).attr('x', W - m.r + 10).text(s.name));
  const placeLabs = () => {
    // direct labels at the right end; de-overlap vertically
    const L = series.map((s, i) => ({ i, y: y(s.v[s.v.length - 1]) })).sort((a, b) => a.y - b.y);
    for (let k = 1; k < L.length; k++) if (L[k].y - L[k - 1].y < 19) L[k].y = L[k - 1].y + 19;
    L.forEach(o => labs[o.i].attr('y', o.y + 5));
  };
  if (!opt.nolabels) placeLabs(); else labs.forEach(l => l.remove());
  // hover
  const tip = tipIn(host), hair = svg.append('line').attr('class', 'xhair').attr('y1', m.t).attr('y2', H - m.b).style('opacity', 0);
  const dots = series.map(s => svg.append('circle').attr('r', 4.5).style('fill', `var(--${s.k})`).style('stroke', 'var(--bg)').style('stroke-width', 2).style('opacity', 0));
  svg.append('rect').attr('x', m.l).attr('y', m.t).attr('width', W - m.l - m.r).attr('height', H - m.t - m.b).style('fill', 'transparent')
    .on('mousemove', ev => {
      const [px] = d3.pointer(ev);
      const i = Math.max(0, Math.min(t.length - 1, d3.bisectCenter(t, x.invert(px))));
      const xx = x(t[i]);
      if (xx < m.l || xx > W - m.r) return;
      hair.attr('x1', xx).attr('x2', xx).style('opacity', 1);
      series.forEach((s, k) => dots[k].attr('cx', xx).attr('cy', y(s.v[i])).style('opacity', 1));
      const rows = series.map(s => ({ s, v: s.v[i] })).sort((a, b) => b.v - a.v)
        .map(({ s, v }) => `<span class="sw" style="background:var(--${s.k})"></span>${s.name} <b style="float:right;margin-left:14px">${opt.tipfmt(v)}</b>`).join('<br>');
      tip.innerHTML = `<b>${opt.when(i)}</b><br>${rows}`;
      placeTip(tip, xx, d3.pointer(ev)[1], W);
    })
    .on('mouseleave', () => { tip.style.opacity = 0; hair.style('opacity', 0); dots.forEach(d => d.style('opacity', 0)); });
  return {
    svg, x, y, paths, labs, m, line,
    zoom(dom, dur) {
      x.domain(dom);
      gx.transition().duration(DUR(dur)).call(xAx());
      paths.forEach((p, k) => p.transition().duration(DUR(dur)).attr('d', line(series[k].v)));
    }
  };
}

/* ===== S10 cumulative wealth ===== */
HOOK.s10 = {
  init() {
    const O = D.oos_weekly, M = O.m, keys = ['bh', 'lr', 'ms', 'mw'];
    const series = keys.map(k => ({ k, name: NAME[k], v: O.cum[k] }));
    const all = keys.flatMap(k => O.cum[k]);
    this.ch = timeChart('#s10chart', 960, 560, O.t, series, {
      log: true, ydom: [d3.min(all) * 0.9, d3.max(all) * 1.15], yticks: [1, 2, 5, 10, 20, 50, 100, 200, 500],
      yfmt: d => '$' + d3.format(',')(d), m: { l: 70, r: 150 },
      tipfmt: v => '$' + v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 }), when: i => `Week of ${O.date[i]}`
    });
    const best = { ann: d3.max(keys, k => +M[k].ann.toFixed(4)), sharpe: d3.max(keys, k => +M[k].sharpe.toFixed(2)) };
    $('#s10tab tbody').innerHTML = keys.map(k => `<tr class="${k === 'mw' ? 'hero' : ''}"><td>${sw(k)}${NAME[k]}</td>` +
      `<td class="${+M[k].ann.toFixed(4) === best.ann ? 'best' : ''}">${pct(M[k].ann)}</td><td class="${+M[k].sharpe.toFixed(2) === best.sharpe ? 'best' : ''}">${M[k].sharpe.toFixed(2)}</td></tr>`).join('');
  },
  enter() { this.ch.paths.forEach((p, i) => drawIn(p, 2200, i * 250)); }
};

/* ===== S11 CRRA ===== */
HOOK.s11 = {
  steps: 2,
  init() {
    const C = D.oos_weekly.crra, g = C.gamma, W = 920, H = 580;
    const keys = ['lr', 'ms', 'mw'];
    const ext = d3.extent(keys.flatMap(k => C.fee[k]));
    const series = keys.map(k => ({ k, name: NAME[k], v: C.fee[k] }));
    this.ch = timeChart('#s11chart', W, H, g, series, {
      ydom: [Math.min(ext[0], 0) - 20, ext[1] + 30], zero: true, xdom: [1, 10], xticks: 9, xfmt: d3.format('d'),
      yfmt: d => MINUS(d), m: { l: 70, r: 160, b: 54 },
      tipfmt: v => MINUS(v.toFixed(2)) + ' bps', when: i => `γ = ${g[i].toFixed(1)}`
    });
    const { svg, x, y, m } = this.ch;
    svg.append('text').attr('x', (m.l + W - m.r) / 2).attr('y', H - 10).attr('text-anchor', 'middle').style('fill', 'var(--mute)').text('Relative risk aversion γ');
    svg.append('text').attr('transform', `translate(18,${(H - m.b + m.t) / 2}) rotate(-90)`).attr('text-anchor', 'middle').style('fill', 'var(--mute)').text('Fee over buy-and-hold (annualised bps)');
    this.cross = svg.append('g').style('opacity', 0);
    [['lr', C.cross.lr], ['ms', C.cross.ms]].forEach(([k, gv], i) => {
      this.cross.append('line').attr('x1', x(gv)).attr('x2', x(gv)).attr('y1', y(0)).attr('y2', H - m.b).style('stroke', `var(--${k})`).style('stroke-dasharray', '4 4');
      this.cross.append('circle').attr('cx', x(gv)).attr('cy', y(0)).attr('r', 6).style('fill', `var(--${k})`).style('stroke', 'var(--bg)').style('stroke-width', 2);
      this.cross.append('text').attr('x', x(gv) + (i ? 8 : -8)).attr('y', y(0) + 24 + i * 0).attr('text-anchor', i ? 'start' : 'end').style('fill', `var(--${k})`).style('font-weight', 650).text(`γ = ${gv.toFixed(2)}`);
    });
    this.pts = svg.append('g').style('opacity', 0);
    [[1, 1.26], [5, 146.09], [10, 348.18]].forEach(([gv, txt]) => {
      const i = g.findIndex(v => Math.abs(v - gv) < 1e-9), v = C.fee.mw[i];
      this.pts.append('circle').attr('cx', x(gv)).attr('cy', y(v)).attr('r', 7).style('fill', 'var(--mw)').style('stroke', 'var(--bg)').style('stroke-width', 2.5);
      this.pts.append('text').attr('x', x(gv) + (gv === 10 ? -12 : 0)).attr('y', y(v) - 16).attr('text-anchor', gv === 10 ? 'end' : 'middle').style('fill', 'var(--ink)').style('font-weight', 700).text(v.toFixed(2));
    });
  },
  enter() {},
  step(s) {
    const [lr, ms, mw] = this.ch.paths, [llr, lms, lmw] = this.ch.labs;
    if (s === 0) { drawIn(lr, 1400); drawIn(ms, 1400, 200); }
    mw.style('opacity', s >= 2 ? 1 : 0); lmw.style('opacity', s >= 2 ? 1 : 0);
    if (s === 2) drawIn(mw, 1400);
    this.cross.transition().duration(DUR(500)).style('opacity', s >= 1 ? 1 : 0);
    this.pts.transition().delay(DUR(s >= 2 ? 1200 : 0)).duration(DUR(500)).style('opacity', s >= 2 ? 1 : 0);
  }
};

/* ===== S12 drawdown ===== */
HOOK.s12 = {
  steps: 1,
  init() {
    const O = D.oos_weekly, keys = ['bh', 'lr', 'ms', 'mw'];
    const series = keys.map(k => ({ k, name: NAME[k], v: O.dd[k] }));
    this.t = O.t;
    this.ch = timeChart('#s12chart', 1470, 480, O.t, series, {
      ydom: [-0.66, 0.02], yfmt: d => MINUS(d3.format('.0%')(d)), m: { l: 70, r: 170 },
      tipfmt: v => pct(v), when: i => `Week of ${O.date[i]}`, xticks: 10
    });
    const { svg } = this.ch;
    this.ann = svg.append('g').style('opacity', 0);
    // minima within 2007–2010 (asserted in extract.py: LR −61.80%, MW-LR −17.05%)
    const i0 = d3.bisectLeft(O.t, 2007), i1 = d3.bisectLeft(O.t, 2011);
    this.marks = ['lr', 'mw'].map(k => { let j = i0; for (let i = i0; i < i1; i++) if (O.dd[k][i] < O.dd[k][j]) j = i; return { k, j, v: O.dd[k][j] }; });
  },
  enter(el, s) { if (!s) this.ch.paths.forEach((p, i) => drawIn(p, 2000, i * 200)); },
  step(s) {
    const { ch } = this;
    ch.zoom(s >= 1 ? [2007, 2011] : d3.extent(this.t), 1100);
    ch.labs.forEach(l => l.transition().duration(DUR(400)).style('opacity', 1));
    this.ann.selectAll('*').remove();
    if (s >= 1) {
      this.marks.forEach(({ k, j, v }) => {
        const cx = ch.x.domain([2007, 2011])(this.t[j]);
        this.ann.append('circle').attr('cx', cx).attr('cy', ch.y(v)).attr('r', 7).style('fill', 'none').style('stroke', `var(--${k})`).style('stroke-width', 2.5);
        this.ann.append('text').attr('class', 'halo').attr('x', cx + 14).attr('y', ch.y(v) + (k === 'mw' ? -10 : 5)).style('fill', `var(--${k})`).style('font-weight', 700).style('font-size', '18px').text(`${pct(v)} · ${D.oos_weekly.date[j]}`);
      });
    }
    this.ann.transition().delay(DUR(s >= 1 ? 1000 : 0)).duration(DUR(400)).style('opacity', s >= 1 ? 1 : 0);
  }
};

/* ===== S13 daily table ===== */
HOOK.s13 = {
  steps: 1,
  init() {
    const M = D.oos_daily.m, keys = ['bh', 'ms', 'lr', 'mw'];
    const lab = { bh: 'Buy-and-hold / Always Bull', ms: 'Markov switching', lr: 'Single-window LR', mw: 'MW-LR' };
    const r2 = v => +(v * 100).toFixed(2), r2s = v => +v.toFixed(2);
    const best = { acc: d3.max(keys, k => r2(M[k].acc)), ann: d3.max(keys, k => r2(M[k].ann)), sh: d3.max(keys, k => r2s(M[k].sharpe)), dd: d3.max(keys, k => r2(M[k].mdd)) };
    $('#s13tab tbody').innerHTML = keys.map(k => `<tr class="${k === 'mw' ? 'hero' : ''}"><td>${sw(k)}${lab[k]}</td>` +
      `<td class="${r2(M[k].acc) === best.acc ? 'best' : ''}">${pct(M[k].acc)}</td>` +
      `<td class="${r2(M[k].ann) === best.ann ? 'best' : ''}">${pct(M[k].ann)}</td>` +
      `<td class="${r2s(M[k].sharpe) === best.sh ? 'best' : ''}">${M[k].sharpe.toFixed(2)}</td>` +
      `<td class="${r2(M[k].mdd) === best.dd ? 'best' : ''}">${pct(M[k].mdd)}</td></tr>`).join('');
  }
};

/* ===== S14 daily MS ===== */
HOOK.s14 = {
  steps: 2,
  init() {
    const O = D.oos_daily, keys = ['bh', 'lr', 'ms', 'mw'];
    const cw = O.facts.cw;
    $('#s14msacc').textContent = `${pct(cw.weekly.ms)} → ${pct(cw.daily.ms)}`;
    const all = keys.flatMap(k => O.cum[k]);
    this.ch = timeChart('#s14chart', 930, 340, O.t, keys.map(k => ({ k, name: NAME[k], v: O.cum[k] })), {
      log: true, ydom: [d3.min(all) * 0.9, d3.max(all) * 1.2], yticks: [1, 2, 5, 10, 20, 50],
      yfmt: d => '$' + d, m: { l: 60, r: 150, t: 30 }, xticks: 9,
      tipfmt: v => '$' + v.toFixed(2), when: i => `≈ ${ymLabel(O.t[i])}`
    });
    this.ch.svg.append('text').attr('x', 60).attr('y', 12).style('fill', 'var(--ink2)').style('font-weight', 600).text('Daily out-of-sample wealth of $1, 1982–2026 (log scale)');
    const t = O.t;
    runsStrips('#s14strips', 930, [{ key: 'ps', label: 'PS dating' }, { key: 'mw', label: 'MW-LR' }, { key: 'ms', label: 'Markov sw.' }],
      D.runs_daily, t[0], t[t.length - 1] + 1 / 252, { ticks: d3.range(1985, 2030, 5), rowH: 32, gap: 10, h: 230, unit: 1 / 252 });
  },
  enter() { this.ch.paths.forEach((p, i) => drawIn(p, 2000, i * 200)); }
};

/* ===== S15 robustness ===== */
HOOK.s15 = {
  init() {
    const R = D.robust, us = D.oos_weekly.m.mw;
    const rows = [['us', 'US convention', 'green up, red down', us], ['grey', 'Grayscale', 'colour removed', R.grey], ['cn', 'Chinese convention', 'red up, green down', R.cn]];
    const best = k => d3.max(rows, r => +(r[3][k]).toFixed(k === 'sharpe' ? 2 : 4));
    const B = { acc: best('acc'), ann: best('ann'), sharpe: best('sharpe'), mdd: best('mdd') };
    const cell = (k, v, txt) => `<div><div class="faint" style="font-size:13px;letter-spacing:.06em;text-transform:uppercase">${k}</div><div style="font-size:22px;font-weight:650" class="${v ? 'gold' : ''}">${txt}</div></div>`;
    $('#s15colors').innerHTML = rows.map(([key, name, sub, m]) => `
      <div class="card" style="padding:16px">
        <div class="paper" style="background:#fff"><img src="img/color_${key}.webp" alt="" style="width:100%;height:auto;display:block"></div>
        <div style="margin:14px 4px 10px;font-size:20px;font-weight:650">${name} <span class="mute" style="font-weight:400;font-size:16px">· ${sub}</span></div>
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:0 4px">
          ${cell('Acc.', +m.acc.toFixed(4) === B.acc, pct(m.acc))}${cell('Return', +m.ann.toFixed(4) === B.ann, pct(m.ann))}
          ${cell('Sharpe', +m.sharpe.toFixed(2) === B.sharpe, m.sharpe.toFixed(2))}${cell('Max DD', +m.mdd.toFixed(4) === B.mdd, pct(m.mdd))}
        </div></div>`).join('');
    $('#s15movie').innerHTML = [400, 1500, 2500, 3600].map(k => `<img src="img/spectre_${k}.webp" alt="" style="width:170px;height:96px;object-fit:cover;border-radius:8px;box-shadow:var(--shadow)">`).join('');
  }
};

/* ===== S16 attention layers ===== */
HOOK.s16 = {
  steps: 1,
  init() {
    const dots = $('#s16dots');
    this.imgs = d3.range(1, 13).map(k => { const im = new Image(); im.src = `img/attn_${String(k).padStart(2, '0')}.webp`; return im; });
    for (let k = 1; k <= 12; k++) {
      const b = document.createElement('button');
      Object.assign(b.style, { width: '26px', height: '26px', borderRadius: '6px', border: '1px solid var(--line2)', background: 'transparent', color: 'var(--mute)', font: '600 12px Inter', cursor: 'pointer' });
      b.textContent = k; b.onclick = e => { e.stopPropagation(); this.pause(); this.show(k); };
      dots.appendChild(b);
    }
    const pb = this.pb = document.createElement('button');
    Object.assign(pb.style, { marginLeft: '8px', height: '26px', padding: '0 10px', borderRadius: '6px', border: '1px solid var(--gold)', background: 'transparent', color: 'var(--gold)', font: '600 12px Inter', cursor: 'pointer' });
    pb.onclick = e => { e.stopPropagation(); this.playing ? this.pause() : this.play(this.k % 12 + 1); };
    dots.appendChild(pb);
  },
  show(k) {
    this.k = k;
    $('#s16img').src = `img/attn_${String(k).padStart(2, '0')}.webp`;
    $('#s16lab').textContent = `Layer ${k} / 12`;
    $$('#s16dots button').forEach((b, i) => { b.style.background = i + 1 === k ? 'var(--gold)' : 'transparent'; b.style.color = i + 1 === k ? '#111' : 'var(--mute)'; });
  },
  // loop layers 1 → 12 with a longer hold on the final layer; layer buttons pause, ❚❚/▶ toggles
  play(k = 1) {
    clearTimeout(this.timer); this.playing = true; this.pb.textContent = '❚❚ Pause';
    const tick = () => { this.show(this.k = k); const hold = k === 12 ? 2400 : k === 1 ? 900 : 520; k = k % 12 + 1; this.timer = setTimeout(tick, hold); };
    tick();
  },
  pause() { clearTimeout(this.timer); this.playing = false; if (this.pb) this.pb.textContent = '▶ Play'; },
  enter() {
    if (STATIC) { this.pause(); this.show(this.k = 12); return; }
    this.play(1);
  },
  leave() { this.pause(); }
};

/* ---------------- engine ---------------- */
const slides = $$('.slide');
const nSteps = slides.map(s => {
  const h = HOOK[s.id];
  const fromDom = d3.max($$('[data-step]', s), e => +e.dataset.step) || 0;
  return Math.max(fromDom, (h && h.steps) || 0);
});
const inited = new Set();
let cur = -1, step = 0;
function ensureInit(i) {
  const s = slides[i], h = HOOK[s.id];
  if (h && h.init && !inited.has(i)) { h.init(s); inited.add(i); }
}
function applyStep() {
  const s = slides[cur], h = HOOK[s.id];
  $$('[data-step]', s).forEach(e => e.classList.toggle('shown', step >= +e.dataset.step));
  if (h && h.step) h.step(step);
  $('#progress').style.width = ((cur + (nSteps[cur] ? step / (nSteps[cur] + 1) : 0)) / (slides.length - 1) * 100) + '%';
  if (document.activeElement !== pageIn) pageIn.value = cur + 1;
  $('#pageTot').textContent = `/ ${slides.length}`;
  history.replaceState(null, '', `#/${cur + 1}${step ? '/' + step : ''}`);
}
function go(i, s = 0) {
  i = Math.max(0, Math.min(slides.length - 1, i));
  s = Math.max(0, Math.min(nSteps[i], s));
  if (i !== cur) {
    const prev = slides[cur], ph = prev && HOOK[prev.id];
    if (ph && ph.leave) ph.leave(prev);
    slides.forEach((sl, k) => { sl.classList.toggle('active', k === i); sl.classList.toggle('past', k < i); });
    ensureInit(i);
    cur = i; step = s;
    const h = HOOK[slides[i].id];
    applyStep();
    if (h && h.enter) h.enter(slides[i], s);
  } else { step = s; applyStep(); }
  if (i + 1 < slides.length) setTimeout(() => ensureInit(i + 1), 50);
}
function next() { if (step < nSteps[cur]) go(cur, step + 1); else if (cur < slides.length - 1) go(cur + 1, 0); }
function prev() { if (step > 0) go(cur, step - 1); else if (cur > 0) go(cur - 1, nSteps[cur - 1]); }
let hintT = setTimeout(() => $('#hint').style.opacity = 0, 6000);
/* page-jump box (bottom right): type a number, Enter jumps; Esc cancels; G focuses it */
const pageIn = $('#pageIn');
pageIn.addEventListener('focus', () => pageIn.select());
pageIn.addEventListener('blur', () => { pageIn.value = cur + 1; });
pageIn.addEventListener('keydown', e => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    const n = parseInt(pageIn.value, 10);
    if (n >= 1 && n <= slides.length) go(n - 1, 0);
    pageIn.blur();
  } else if (e.key === 'Escape') pageIn.blur();
});
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  if (e.key === 'g' || e.key === 'G') { e.preventDefault(); pageIn.focus(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key;
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next(); }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev(); }
  else if (k === 'Home') go(0); else if (k === 'End') go(slides.length - 1);
  else if (k === 'f' || k === 'F') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {}); }
  else if (k === 't' || k === 'T') {
    root.dataset.theme = root.dataset.theme === 'light' ? 'dark' : 'light';
    try { localStorage.setItem('mew-theme', root.dataset.theme); } catch (er) {}
    themeHooks.forEach(f => f());
  } else return;
  $('#hint').style.opacity = 0; clearTimeout(hintT);
});
const hm = location.hash.match(/#\/(\d+)(?:\/(\d+))?/);
go(hm ? +hm[1] - 1 : 0, hm && hm[2] ? +hm[2] : 0);
if (Q.has('all')) go(cur, nSteps[cur]);
if (Q.has('selftest')) {  // walk every step forward then back; reports runtime errors in the console
  let fwd = true, n = 0;
  const tick = () => {
    n++;
    if (fwd) { if (cur === slides.length - 1 && step === nSteps[cur]) fwd = false; else next(); }
    else { if (cur === 0 && step === 0) { console.log('SELFTEST_DONE steps=' + n); return; } prev(); }
    setTimeout(tick, 120);
  };
  setTimeout(tick, 300);
}
})();
