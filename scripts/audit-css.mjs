/** Read-only CSS inventory: references are static hints, not proof of dead CSS. */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cssRoot = join(root, 'app/assets/css');
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const target = join(dir, entry.name);
  return entry.isDirectory() ? walk(target) : [target];
});
const label = (path) => relative(root, path).replaceAll('\\', '/');
const resolveLink = (from, reference) => {
  const clean = reference.split('?')[0];
  if (/^[~@]\//.test(clean)) return resolve(root, 'app', clean.slice(2));
  if (/^\.\.?\//.test(clean)) return resolve(dirname(from), clean);
  return null;
};

const styles = walk(cssRoot).filter((path) => extname(path) === '.css');
const sourceFiles = [...walk(join(root, 'app')), ...walk(join(root, 'server')), join(root, 'nuxt.config.ts')]
  .filter((path) => /\.(vue|ts|js|mjs|css)$/.test(path));
const consumers = new Map(styles.map((path) => [path, new Set()]));
for (const source of sourceFiles) {
  const content = readFileSync(source, 'utf8');
  for (const match of content.matchAll(/['"]([^'"\r\n]+\.css(?:\?[^'"\r\n]*)?)['"]/g)) {
    const target = resolveLink(source, match[1]);
    if (target && consumers.has(target)) consumers.get(target).add(label(source));
  }
}
const nuxt = readFileSync(join(root, 'nuxt.config.ts'), 'utf8');
const cssOption = nuxt.match(/\bcss:\s*\[([\s\S]*?)\]/);
if (!cssOption) throw new Error('Nuxt global CSS list was not found');
const globalStyles = new Set();
for (const match of cssOption[1].matchAll(/['"]([^'"\r\n]+\.css)['"]/g)) {
  const target = resolveLink(join(root, 'nuxt.config.ts'), match[1]);
  if (target) globalStyles.add(target);
}
const missing = [...globalStyles].filter((path) => !consumers.has(path));
if (missing.length) throw new Error('Missing global CSS: ' + missing.map(label).join(', '));

const files = styles.map((path) => {
  const source = readFileSync(path, 'utf8');
  const occurrences = new Map();
  // A repeated selector may be a deliberate breakpoint or theme override.
  for (const match of source.matchAll(/^\s*(\.[a-zA-Z][\w-]*)[^{\n]*\{/gm)) {
    occurrences.set(match[1], (occurrences.get(match[1]) || 0) + 1);
  }
  return {
    path: label(path),
    sourceBytes: Buffer.byteLength(source),
    global: globalStyles.has(path),
    referencedBy: [...consumers.get(path)].sort(),
    repeatedSelectorCandidates: [...occurrences]
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([selector, count]) => ({ selector, count })),
  };
}).sort((a, b) => b.sourceBytes - a.sourceBytes);
const totals = {
  cssFiles: files.length,
  totalSourceBytes: files.reduce((sum, file) => sum + file.sourceBytes, 0),
  globalFiles: files.filter((file) => file.global).length,
  globalSourceBytes: files.filter((file) => file.global).reduce((sum, file) => sum + file.sourceBytes, 0),
  potentiallyUnreferenced: files.filter((file) => !file.referencedBy.length).map((file) => file.path),
};
if (process.argv.includes('--json')) {
  process.stdout.write(JSON.stringify({ totals, files }, null, 2) + '\n');
} else {
  console.log('DropZone CSS audit: unminified SOURCE files, not HTTP transfers');
  console.log('CSS files: ' + totals.cssFiles + ', total bytes: ' + totals.totalSourceBytes);
  console.log('Global CSS: ' + totals.globalFiles + ' files, ' + totals.globalSourceBytes + ' bytes');
  console.log('Potentially unreferenced (manual review required): ' +
    (totals.potentiallyUnreferenced.join(', ') || 'none'));
  console.log('Largest CSS sources:');
  for (const file of files.slice(0, 12)) {
    console.log('  ' + file.sourceBytes + ' B [' + (file.global ? 'global' : 'local') + '] ' + file.path);
    if (file.repeatedSelectorCandidates.length) {
      console.log('     selector-prefix repeats (not proven duplicates): ' +
        file.repeatedSelectorCandidates.map((x) => x.selector + ' x' + x.count).join(', '));
    }
  }
}
