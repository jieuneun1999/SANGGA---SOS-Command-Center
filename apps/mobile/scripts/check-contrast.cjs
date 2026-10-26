/* global __dirname */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const mobile = path.resolve(__dirname, '..');
function evaluate(source, context = {}) {
  const exports = {};
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(compiled, { exports, ...context }, { timeout: 1000 });
  return exports;
}
const theme = evaluate(fs.readFileSync(path.join(mobile, 'src/theme/resqcity-theme.ts'), 'utf8'));
const primitiveSource = ts.createSourceFile('MobilePrimitives.tsx', fs.readFileSync(path.join(mobile, 'src/MobilePrimitives.tsx'), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const declaration = primitiveSource.statements.flatMap((statement) => ts.isVariableStatement(statement) ? [...statement.declarationList.declarations] : []).find((item) => item.name.getText(primitiveSource) === 'styles');
assert(declaration?.initializer, 'Shared primitive styles must be present');
const { styles } = evaluate(`export const styles = ${declaration.initializer.getText(primitiveSource)};`, { ...theme, StyleSheet: { create: (styles) => styles } });

function rgb(hex) {
  assert.match(hex, /^#[a-f0-9]{6}$/i);
  return [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
}
function luminance(channels) {
  return channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }).reduce((sum, channel, i) => sum + channel * [0.2126, 0.7152, 0.0722][i], 0);
}
function ratio(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (values[0] + 0.05) / (values[1] + 0.05);
}
function composite(color, canvas, opacity) {
  return color.map((channel, i) => channel * opacity + canvas[i] * (1 - opacity));
}
const results = [];
// Both dark environmental endpoints are checked for pressed group opacity.
for (const [tone, background] of Object.entries({ ordinary: styles.button.backgroundColor, emergency: styles.emergency.backgroundColor, quiet: styles.quiet.backgroundColor })) {
  for (const [state, opacity] of [['normal', 1], ['pressed', styles.pressed.opacity]]) {
    for (const canvas of [theme.RC_MATERIAL.canvas, '#041D30']) {
      results.push({ name: `${tone} ${state} on ${canvas}`, ratio: ratio(composite(rgb(styles.buttonLabel.color), rgb(canvas), opacity), composite(rgb(background), rgb(canvas), opacity)) });
    }
  }
}
for (const [role, foreground] of Object.entries({ secondary: theme.RC_MATERIAL.secondary, metadata: theme.RC_MATERIAL.muted, blue: theme.RC_MATERIAL.blue, error: theme.RC_MATERIAL.critical, warning: theme.RC_MATERIAL.warning, success: theme.RC_MATERIAL.success })) {
  results.push({ name: `${role} on raised surface`, ratio: ratio(rgb(foreground), rgb(theme.RC_MATERIAL.raised)) });
}
for (const canvas of [theme.RC_MATERIAL.canvas, '#041D30']) {
  for (const [state, opacity] of [['normal', 1], ['pressed', styles.pressed.opacity]]) {
    results.push({ name: `link ${state} on ${canvas}`, ratio: ratio(composite(rgb(styles.linkLabel.color), rgb(canvas), opacity), rgb(canvas)) });
  }
}
assert(styles.button.minHeight >= theme.RC_TOUCH.min, 'Shared action touch target must remain at least 48 dp');
assert(styles.link.minHeight >= theme.RC_TOUCH.min, 'Text actions must retain 48 dp touch targets');
for (const result of results) {
  console.log(`${result.name}: ${result.ratio.toFixed(3)}:1 (${result.ratio >= 4.5 ? 'PASS' : 'FAIL'}; minimum 4.5:1)`);
}
assert(results.every((result) => result.ratio >= 4.5), 'Enabled text contrast must meet 4.5:1');
