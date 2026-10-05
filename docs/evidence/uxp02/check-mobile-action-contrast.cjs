const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createRequire } = require('node:module');

const mobileRequire = createRequire(path.resolve(__dirname, '../../../apps/mobile/package.json'));
const ts = mobileRequire('typescript');
const appPath = path.resolve(__dirname, '../../../apps/mobile/App.tsx');
const themePath = path.resolve(__dirname, '../../../apps/mobile/src/theme/resqcity-theme.ts');

function parseTypescript(filePath) {
  const source = fs.readFileSync(filePath, 'utf8');
  const scriptKind = filePath.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const sourceFile = ts.createSourceFile(filePath, source, ts.ScriptTarget.Latest, true, scriptKind);
  if (sourceFile.parseDiagnostics.length > 0) {
    const message = ts.flattenDiagnosticMessageText(sourceFile.parseDiagnostics[0].messageText, '\n');
    throw new Error(`Could not parse ${path.basename(filePath)}: ${message}`);
  }
  return sourceFile;
}

function findVariable(sourceFile, name) {
  for (const statement of sourceFile.statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && declaration.name.text === name) return declaration;
    }
  }
  throw new Error(`Could not find top-level variable ${name} in ${path.basename(sourceFile.fileName)}`);
}

function initializerText(sourceFile, name) {
  const initializer = findVariable(sourceFile, name).initializer;
  if (!initializer) throw new Error(`Variable ${name} has no initializer`);
  return initializer.getText(sourceFile);
}

function propertyNameText(name) {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name)) return name.text;
  return null;
}

function requiredProperty(objectLiteral, name, owner) {
  const property = objectLiteral.properties.find(
    (candidate) => ts.isPropertyAssignment(candidate) && propertyNameText(candidate.name) === name,
  );
  if (!property) throw new Error(`Could not find ${owner}.${name}`);
  return property.initializer;
}

function primaryStyleObjects(appSource) {
  const stylesInitializer = findVariable(appSource, 'styles').initializer;
  if (!stylesInitializer || !ts.isCallExpression(stylesInitializer)) {
    throw new Error('styles is not initialized with StyleSheet.create');
  }
  const callee = stylesInitializer.expression;
  if (
    !ts.isPropertyAccessExpression(callee) ||
    callee.name.text !== 'create' ||
    callee.expression.getText(appSource) !== 'StyleSheet'
  ) {
    throw new Error('styles is not initialized with StyleSheet.create');
  }
  const stylesObject = stylesInitializer.arguments[0];
  if (!stylesObject || !ts.isObjectLiteralExpression(stylesObject)) {
    throw new Error('StyleSheet.create has no style object literal');
  }
  return {
    normal: requiredProperty(stylesObject, 'primaryButton', 'styles'),
    pressed: requiredProperty(stylesObject, 'primaryButtonPressed', 'styles'),
    label: requiredProperty(stylesObject, 'primaryButtonLabel', 'styles'),
  };
}

function hexRgb(value, description) {
  if (typeof value !== 'string' || !/^#[\da-f]{6}$/i.test(value)) {
    throw new Error(`${description} must resolve to a six-digit RGB hex color; received ${String(value)}`);
  }
  return [1, 3, 5].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
}

function linearize(channel) {
  const srgb = channel / 255;
  return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

function relativeLuminance(rgb) {
  const [red, green, blue] = rgb.map(linearize);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

function contrastRatio(foreground, background, state) {
  const textLuminance = relativeLuminance(hexRgb(foreground, `${state} foreground`));
  const surfaceLuminance = relativeLuminance(hexRgb(background, `${state} background`));
  const lighter = Math.max(textLuminance, surfaceLuminance);
  const darker = Math.min(textLuminance, surfaceLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

const appSource = parseTypescript(appPath);
const themeSource = parseTypescript(themePath);
const styles = primaryStyleObjects(appSource);
const normalBackground = requiredProperty(styles.normal, 'backgroundColor', 'styles.primaryButton');
const pressedBackground = requiredProperty(styles.pressed, 'backgroundColor', 'styles.primaryButtonPressed');
const foreground = requiredProperty(styles.label, 'color', 'styles.primaryButtonLabel');

const isolatedSource = [
  `const ACCENT_SYSTEM = ${initializerText(themeSource, 'ACCENT_SYSTEM')};`,
  `const ACCENT_BRIGHT = ${initializerText(themeSource, 'ACCENT_BRIGHT')};`,
  `const RC_COLORS = ${initializerText(themeSource, 'RC_COLORS')};`,
  `const COLORS = ${initializerText(appSource, 'COLORS')};`,
  `const foreground = ${foreground.getText(appSource)};`,
  `const normalBackground = ${normalBackground.getText(appSource)};`,
  `const pressedBackground = ${pressedBackground.getText(appSource)};`,
  '({ foreground, normalBackground, pressedBackground });',
].join('\n');

const transpiled = ts.transpileModule(isolatedSource, {
  compilerOptions: {
    target: ts.ScriptTarget.ES2022,
  },
  reportDiagnostics: true,
});
const transpileErrors = (transpiled.diagnostics ?? []).filter(
  (diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error,
);
if (transpileErrors.length > 0) {
  const message = ts.flattenDiagnosticMessageText(transpileErrors[0].messageText, '\n');
  throw new Error(`Could not transpile selected style expressions: ${message}`);
}

const isolatedContext = vm.createContext(Object.create(null), {
  codeGeneration: { strings: false, wasm: false },
});
const colors = vm.runInContext(transpiled.outputText, isolatedContext, { timeout: 1000 });
const states = [
  { name: 'normal emergency primary', background: colors.normalBackground },
  { name: 'pressed emergency primary', background: colors.pressedBackground },
];
let failed = false;

for (const state of states) {
  const ratio = contrastRatio(colors.foreground, state.background, state.name);
  const passes = ratio >= 4.5;
  console.log(`${state.name}: ${ratio.toFixed(3)}:1 (${passes ? 'PASS' : 'FAIL'}; minimum 4.5:1)`);
  if (!passes) failed = true;
}

if (failed) {
  console.error('Emergency primary button text contrast is below 4.5:1 in at least one state.');
  process.exitCode = 1;
}
