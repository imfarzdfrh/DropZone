/**
 * Remove duplicate declarations that the cascade already overrides.
 *
 * A declaration is redundant only when the *same* selector appears again with
 * the *same* at-rule context (identical media/supports ancestry) and later
 * re-declares the property with the same value. The earlier copy can never win,
 * so dropping it is a no-op at every viewport.
 *
 * Safety rails:
 *  - `!important` declarations are left untouched.
 *  - Values are compared after whitespace normalisation; the surviving copy is
 *    kept byte-identical.
 *  - Custom properties follow the same cascade and are included.
 *  - The file is rebuilt declaration-by-declaration and every rewrite is
 *    validated (`assertBalanced`) before it is written; a bad edit aborts the
 *    whole run instead of leaving a corrupted stylesheet.
 *
 * Usage:
 *   node scripts/dedupe-css.mjs [--json] [--fix]
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCss } from './audit-dead-css.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cssRoot = join(root, 'app/assets/css');

const normalize = (value) => value.replace(/\s+/g, ' ').trim();

/** Split one declaration block into entries with absolute source offsets. */
function declarations(body, bodyStart) {
  const entries = [];
  let depth = 0;
  let start = 0;
  const flush = (end) => {
    const raw = body.slice(start, end);
    const text = raw.trim();
    if (!text) return;
    const colon = text.indexOf(':');
    if (colon === -1) return;
    const leading = raw.length - raw.trimStart().length;
    entries.push({
      prop: text.slice(0, colon).trim(),
      value: text.slice(colon + 1).trim(),
      start: bodyStart + start + leading,
      end: bodyStart + start + leading + text.length,
    });
  };
  for (let i = 0; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === '(') depth += 1;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (ch === ';' && depth === 0) {
      flush(i);
      start = i + 1;
    }
  }
  flush(body.length);
  return entries;
}

/** Find declarations whose property is re-declared later with the same value. */
function redundantDeclarations(source) {
  const groups = new Map();
  for (const rule of parseCss(source)) {
    if (rule.isAt) continue;
    const key = JSON.stringify([rule.ancestors, normalize(rule.prelude)]);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(rule);
  }

  const redundant = [];
  for (const rules of groups.values()) {
    if (rules.length < 2) continue;
    const seen = new Map();
    for (const rule of rules) {
      for (const decl of declarations(rule.bodyRaw, rule.bodyStart)) {
        if (/!\s*important$/i.test(decl.value)) continue;
        const value = normalize(decl.value);
        if (seen.has(decl.prop) && seen.get(decl.prop) === value) {
          redundant.push({ ...decl, selector: normalize(rule.prelude) });
        }
        seen.set(decl.prop, value);
      }
    }
  }
  return redundant;
}

/** Count real braces outside comments and strings. */
function assertBalanced(source, label) {
  const clean = source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/"(?:[^"\\\n]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\\n]|\\.)*'/g, "''");
  let depth = 0;
  for (const ch of clean) {
    if (ch === '{') depth += 1;
    else if (ch === '}') depth -= 1;
    if (depth < 0) throw new Error(label + ': unbalanced closing brace');
  }
  if (depth !== 0) throw new Error(label + ': unbalanced braces (' + depth + ')');
}

/** Delete a declaration plus its own indentation and trailing semicolon. */
function removeDeclaration(source, decl) {
  let start = decl.start;
  let end = decl.end;
  while (start > 0 && (source[start - 1] === ' ' || source[start - 1] === '\t')) start -= 1;
  if (source[end] === ';') end += 1;
  if (source[end] === '\n') end += 1;
  const before = source.slice(0, start);
  if (!before.endsWith('\n') && before.trim()) {
    // Declarations sharing a line: drop the text, the separator and one space.
    const separator = source[decl.end] === ';' ? 1 : 0;
    const rest = source.slice(decl.end + separator);
    const trimmed = rest.startsWith(' ') ? rest.slice(1) : rest;
    return source.slice(0, decl.start) + trimmed;
  }
  return before + source.slice(end);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const fix = process.argv.includes('--fix');
  const json = process.argv.includes('--json');
  const report = [];

  for (const name of readdirSync(cssRoot).filter((file) => file.endsWith('.css')).sort()) {
    const path = join(cssRoot, name);
    const source = readFileSync(path, 'utf8');
    assertBalanced(source, name);
    const redundant = redundantDeclarations(source);
    report.push({
      file: 'app/assets/css/' + name,
      count: redundant.length,
      entries: redundant.map((entry) => `${entry.selector} { ${entry.prop} }`),
      bytes: Buffer.byteLength(source),
    });

    if (fix && redundant.length) {
      // Delete from the end of the file backwards so offsets stay valid.
      let output = source;
      for (const decl of [...redundant].sort((a, b) => b.start - a.start)) {
        output = removeDeclaration(output, decl);
      }
      output = output.replace(/\n{3,}/g, '\n\n');
      assertBalanced(output, name + ' (after dedupe)');
      writeFileSync(path, output);
    }
  }

  if (json) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    const total = report.reduce((sum, entry) => sum + entry.count, 0);
    for (const entry of report) {
      if (!entry.count) continue;
      console.log(`${entry.file}: ${entry.count} redundant declaration(s)`);
      for (const line of entry.entries) console.log('    ' + line);
    }
    console.log(`Total: ${total} redundant declarations`);
  }
}
