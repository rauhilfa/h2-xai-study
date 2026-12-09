# Solar Hydrogen AI Study (EQUITY IRN 2026/2027)

Online experiment (jsPsych 8) on appropriate reliance on AI forecasts for solar hydrogen production.
Participants act as electrolyzer operators and decide RUN or STANDBY for the next hour, before and after seeing an AI forecast.

Conditions (within-subject): K1 forecast only, K2 forecast + SHAP factor chart, K3 forecast + 80% uncertainty range.

## Files
- `stimuli/` – output of `notebooks/XAI_H2_Stimulus_Builder_v1.ipynb` (`stimuli.json`, `practice.json`, `latin_square.json`, `meta.json`). Replace the whole folder after every notebook run.
- `js/config.js` – settings (points, feedback mode, save URL, site code).
- `js/texts.js` – all participant-facing text (Indonesian, English). Add Arabic by copying the `en` block.
- `js/render.js` – draws scenario cards (radiation chart, forecast gauge, SHAP bars, range) as SVG.
- `apps_script/` – Google Apps Script receiver that writes data to Google Sheets (see `PANDUAN.md`).

## Links
- Normal: `index.html`
- Preview (4 scenarios per part, nothing saved): `index.html?preview=1`
- Fixed language / site / group: `index.html?lang=en&site=MNF&group=L2O1`

Groups: 3 Latin-square lists × 3 block orders = 9 groups, assigned from the participant ID.
