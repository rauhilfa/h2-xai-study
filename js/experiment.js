/* XAI solar hydrogen user study – jsPsych 8 experiment
   Reads stimuli/stimuli.json, practice.json, latin_square.json and meta.json exported by the Colab notebook. */
const params = new URLSearchParams(location.search);
const rid = () => Math.random().toString(36).slice(2, 8).toUpperCase() + Date.now().toString(36).slice(-4).toUpperCase();
const hashStr = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const PREVIEW = CONFIG.PREVIEW === true || params.get('preview') === '1';
const DEC = ['RUN', 'STANDBY'];

async function fetchJSON(url) {
  const r = await fetch(url, {cache: 'no-store'});
  if (!r.ok) throw new Error(`Cannot load ${url} (${r.status})`);
  return r.json();
}
function maybeLoadJatos() {
  return new Promise(res => {
    if (!location.pathname.includes('/publix/')) return res(false);
    const s = document.createElement('script'); s.src = 'jatos.js';
    s.onload = () => jatos.onLoad(() => res(true)); s.onerror = () => res(false);
    document.head.appendChild(s);
  });
}
// 9 groups = 3 Latin-square lists (set -> condition) x 3 block orders
function buildGroups(ls) {
  const sets = Object.keys(ls.sets).sort(), groups = [];
  Object.keys(ls.lists).sort().forEach(L => [0, 1, 2].forEach(o => {
    const order = sets.map((_, i) => sets[(i + o) % sets.length]);
    groups.push({group: `${L}O${o + 1}`, blocks: order.map(s => ({set: s, condition: ls.lists[L][s]}))});
  }));
  return groups;
}
const pointsFor = (decision, truth) => decision === truth ? CONFIG.POINTS.correct : (decision === 'RUN' ? CONFIG.POINTS.wrong_run : CONFIG.POINTS.wrong_standby);

async function startExperiment(lang) {
  document.getElementById('lang-select').remove();
  const T = TEXTS[lang];
  const usingJatos = await maybeLoadJatos();
  const pid = params.get('pid') || (usingJatos && jatos.workerId ? 'J' + jatos.workerId : rid());
  const D = CONFIG.STIMULI_DIR;
  const [stimuli, practiceItems, ls, meta] = await Promise.all([
    fetchJSON(D + CONFIG.STIMULI), fetchJSON(D + CONFIG.PRACTICE).catch(() => []), fetchJSON(D + CONFIG.LATIN_SQUARE), fetchJSON(D + CONFIG.META)]);
  const groups = buildGroups(ls);
  const g = groups.find(x => x.group === params.get('group')) || groups[hashStr(pid) % groups.length];
  const thr = Number(stimuli[0].threshold_h2).toFixed(1);

  const jsPsych = initJsPsych({show_progress_bar: true, auto_update_progress_bar: true, message_progress_bar: ''});
  jsPsych.data.addProperties({participant_id: pid, site: params.get('site') || CONFIG.SITE_ID, lang, group: g.group,
                              stimuli_version: meta.version, user_agent: navigator.userAgent, start_time: new Date().toISOString()});

  const label = (d) => d === 'RUN' ? T.run : T.standby;
  const decBtn = (c, i) => `<button class="jspsych-btn choice-btn ${i === 0 ? 'b-run' : 'b-stb'}">${c}</button>`;
  const info = (html, choice = T.next) => ({type: jsPsychHtmlButtonResponse, stimulus: html, choices: [choice], data: {phase: 'info'}});
  const likert7 = T.likert7;
  let score = 0;
  const timeline = [];

  if (PREVIEW) timeline.push(info(lang === 'id'
    ? '<h2>Mode pratinjau</h2><p>Versi singkat: 4 situasi per bagian. Jawaban <b>tidak disimpan</b>. Ringkasan hasil ditampilkan di akhir.</p>'
    : '<h2>Preview mode</h2><p>Short version: 4 situations per part. Answers are <b>not saved</b>. A summary is shown at the end.</p>', T.start));

  // consent
  timeline.push({type: jsPsychHtmlButtonResponse, stimulus: `<h2>${T.consentTitle}</h2><div style="text-align:left">${T.consentBody}</div>`,
    choices: [T.agree, T.disagree], data: {phase: 'consent'},
    on_finish: (d) => { d.consent = d.response === 0; if (!d.consent) jsPsych.abortExperiment(T.noConsent); }});

  // background, expertise and covariates
  timeline.push({type: jsPsychSurveyMultiChoice, preamble: `<h3>${T.demoTitle}</h3>`, data: {phase: 'demographics'},
    questions: [{prompt: T.age, options: T.ageOpts, name: 'age', required: true},
                {prompt: T.gender, options: T.genderOpts, name: 'gender', required: true},
                {prompt: T.role, options: T.roleOpts, name: 'role', required: true},
                {prompt: T.energyBg, options: T.energyBgOpts, name: 'energy_background', required: true},
                {prompt: T.aiUse, options: T.aiUseOpts, name: 'ai_use', required: true}]});
  timeline.push({type: jsPsychSurveyText, data: {phase: 'demographics_text'}, questions: [{prompt: T.field, name: 'field', required: true}]});
  timeline.push({type: jsPsychSurveyMultiChoice, preamble: `<h3>${T.quizTitle}</h3><p>${T.quizIntro}</p>`, data: {phase: 'energy_quiz'},
    questions: T.quiz.map((q, i) => ({prompt: q.q, options: q.o, name: `quiz_${i + 1}`, required: true})),
    on_finish: (d) => { d.quiz_score = T.quiz.reduce((s, q, i) => s + (d.response[`quiz_${i + 1}`] === q.o[q.a] ? 1 : 0), 0); }});
  timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.aiLitTitle}</h3>`, data: {phase: 'ai_literacy'},
    questions: T.aiLit.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `ailit_${i + 1}`}))});
  timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.propTitle}</h3>`, data: {phase: 'trust_propensity'},
    questions: T.prop.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `prop_${i + 1}`}))});

  // task instructions, with an example card
  const example = practiceItems[0] || stimuli[0];
  timeline.push(info(`<h2>${T.roleTitle}</h2>${T.roleBody(thr)}`));
  timeline.push(info(`${T.cardIntro}${R.situationHTML(example, T, lang, meta)}`));
  timeline.push(info(T.taskIntro(CONFIG.POINTS), T.start));

  // one scenario = initial decision -> AI advice + final decision -> confidence (-> outcome)
  const scenario = (st, phase, blockIdx, cond, trialIdx, nTrials) => {
    const base = {phase, block: blockIdx, condition: cond, set: st.set, stim_id: st.id, site_stim: st.site,
                  ai_rec: st.ai.rec, ai_pred: st.ai.pred_h2, ai_q10: st.ai.q10, ai_q90: st.ai.q90, ai_correct: st.ai_correct,
                  truth: st.truth.decision, truth_h2: st.truth.h2_next, threshold: st.threshold_h2, trial_in_block: trialIdx};
    const head = `<p class="progress-note">${trialIdx}/${nTrials}</p>`;
    let initial = null;
    const steps = [
      {type: jsPsychHtmlButtonResponse, stimulus: () => `${head}${R.situationHTML(st, T, lang, meta)}<p class="q">${T.initialQ(st.next_label)}</p>`,
       choices: [T.run, T.standby], button_html: decBtn, data: {...base, step: 'initial'},
       on_finish: (d) => { d.decision = DEC[d.response]; d.correct = d.decision === st.truth.decision; initial = d.decision; }},
      {type: jsPsychHtmlButtonResponse,
       stimulus: () => `${head}<div class="two-col">${R.situationHTML(st, T, lang, meta)}${R.aiHTML(st, cond, T, lang, meta)}</div>
                        <p class="progress-note">${T.yourFirst(label(initial))}</p><p class="q">${T.finalQ(st.next_label)}</p>`,
       choices: [T.run, T.standby], button_html: decBtn, data: {...base, step: 'final'},
       on_finish: (d) => { d.decision = DEC[d.response]; d.correct = d.decision === st.truth.decision;
                           d.points = pointsFor(d.decision, st.truth.decision); if (phase === 'main') score += d.points; }},
      {type: jsPsychHtmlButtonResponse, stimulus: `${head}<p class="q">${T.confQ}</p>`,
       prompt: `<p class="progress-note">1 = ${T.confLabels[0]} &nbsp; 7 = ${T.confLabels[1]}</p>`,
       choices: ['1', '2', '3', '4', '5', '6', '7'], data: {...base, step: 'confidence'},
       on_finish: (d) => { d.confidence = d.response + 1; }}];
    if (CONFIG.FEEDBACK === 'trial' || phase === 'practice') steps.push({type: jsPsychHtmlButtonResponse, choices: [T.next], data: {...base, step: 'outcome'},
      stimulus: () => { const f = jsPsych.data.get().filter({stim_id: st.id, step: 'final', phase}).last(1).values()[0];
        return T.outcome(f.correct, f.points, label(st.truth.decision), Number(st.truth.h2_next).toFixed(1)); }});
    return steps;
  };

  // practice (always AI condition K1, with outcome feedback; not scored)
  if (practiceItems.length) {
    timeline.push(info(T.practiceIntro));
    practiceItems.forEach((st, i) => timeline.push(...scenario(st, 'practice', 0, 'K1', i + 1, practiceItems.length)));
    timeline.push(info(T.practiceDone));
  }

  // main blocks
  const blockStart = {};
  g.blocks.forEach((b, bi) => {
    const blockIdx = bi + 1;
    let rows = jsPsych.randomization.shuffle(stimuli.filter(s => ls.sets[b.set].includes(s.id)));
    if (PREVIEW) rows = rows.slice(0, 4);
    timeline.push({type: jsPsychHtmlButtonResponse, stimulus: `<h2>${T.blockIntro(blockIdx)}</h2><div class="cond-box">${T.condIntro[b.condition]}</div>`,
      choices: [T.start], data: {phase: 'info'}, on_finish: () => { blockStart[blockIdx] = score; }});
    rows.forEach((st, i) => {
      timeline.push(...scenario(st, 'main', blockIdx, b.condition, i + 1, rows.length));
      if (blockIdx === CONFIG.ATTENTION_CHECK_BLOCK && i === Math.floor(rows.length / 2) - 1)
        timeline.push({type: jsPsychHtmlButtonResponse, stimulus: `<p class="q">${T.attention}</p>`, choices: [T.run, T.standby],
          button_html: decBtn, data: {phase: 'attention_check', block: blockIdx}, on_finish: (d) => { d.attention_pass = d.response === 1; }});
    });
    if (CONFIG.FEEDBACK !== 'none') timeline.push({type: jsPsychHtmlButtonResponse, choices: [T.next], data: {phase: 'block_score', block: blockIdx},
      stimulus: () => T.blockScore(blockIdx, score - blockStart[blockIdx], score)});
    // after-block measures
    const qs = [{prompt: T.manipQ, options: T.manipOpts, name: 'manip_condition', required: true}];
    if (T.compQ[b.condition]) qs.push({prompt: T.compQ[b.condition], options: T.compOpts[b.condition], name: 'comprehension', required: true});
    timeline.push({type: jsPsychSurveyMultiChoice, questions: qs, data: {phase: 'manipulation_check', block: blockIdx, condition: b.condition},
      on_finish: (d) => { d.manip_correct = d.response.manip_condition === T.manipOpts[['K1', 'K2', 'K3'].indexOf(b.condition)];
                          if (T.compQ[b.condition]) d.comprehension_correct = d.response.comprehension === T.compOpts[b.condition][0]; }});
    timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.trustTitle}</h3>`, data: {phase: 'trust', block: blockIdx, condition: b.condition},
      questions: T.trust.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `trust_${i + 1}`}))});
    if (b.condition !== 'K1') timeline.push({type: jsPsychSurveyLikert, preamble: `<h3>${T.esTitle}</h3>`,
      data: {phase: 'explanation_satisfaction', block: blockIdx, condition: b.condition},
      questions: T.es.map((q, i) => ({prompt: q, labels: likert7, required: true, name: `es_${i + 1}`}))});
    T.tlx.forEach(([name, q], i) => timeline.push({type: jsPsychHtmlSliderResponse,
      stimulus: `<h3>${T.tlxTitle}</h3><p class="q"><b>${name}</b><br>${q}</p>`, labels: T.tlxLabels,
      min: 0, max: 100, step: 5, slider_start: 50, require_movement: true, button_label: T.next,
      data: {phase: 'tlx', block: blockIdx, condition: b.condition, tlx_item: i + 1}}));
  });

  // end questions
  timeline.push({type: jsPsychSurveyMultiChoice, data: {phase: 'preference'},
    questions: [{prompt: T.prefQ, options: T.prefOpts, name: 'preferred', required: true}]});
  timeline.push({type: jsPsychSurveyText, data: {phase: 'open_questions'},
    questions: [{prompt: T.open1, name: 'not_follow_reason', rows: 4, required: false},
                {prompt: T.open2, name: 'comments', rows: 3, required: false}]});

  // build tables and save
  timeline.push({type: jsPsychCallFunction, async: true, data: {phase: 'save'},
    func: (done) => {
      const out = buildTables(jsPsych, {pid, group: g.group, lang, score});
      const payload = {raw: jsPsych.data.get().values(), ...out};
      const finish = (mode) => done({save_mode: mode});
      if (PREVIEW) { window.__previewBlocks = out.blocks; finish('preview'); return; }
      if (usingJatos) {
        jatos.submitResultData(JSON.stringify(payload)).then(() => finish('jatos')).catch(() => { downloadAll(jsPsych, out, pid); finish('jatos_failed_local'); });
      } else if (CONFIG.SAVE_URL) {
        window.__saveMode = 'sheets';
        postWithRetry({pid, ...payload}, 3).then(() => finish('sheets'))
          .catch((e) => { console.error(e); window.__saveMode = 'sheets_failed';
            try { localStorage.setItem('h2xai_unsent_' + pid, JSON.stringify(payload)); } catch (_) {}
            downloadAll(jsPsych, out, pid); finish('sheets_failed_local'); });
      } else { downloadAll(jsPsych, out, pid); finish('local'); }
    }});
  timeline.push({type: jsPsychHtmlButtonResponse, choices: [], response_ends_trial: false, data: {phase: 'debrief'},
    stimulus: () => T.debrief(score) + (PREVIEW ? previewSummary(lang) :
      `<p>${usingJatos || window.__saveMode === 'sheets' ? T.saved : (window.__saveMode === 'sheets_failed' ? T.saveFailed : T.savedLocal)}</p>`),
    on_load: () => { if (usingJatos) setTimeout(() => jatos.endStudy(), 4000); }});

  jsPsych.run(timeline);
}

function previewSummary(lang) {
  const b = window.__previewBlocks || [];
  const pct = (x) => x === null || x === undefined ? '–' : Math.round(x * 100) + '%';
  const names = lang === 'id' ? {K1: 'Prediksi saja', K2: 'Grafik faktor', K3: 'Rentang'} : {K1: 'Forecast only', K2: 'Factor chart', K3: 'Range'};
  const head = lang === 'id' ? ['Bagian', 'Kondisi', 'Keputusan benar', 'Ikut AI saat AI benar', 'Menolak AI saat AI salah', 'Poin']
                             : ['Part', 'Condition', 'Correct decisions', 'Followed AI when right', 'Rejected AI when wrong', 'Points'];
  const rows = b.map(r => `<tr><td>${r.block}</td><td>${names[r.condition]}</td><td>${pct(r.accuracy)}</td><td>${pct(r.rair)}</td><td>${pct(r.rsr)}</td><td>${r.points}</td></tr>`).join('');
  return `<p>${lang === 'id' ? 'Mode pratinjau: data tidak disimpan. Ringkasan Anda:' : 'Preview mode: data not saved. Your summary:'}</p>
    <table class="sum"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows}</tbody></table>
    <p class="progress-note">${lang === 'id' ? '"–" berarti tidak ada kasus seperti itu pada bagian tersebut.' : '"–" means no such case in that part.'}</p>`;
}

function buildTables(jsPsych, meta) {
  const d = jsPsych.data.get();
  const byKey = {};
  d.filter({phase: 'main'}).values().forEach(r => { (byKey[`${r.block}|${r.stim_id}`] = byKey[`${r.block}|${r.stim_id}`] || {})[r.step] = r; });
  const trials = [];
  Object.values(byKey).forEach(g => {
    const i = g.initial, f = g.final, c = g.confidence; if (!i || !f) return;
    const initOk = i.decision === i.truth, aiOk = i.ai_rec === i.truth;
    trials.push({participant_id: meta.pid, group: meta.group, lang: meta.lang, block: i.block, condition: i.condition, set: i.set,
      stim_id: i.stim_id, site_stim: i.site_stim, trial_in_block: i.trial_in_block, truth: i.truth, truth_h2: i.truth_h2, threshold: i.threshold,
      ai_rec: i.ai_rec, ai_pred: i.ai_pred, ai_q10: i.ai_q10, ai_q90: i.ai_q90, ai_correct: aiOk,
      initial_decision: i.decision, initial_correct: initOk, initial_rt: i.rt,
      final_decision: f.decision, final_correct: f.decision === f.truth, final_rt: f.rt, points: f.points, confidence: c ? c.confidence : null,
      followed_ai: f.decision === i.ai_rec, switched: f.decision !== i.decision,
      // appropriate reliance components (Schemmer et al., 2023)
      rair_case: !initOk && aiOk, rair_hit: !initOk && aiOk && f.decision === i.ai_rec,
      rsr_case: initOk && !aiOk, rsr_hit: initOk && !aiOk && f.decision === i.decision,
      too_fast: f.rt < CONFIG.MIN_RT_MS});
  });
  const mean = (a) => a.length ? a.reduce((s, x) => s + x, 0) / a.length : null;
  const blocks = [];
  [1, 2, 3].forEach(b => {
    const t = trials.filter(r => r.block === b); if (!t.length) return;
    const trust = d.filter({phase: 'trust', block: b}).values()[0];
    const es = d.filter({phase: 'explanation_satisfaction', block: b}).values()[0];
    const tlx = d.filter({phase: 'tlx', block: b}).values();
    const manip = d.filter({phase: 'manipulation_check', block: b}).values()[0];
    const likertMean = (x) => x ? mean(Object.values(x.response).map(v => v + 1)) : null;
    const items = (x) => x ? JSON.stringify(Object.fromEntries(Object.entries(x.response).map(([k, v]) => [k, v + 1]))) : '';
    const rc = t.filter(r => r.rair_case), sc = t.filter(r => r.rsr_case);
    blocks.push({participant_id: meta.pid, group: meta.group, lang: meta.lang, block: b, condition: t[0].condition, set: t[0].set,
      accuracy: mean(t.map(r => +r.final_correct)), initial_accuracy: mean(t.map(r => +r.initial_correct)),
      rair: rc.length ? mean(rc.map(r => +r.rair_hit)) : null, n_rair_cases: rc.length,
      rsr: sc.length ? mean(sc.map(r => +r.rsr_hit)) : null, n_rsr_cases: sc.length,
      agreement_with_ai: mean(t.map(r => +r.followed_ai)), points: t.reduce((s, r) => s + r.points, 0),
      mean_confidence: mean(t.map(r => r.confidence)), mean_final_rt: mean(t.map(r => r.final_rt)), n_too_fast: t.filter(r => r.too_fast).length,
      trust_mean_raw: likertMean(trust), trust_items: items(trust), es_mean: likertMean(es), es_items: items(es),
      tlx_raw: tlx.length ? mean(tlx.map(x => Number(x.response))) : null,
      manip_correct: manip ? manip.manip_correct : null,
      comprehension_correct: manip && 'comprehension_correct' in manip ? manip.comprehension_correct : null});
  });
  const one = (ph) => (d.filter({phase: ph}).values()[0] || {}).response || {};
  const plus1 = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v + 1]));
  const att = d.filter({phase: 'attention_check'}).values()[0];
  const quiz = d.filter({phase: 'energy_quiz'}).values()[0];
  const participant = {participant_id: meta.pid, group: meta.group, lang: meta.lang, ...one('demographics'), ...one('demographics_text'),
    energy_quiz_score: quiz ? quiz.quiz_score : null, ...one('energy_quiz'),
    ...plus1(one('ai_literacy')), ...plus1(one('trust_propensity')), ...one('preference'), ...one('open_questions'),
    attention_pass: att ? att.attention_pass : null, total_points: meta.score,
    total_time_min: Math.round(jsPsych.getTotalTime() / 600) / 100};
  return {trials, blocks, participant: [participant]};
}

async function postWithRetry(body, tries) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(CONFIG.SAVE_URL, {method: 'POST', body: JSON.stringify(body), headers: {'Content-Type': 'text/plain;charset=utf-8'}});
      const j = await r.json();
      if (j.ok) return j;
      throw new Error(j.error || 'save failed');
    } catch (e) { if (i === tries - 1) throw e; await new Promise(res => setTimeout(res, 1500 * (i + 1))); }
  }
}

function downloadAll(jsPsych, out, pid) {
  const save = (name, text) => { const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], {type: 'text/csv'})); a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
  save(`${pid}_trials.csv`, Papa.unparse(out.trials));
  save(`${pid}_blocks.csv`, Papa.unparse(out.blocks));
  save(`${pid}_participant.csv`, Papa.unparse(out.participant));
  save(`${pid}_raw.csv`, jsPsych.data.get().csv());
}

// language chooser
window.addEventListener('DOMContentLoaded', () => {
  const box = document.getElementById('lang-buttons');
  const pre = params.get('lang');
  if (pre && TEXTS[pre]) return startExperiment(pre).catch(showError);
  CONFIG.LANGUAGES.filter(l => TEXTS[l]).forEach(l => {
    const b = document.createElement('button'); b.className = 'jspsych-btn choice-btn'; b.textContent = TEXTS[l].langName;
    b.onclick = () => startExperiment(l).catch(showError); box.appendChild(b);
  });
});
function showError(e) { console.error(e); document.body.innerHTML = `<p style="color:#b00;padding:2em">Error: ${e.message}</p>`; }
