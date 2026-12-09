// ===== Experiment settings (edit here) =====
const CONFIG = {
  STIMULI_DIR: 'stimuli/',          // files exported by XAI_H2_Stimulus_Builder (stimuli_h2_v1_web.zip)
  STIMULI: 'stimuli.json',
  PRACTICE: 'practice.json',
  LATIN_SQUARE: 'latin_square.json',
  META: 'meta.json',
  LANGUAGES: ['id', 'en'],          // add a language by adding a block to js/texts.js
  SITE_ID: 'UNJ',                   // set 'MNF' when deploying at Menofia (or use ?site=MNF in the link)
  MIN_RT_MS: 2000,                  // final decisions faster than this are flagged as too fast
  ATTENTION_CHECK_BLOCK: 2,         // block (1-3) that contains the attention check
  // Points per final decision. FEEDBACK: 'block' = score shown after each part (default),
  // 'trial' = outcome shown after every scenario, 'none' = score shown only at the end.
  POINTS: {correct: 10, wrong_run: -10, wrong_standby: -10},
  FEEDBACK: 'block',
  // Google Apps Script web app URL (see apps_script/PANDUAN.md). Empty = local mode (CSV download).
  SAVE_URL: 'https://script.google.com/macros/s/AKfycbwDxOxDC3kcebVgh1bHype87istsY5379z8aLJ88X0VpCGWvuypNh-ZtgbtPIqo-wS9/exec',
  PREVIEW: false,                   // true (or ?preview=1) = 4 scenarios per part, nothing saved, summary at end
};
