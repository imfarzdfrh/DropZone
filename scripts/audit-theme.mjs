/** Read-only CSS theme readiness inventory. All counts are static hints. */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const directory = join(root, 'app/assets/css');
const config = readFileSync(join(root, 'nuxt.config.ts'), 'utf8');
const cssList = config.match(/\bcss:\s*\[([\s\S]*?)\]/)?.[1] || '';
const globalFiles = new Set([...cssList.matchAll(/['"]~\/assets\/css\/([^'"]+\.css)['"]/g)]
  .map(match => match[1]));
const byToken = new Map();
const files = readdirSync(directory).filter(name => name.endsWith('.css')).sort().map(name => {
  const input = readFileSync(join(directory, name), 'utf8');
  const css = input.replace(/\/\*[\s\S]*?\*\//g, '');
  const literals = [...css.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/g)].length;
  const rootTokens = [];
  for (const block of css.matchAll(/:root\s*\{([^{}]*)\}/g)) {
    for (const token of block[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
      rootTokens.push(token[1]);
      if (!byToken.has(token[1])) byToken.set(token[1], new Set());
      byToken.get(token[1]).add(name);
    }
  }
  return {
    file: name,
    global: globalFiles.has(name),
    sourceBytes: Buffer.byteLength(input),
    literalColorCandidateCount: literals,
    rootTokenCount: rootTokens.length,
    darkOrLightSyntaxCandidateCount:
      [...css.matchAll(/prefers-color-scheme|data-theme|theme-light|theme-dark|color-scheme\s*:/gi)].length,
  };
});
const rootTokensInMultipleFiles = [...byToken.entries()]
  .filter(([, owners]) => owners.size > 1)
  .map(([token, owners]) => ({ token, files: [...owners].sort() }))
  .sort((a, b) => a.token.localeCompare(b.token));
const main = readFileSync(join(directory, 'main.css'), 'utf8');
const report = {
  disclaimer: 'SOURCE audit only; color candidates are not proven defects or network transfer sizes.',
  cssFileCount: files.length,
  globalFileCount: files.filter(x => x.global).length,
  darkColorSchemeDeclared: /:root\s*\{[^}]*color-scheme:\s*dark\s*;/s.test(main),
  totalLiteralColorCandidates: files.reduce((sum, x) => sum + x.literalColorCandidateCount, 0),
  rootTokensInMultipleFiles,
  files,
};
if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify(report, null, 2) + '\n');
} else {
  console.log('DropZone theme readiness: STATIC SOURCE audit, not proof of functional light mode');
  console.log('CSS files: ' + report.cssFileCount + ', global: ' + report.globalFileCount);
  console.log('Dark color scheme declared: ' + report.darkColorSchemeDeclared);
  console.log('Literal color candidates: ' + report.totalLiteralColorCandidates);
  console.log('Root variables in multiple files (review; not automatically remove):');
  for (const entry of rootTokensInMultipleFiles) {
    console.log('  ' + entry.token + ': ' + entry.files.join(', '));
  }
  console.log('Highest literal color candidate counts:');
  for (const file of files.slice().sort((a, b) =>
    b.literalColorCandidateCount - a.literalColorCandidateCount).slice(0, 8)) {
    console.log('  ' + file.file + ': ' + file.literalColorCandidateCount +
      (file.global ? ' [global]' : ' [route/local]'));
  }
}
