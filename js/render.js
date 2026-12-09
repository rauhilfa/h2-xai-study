/* Draws the scenario card (situation + AI advice) as inline SVG from stimuli.json. */
const R = {
  fmt: (v, d = 1) => (v === null || v === undefined || Number.isNaN(v)) ? '–' : Number(v).toFixed(d),
  units: {ghi: 'W/m²', ghi_lag1: 'W/m²', ghi_lag2: 'W/m²', ghi_lag3: 'W/m²', ghi_diff1: 'W/m²', dni: 'W/m²', dhi: 'W/m²',
          clr_next: 'W/m²', cloud: '%', cloud_diff1: '%', t2m: '°C', ws10m: 'm/s', rh2m: '%', precip: 'mm',
          elev_next: '°', csi: '', csi_lag1: ''},
  esc: (s) => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])),

  // radiation over the last hours, clear-sky reference, and clear-sky value of the next hour
  radiationSVG(st, T) {
    const W = 460, H = 200, L = 46, Rr = 16, Tp = 14, B = 34;
    const h = st.history, n = h.hour.length;
    const xs = [...h.hour.map((_, i) => i), n];                // last slot = next hour
    const ymax = Math.max(1000, ...h.clr.filter(v => v !== null), st.next.clr_ghi || 0) * 1.05;
    const x = (i) => L + i * (W - L - Rr) / n, y = (v) => Tp + (1 - v / ymax) * (H - Tp - B);
    const path = (arr) => arr.map((v, i) => v === null ? '' : `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    let g = '';
    [0, 250, 500, 750, 1000].filter(v => v <= ymax).forEach(v => {
      g += `<line x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}" class="grid"/><text x="${L - 6}" y="${y(v) + 4}" class="ax" text-anchor="end">${v}</text>`; });
    xs.forEach((i) => {
      const lab = i < n ? `${String(h.hour[i]).padStart(2, '0')}:00` : st.next_label;
      g += `<text x="${x(i)}" y="${H - B + 16}" class="ax" text-anchor="middle"${i === n ? ' font-weight="700"' : ''}>${lab}</text>`; });
    g += `<rect x="${x(n - 0.5)}" y="${Tp}" width="${x(n) - x(n - 0.5) + Rr - 2}" height="${H - Tp - B}" class="nextzone"/>`;
    g += `<text x="${x(n) - 4}" y="${Tp + 12}" class="ax" text-anchor="end">${T.nextHour}</text>`;
    g += `<path d="${path(h.clr)} L${x(n)},${y(st.next.clr_ghi || 0)}" class="clr"/>`;
    g += `<path d="${path(h.ghi)}" class="ghi"/>`;
    h.ghi.forEach((v, i) => { if (v !== null) g += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" class="ghi-pt"/>`; });
    g += `<circle cx="${x(n)}" cy="${y(st.next.clr_ghi || 0)}" r="4" class="clr-pt"/>`;
    g += `<text x="12" y="${(H - B) / 2}" class="ax" transform="rotate(-90 12 ${(H - B) / 2})" text-anchor="middle">W/m²</text>`;
    const leg = `<div class="legend"><span class="lg-ghi"></span>${T.legGhi} <span class="lg-clr"></span>${T.legClr}</div>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${T.chartTitle}">${g}</svg>${leg}`;
  },

  situationHTML(st, T, lang, meta) {
    const s = st.system, nw = st.now;
    const status = s.status === 'RUN' ? `<span class="pill run">${T.run}</span>` : `<span class="pill stb">${T.standby}</span>`;
    const facts = [
      [T.fCloud, nw.cloud === null ? '–' : `${R.fmt(nw.cloud, 0)} %`],
      [T.fTemp, `${R.fmt(nw.t2m, 0)} °C`], [T.fWind, `${R.fmt(nw.ws10m, 1)} m/s`],
      [T.fStatus, status], [T.fH2now, `${R.fmt(s.h2_now, 1)} ${T.unitH2}`]];
    return `<div class="card">
      <div class="card-head"><b>${R.esc(st.site_name)}</b>, ${st.date_label[lang] || st.date_label.en} · ${T.now} ${st.time_label}</div>
      <div class="card-title">${T.chartTitle}</div>
      ${R.radiationSVG(st, T)}
      <table class="facts">${facts.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}</table>
      <div class="rule">${T.rule(R.fmt(st.threshold_h2, 1), st.next_label)}</div>
    </div>`;
  },

  // forecast gauge: 0..H2 max, threshold line, forecast marker, optional 80% range
  gaugeSVG(st, cond, T, h2max) {
    const W = 460, H = 104, L = 16, Rr = 16, yb = 44;
    const x = (v) => L + Math.max(0, Math.min(1, v / h2max)) * (W - L - Rr);
    const a = st.ai, xt = x(st.threshold_h2); let g = '';
    g += `<rect x="${L}" y="${yb - 18}" width="${xt - L}" height="36" class="zone-stb"/>`;
    g += `<rect x="${xt}" y="${yb - 18}" width="${W - Rr - xt}" height="36" class="zone-run"/>`;
    g += `<text x="${(L + xt) / 2}" y="${yb - 23}" class="ax zl" text-anchor="middle">${T.standby}</text>`;
    g += `<text x="${(xt + W - Rr) / 2}" y="${yb - 23}" class="ax zl" text-anchor="middle">${T.run}</text>`;
    g += `<line x1="${L}" x2="${W - Rr}" y1="${yb + 18}" y2="${yb + 18}" class="g-axis"/>`;
    for (let v = 0; v <= h2max + 1e-9; v += 5) g += `<line x1="${x(v)}" x2="${x(v)}" y1="${yb + 18}" y2="${yb + 23}" class="g-axis"/><text x="${x(v)}" y="${yb + 35}" class="ax" text-anchor="middle">${v}</text>`;
    if (cond === 'K3') g += `<rect x="${x(a.q10)}" y="${yb - 9}" width="${Math.max(2, x(a.q90) - x(a.q10))}" height="18" rx="4" class="band"/>`;
    g += `<line x1="${xt}" x2="${xt}" y1="${yb - 18}" y2="${yb + 18}" class="thr"/>`;
    g += `<path d="M${x(a.pred_h2)},${yb - 11} l9,11 l-9,11 l-9,-11 z" class="pred"/>`;
    g += `<text x="${W / 2}" y="${H - 4}" class="ax" text-anchor="middle">${T.gaugeAxis}</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" class="chart gauge">${g}</svg>`;
  },

  shapHTML(st, T, lang) {
    const items = st.ai.shap, m = Math.max(...items.map(s => Math.abs(s.shap)), 0.5);
    const rows = items.map(s => {
      const up = s.shap >= 0, w = (Math.abs(s.shap) / m * 100).toFixed(1);
      const lab = lang === 'id' ? s.label_id : s.label_en;
      const unit = s.feature === 'h2_now' ? T.unitH2 : R.units[s.feature];
      const val = s.value === null || unit === undefined ? '' : ` <span class="sh-val">(${R.fmt(s.value, Math.abs(s.value) >= 50 ? 0 : 1)}${unit ? ' ' + unit : ''})</span>`;
      const num = `${up ? '+' : '−'}${R.fmt(Math.abs(s.shap), 1)}`;
      return `<div class="sh-row"><div class="sh-lab">${R.esc(lab)}${val}</div>
        <div class="sh-half l">${up ? '' : `<span class="sh-num">${num}</span><span class="sh-bar dn" style="width:${w}%"></span>`}</div>
        <div class="sh-half r">${up ? `<span class="sh-bar up" style="width:${w}%"></span><span class="sh-num">${num}</span>` : ''}</div></div>`;
    }).join('');
    return `<div class="shap">${rows}<div class="sh-row sh-foot"><div class="sh-lab"></div><div class="sh-half l">◀ ${T.shapDown}</div><div class="sh-half r">${T.shapUp} ▶</div></div></div>`;
  },

  aiHTML(st, cond, T, lang, meta) {
    const a = st.ai, h2max = Math.ceil((meta.electrolyzer.h2_rated_kgph || 25) / 5) * 5;
    const rec = a.rec === 'RUN' ? `<span class="pill run">${T.run}</span>` : `<span class="pill stb">${T.standby}</span>`;
    let html = `<div class="card ai"><div class="card-title">${T.aiTitle}</div>
      <p class="ai-line">${T.aiForecast(R.fmt(a.pred_h2, 1), st.next_label)} → ${T.aiSuggests} ${rec}</p>
      ${R.gaugeSVG(st, cond, T, h2max)}`;
    if (cond === 'K3') html += `<p class="ai-note">${T.bandText(R.fmt(a.q10, 1), R.fmt(a.q90, 1))}</p>`;
    if (cond === 'K2') html += `<div class="card-title sub">${T.shapTitle}</div>${R.shapHTML(st, T, lang)}<p class="ai-note">${T.shapNote}</p>`;
    return html + '</div>';
  },
};
