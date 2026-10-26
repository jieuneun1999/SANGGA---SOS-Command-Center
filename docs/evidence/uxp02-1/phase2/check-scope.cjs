const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../../..');
const ts = require(path.join(root, 'apps/mobile/node_modules/typescript'));
const baseline = '3c5c1865a8e4d0e1975ced9af1deb9af6ce865fd';
const appPath = 'apps/mobile/App.tsx';
const readBase = file => execFileSync('git', ['show', `${baseline}:${file}`], { cwd: root, encoding: 'utf8' });
const parse = text => ts.createSourceFile('App.tsx', text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const printer = ts.createPrinter({ removeComments: true });
const print = (node, source) => printer.printNode(ts.EmitHint.Unspecified, node, source).replace(/\r\n/g, '\n');
const before = parse(readBase(appPath));
const after = parse(fs.readFileSync(path.join(root, appPath), 'utf8'));
const functions = source => new Map(source.statements.filter(ts.isFunctionDeclaration).map(node => [node.name.text, node]));
const oldFunctions = functions(before), newFunctions = functions(after);
const flowFunctions = new Set(['App', 'AppHeader', 'BottomNav', 'HomeScreen', 'CategoryScreen', 'DetailsScreen', 'ReviewScreen', 'ReviewRow']);
let unchangedFunctions = 0;
for (const [name, node] of oldFunctions) {
  if (flowFunctions.has(name)) continue;
  assert(newFunctions.has(name), `${name} removed`);
  assert.equal(print(newFunctions.get(name), after), print(node, before), `${name} changed outside scope`);
  unchangedFunctions++;
}
const appLogic = (node, source) => node.body.statements.filter(statement => !ts.isReturnStatement(statement)).map(statement => print(statement, source)).join('\n');
assert.equal(appLogic(newFunctions.get('App'), after), appLogic(oldFunctions.get('App'), before), 'App state/effects/navigation/transport changed');
const normalize = text => print(parse(text), parse(text));
const oldHome = oldFunctions.get('HomeScreen').getText(before).replace(/\s*<View pointerEvents="none" accessible=\{false\} style=\{styles.homeAtmosphere\} \/>/, '');
assert.equal(normalize(newFunctions.get('HomeScreen').getText(after)), normalize(oldHome), 'Approved Home changed beyond backdrop extraction');
for (const [name, insertion] of [['AppHeader', 'styles.sharedHeaderCanvas, '], ['BottomNav', 'styles.sharedNavCanvas, ']]) {
  assert.equal(normalize(newFunctions.get(name).getText(after).replace(insertion, '')), normalize(oldFunctions.get(name).getText(before)), `${name} changed beyond shared canvas`);
}
const styles = source => {
  const node = source.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]).find(node => node.name.getText(source) === 'styles');
  return new Map(node.initializer.arguments[0].properties.map(property => [property.name.getText(source), property]));
};
const oldStyles = styles(before), newStyles = styles(after);
const flowStyles = new Set(['categoryIntro','detailIntro','categoryScreenTitle','categoryScreenSupport','detailScreenTitle','detailScreenSupport','detailsContent','categoryGrid','categoryCard','categoryCardTop','categoryCardSelected','categoryLabel','categoryReassurance','categoryReassuranceText','categoryDescription','categoryDescriptionSelected','categoryTaxonomyNote','mediaPlaceholder','mediaPlaceholderText','mediaPlaceholderTitle','mediaPlaceholderDetail','selectedCategoryRow','selectedCategoryLabel','selectedCategoryValue','locationCard','locationCoordinateLabel','locationFootnote','updateLocationButton','updateLocationLabel','fieldLabel','fieldHelp','counterRow','detailsCounterButton','counterValue','locationCoordinates','characterCount','messageField','messageInput','reviewList','reviewRow','reviewRowText','reviewRowLabel','reviewRowValue','reviewTitle','reviewSupport','homeAtmosphere','homeScreen']);
let unchangedStyles = 0;
for (const [name, node] of oldStyles) {
  if (flowStyles.has(name)) continue;
  assert(newStyles.has(name), `${name} removed`);
  assert.equal(print(newStyles.get(name), after), print(node, before), `${name} changed outside flow`);
  unchangedStyles++;
}
assert.equal(newStyles.get('homeScreen').initializer.properties.length, 1, 'Home must inherit shared backdrop');
assert.equal(newStyles.get('homeScreen').initializer.properties[0].getText(after), 'flex: 1', 'Home flex changed');
for (const file of ['src/theme/sos-home-theme.ts','src/theme/resqcity-theme.ts','src/category-options.ts','src/screen-transitions.ts','src/screen-copy.ts','src/sos/location.ts','src/sos/queue.ts','src/sos/store.ts','src/sos/store.web.ts','src/sos/transport.ts','src/sos/validation.ts']) {
  const filePath = `apps/mobile/${file}`;
  assert.equal(fs.readFileSync(path.join(root, filePath), 'utf8').replace(/\r\n/g, '\n'), readBase(filePath).replace(/\r\n/g, '\n'), `${file} changed`);
}
const theme = fs.readFileSync(path.join(root, 'apps/mobile/src/theme/sos-home-theme.ts'), 'utf8');
const homeColors = Object.fromEntries([...theme.matchAll(/(\w+): '(#[\dA-F]{6})'/g)].map(match => [match[1], match[2]]));
const styleColor = (name, property) => {
  const value = newStyles.get(name).initializer.properties.find(node => node.name.getText(after) === property).initializer;
  if (ts.isStringLiteral(value)) return value.text;
  assert(ts.isPropertyAccessExpression(value) && value.expression.getText(after) === 'HOME', `${name}.${property} has an unmeasured color`);
  return homeColors[value.name.text];
};
const colors = { text:styleColor('reportActionLabel','color'), muted:styleColor('characterCount','color'),
  ordinary:styleColor('reportAction','backgroundColor'), emergency:styleColor('reportActionEmergency','backgroundColor'),
  surface:styleColor('messageField','backgroundColor') };
const luminance = hex => {
  const channels = [1,3,5].map(offset => parseInt(hex.slice(offset, offset+2),16)/255).map(n => n <= .04045 ? n/12.92 : ((n+.055)/1.055)**2.4);
  return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;
};
const contrast = (a,b) => { const [high,low]=[luminance(a),luminance(b)].sort((a,b)=>b-a); return (high+.05)/(low+.05); };
const contrasts = Object.fromEntries([['text','ordinary'],['text','emergency'],['muted','surface']].map(([a,b]) => {
  const ratio = contrast(colors[a], colors[b]); assert(ratio >= 4.5, `${a}/${b} contrast ${ratio}`); return [`${a}/${b}`, Number(ratio.toFixed(3))];
}));
console.log(JSON.stringify({baseline, unchangedFunctions, unchangedStyles, appLogicUnchanged:true, homePreservedExceptBackdropExtraction:true, headerNavBackgroundOnly:true, mappingsAndTransportUnchanged:true, contrasts}, null, 2));
