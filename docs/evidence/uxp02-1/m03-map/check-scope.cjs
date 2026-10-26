const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.resolve(__dirname, '../../../..');
const ts = require(path.join(root, 'apps/mobile/node_modules/typescript'));
const baseline = '6f03d25031c5ce7ce8384f3db9b274cacbe20e07';
const appPath = 'apps/mobile/App.tsx';
const parse = text => ts.createSourceFile('App.tsx', text.replace(/\r\n/g, '\n'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const before = parse(execFileSync('git', ['show', `${baseline}:${appPath}`], { cwd: root, encoding: 'utf8' }));
const after = parse(fs.readFileSync(path.join(root, appPath), 'utf8'));
const printer = ts.createPrinter({ removeComments: true });
const print = (node, source) => printer.printNode(ts.EmitHint.Unspecified, node, source);
const functions = source => new Map(source.statements.filter(ts.isFunctionDeclaration).map(node => [node.name.text, node]));
const oldFunctions = functions(before), newFunctions = functions(after);
let unchangedFunctions = 0;
for (const [name, node] of oldFunctions) {
  if (name === 'DetailsScreen') continue;
  assert.equal(print(newFunctions.get(name), after), print(node, before), `${name} changed outside M03`);
  unchangedFunctions++;
}
const styles = source => {
  const node = source.statements.filter(ts.isVariableStatement).flatMap(statement => [...statement.declarationList.declarations]).find(node => node.name.getText(source) === 'styles');
  return new Map(node.initializer.arguments[0].properties.map(property => [property.name.getText(source), property]));
};
const oldStyles = styles(before), newStyles = styles(after);
let unchangedStyles = 0;
for (const [name, node] of oldStyles) {
  if (['detailsContent', 'compactDetailsContent', 'locationCoordinateLabel'].includes(name)) continue;
  assert.equal(print(newStyles.get(name), after), print(node, before), `${name} changed outside M03`);
  unchangedStyles++;
}
console.log(JSON.stringify({ baseline, unchangedFunctions, unchangedStyles,
  onlyExistingFunctionChanged: 'DetailsScreen', appAndOtherScreensUnchanged: true }, null, 2));
