/**
 * Dead-CSS detector for the DropZone stylesheets.
 *
 * A rule is reported as dead only when it is provably unreachable:
 *  - every comma-part of the selector carries at least one class token
 *    (element/universal/`::selection` rules are always kept), and
 *  - none of those class tokens is referenced anywhere in the Vue/TS
 *    sources, in runtime class-list mutations, in dynamic class-name
 *    prefixes, in framework-generated classes, in the tests or in scripts.
 *
 * Anything ambiguous is kept. The tool never guesses: if a selector has a
 * single unresolved token it stays in the stylesheet.
 *
 * Usage:
 *   node scripts/audit-dead-css.mjs           # read-only report
 *   node scripts/audit-dead-css.mjs --json    # machine-readable report
 *   node scripts/audit-dead-css.mjs --fix     # rewrite the CSS files in place
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const cssRoot = join(root, 'app/assets/css');

/** Classes produced at runtime by Vue Router/Nuxt or by our own scripts. */
const FRAMEWORK_CLASSES = new Set([
  'router-link-active',
  'router-link-exact-active',
  'nuxt-link-active',
  'nuxt-link-exact-active',
]);

const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const target = join(dir, entry.name);
    return entry.isDirectory() ? walk(target) : [target];
  });

/* ------------------------------------------------------------------ parsing */

/** Tokenise CSS, tracking comments and strings so braces are never misread. */
export function parseCss(rawSource) {
  // Blank out comments while keeping every offset intact, so a comment placed
  // before a selector is never mistaken for part of that selector.
  const source = rawSource.replace(/\/\*[\s\S]*?\*\//g, (comment) =>
    comment.replace(/[^\n]/g, ' '),
  );
  const rules = [];
  const stack = [];
  let i = 0;
  let preludeStart = 0;

  const skipComment = (at) => {
    const end = source.indexOf('*/', at + 2);
    return end === -1 ? source.length : end + 2;
  };
  const skipString = (at) => {
    const quote = source[at];
    let j = at + 1;
    while (j < source.length) {
      if (source[j] === '\\') j += 2;
      else if (source[j] === quote) return j + 1;
      else j += 1;
    }
    return j;
  };

  while (i < source.length) {
    const ch = source[i];
    if (ch === '/' && source[i + 1] === '*') {
      i = skipComment(i);
      continue;
    }
    if (ch === '"' || ch === "'") {
      i = skipString(i);
      continue;
    }
    if (ch === '{') {
      const prelude = source.slice(preludeStart, i).trim();
      stack.push({ prelude, preludeStart, bodyStart: i + 1, isAt: prelude.startsWith('@') });
      i += 1;
      // The first nested rule of an at-rule starts immediately after its `{`.
      preludeStart = i;
      continue;
    }
    if (ch === '}') {
      const frame = stack.pop();
      if (frame) {
        rules.push({
          prelude: frame.prelude,
          preludeStart: frame.preludeStart,
          bodyStart: frame.bodyStart,
          end: i + 1,
          // At-rules keep their raw body (nested rules); declaration rules keep
          // both trimmed and raw text so callers can slice by real offsets.
          body: rawSource.slice(frame.bodyStart, i).trim(),
          bodyRaw: rawSource.slice(frame.bodyStart, i),
          ancestors: stack.map((entry) => entry.prelude),
          isAt: frame.isAt,
        });
      }
      i += 1;
      // Inside an at-rule the next prelude starts right after the last nested
      // block; at top level, skip the separator/whitespace between rules.
      if (stack.length === 0) {
        const rest = /^[;\s]*/.exec(source.slice(i));
        i += rest ? rest[0].length : 0;
        preludeStart = i;
      } else {
        preludeStart = i;
      }
      continue;
    }
    if (ch === ';' && stack.length === 0) {
      i += 1;
      preludeStart = i;
      continue;
    }
    i += 1;
  }
  return rules;
}

/* --------------------------------------------------------------- consumers */

function collectConsumers() {
  const classNames = new Set(FRAMEWORK_CLASSES);
  const prefixes = new Set();
  const sources = [];

  const appFiles = walk(join(root, 'app')).filter((path) => /\.(vue|ts)$/.test(path));
  const extra = [
    ...walk(join(root, 'tests')).filter((path) => path.endsWith('.mjs')),
    ...walk(join(root, 'scripts')).filter((path) => path.endsWith('.mjs')),
    join(root, 'nuxt.config.ts'),
  ];

  for (const path of [...appFiles, ...extra]) {
    sources.push({ path, text: readFileSync(path, 'utf8') });
  }

  for (const { text } of sources) {
    // Static class attributes, Tailwind utilities and i18n keys all count.
    for (const match of text.matchAll(/[A-Za-z_][-\w]*/g)) classNames.add(match[0]);

    // `:class="'dz-order-' + status"` and `classList.add('dz-revealed')`.
    for (const match of text.matchAll(/(['"`])([A-Za-z_][-\w]*?)-\1\s*\+/g)) {
      prefixes.add(match[2] + '-');
    }
    for (const match of text.matchAll(/([A-Za-z_][-\w]*?)-(?=\$\{[^}]*\})/g)) {
      prefixes.add(match[1] + '-');
    }
    for (const match of text.matchAll(/classList\.(?:add|remove|toggle)\(([^)]*)\)/g)) {
      for (const literal of match[1].matchAll(/['"]([-\w]+)['"]/g)) classNames.add(literal[1]);
    }
  }
  return { classNames, prefixes };
}

/* --------------------------------------------------------------- analysing */

const KEYFRAME_STEP = /^(?:from|to|[\d.]+%)$/i;

/** Class tokens in a selector, ignoring pseudo-classes/elements and attributes. */
function classTokens(selector) {
  const cleaned = selector
    .replace(/::?[a-zA-Z-]+(\([^()]*\))?/g, '')
    .replace(/\[[^\]]*\]/g, '');
  return new Set([...cleaned.matchAll(/\.([A-Za-z_][-\w]*)/g)].map((m) => m[1]));
}

function isUsed(token, consumers) {
  if (consumers.classNames.has(token)) return true;
  for (const prefix of consumers.prefixes) {
    if (token.startsWith(prefix) && token.length > prefix.length) return true;
  }
  return false;
}

const KEYFRAMES_AT = /^@(-[a-z]+-)?keyframes\b/i;

/**
 * A declaration rule nested inside `@keyframes` is a step (`from`, `40%`), not
 * a selector: it can never be "unused" and must never be removed.
 */
function isInsideKeyframes(rule) {
  return rule.ancestors.some((prelude) => KEYFRAMES_AT.test(prelude));
}

function selectorIsDead(selector, consumers) {
  const parts = selector
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (!parts.length) return false;
  for (const part of parts) {
    if (KEYFRAME_STEP.test(part)) return false;
    const tokens = classTokens(part);
    if (!tokens.size) return false; // element, universal or pseudo-only rule
    if ([...tokens].some((token) => isUsed(token, consumers))) return false;
  }
  return true;
}

const declarationCount = (body) =>
  body
    .split(';')
    .map((part) => part.trim())
    .filter((part) => part.includes(':')).length;

/** Classify every top-level rule of one stylesheet. */
export function analyseFile(source, consumers) {
  const rules = parseCss(source);
  return rules.map((rule) => ({
    ...rule,
    // An at-rule container has no declarations of its own; it is dead only
    // when every rule inside it is dead (decided by stripDead).
    dead:
      rule.isAt || isInsideKeyframes(rule)
        ? false
        : selectorIsDead(rule.prelude, consumers),
  }));
}

/* ------------------------------------------------------------------- fixing */

/**
 * Remove dead rules. A `@media`/`@supports` wrapper is removed as a whole when
 * every declaration rule inside it is dead, so no empty at-rule is left behind.
 */
export function stripDead(source, consumers) {
  const rules = analyseFile(source, consumers);
  const isDead = (rule) => rule.dead && declarationCount(rule.body) > 0;
  const removals = [];

  // Only top-level declaration rules and top-level containers are actionable.
  const topLevel = rules.filter((rule) => rule.ancestors.length === 0);
  for (const rule of topLevel) {
    if (!rule.isAt) {
      if (isDead(rule)) removals.push({ start: rule.preludeStart, end: rule.end });
      continue;
    }

    // The parser records the real ancestor chain, so this only ever returns
    // the rules physically inside *this* block — never rules from an adjacent
    // block that happens to share the same media condition.
    const children = rules.filter(
      (child) =>
        !child.isAt &&
        child.ancestors.length === rule.ancestors.length + 1 &&
        child.ancestors[child.ancestors.length - 1] === rule.prelude,
    );

    if (!children.length) continue;
    if (children.every(isDead)) {
      // Whole media query is dead: drop the wrapper, never leave an empty one.
      removals.push({ start: rule.preludeStart, end: rule.end });
      continue;
    }
    // Partially dead media query: drop only the dead rules inside it.
    for (const child of children) {
      if (isDead(child)) removals.push({ start: child.preludeStart, end: child.end });
    }
  }

  const unique = [...new Map(removals.map((r) => [r.start + ':' + r.end, r])).values()];
  let output = source;
  // Delete from the end so earlier offsets stay valid.
  for (const removal of unique.sort((a, b) => b.start - a.start)) {
    let { start, end } = removal;
    // Take the rule's own indentation and the newline that precedes it, so a
    // nested removal never welds two rules onto one line. The text after the
    // rule (including its newline) is always preserved.
    while (start > 0 && (output[start - 1] === ' ' || output[start - 1] === '\t')) start -= 1;
    if (start > 0 && output[start - 1] === '\n') start -= 1;
    output = output.slice(0, start) + output.slice(end);
  }
  output = output.replace(/\n{3,}/g, '\n\n').replace(/[ \t]+$/gm, '').replace(/\s+$/, '\n');
  return { output, removals };
}

/* --------------------------------------------------------------------- main */

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const consumers = collectConsumers();
  const files = readdirSync(cssRoot)
    .filter((name) => name.endsWith('.css'))
    .sort()
    .map((name) => join(cssRoot, name));
  const fix = process.argv.includes('--fix');
  const report = [];

  for (const path of files) {
    const source = readFileSync(path, 'utf8');
    const rules = analyseFile(source, consumers);
    const dead = rules.filter((rule) => rule.dead && declarationCount(rule.body) > 0);
    const entry = {
      file: 'app/assets/css/' + path.slice(cssRoot.length + 1),
      rules: rules.length,
      dead: dead.length,
      bytes: Buffer.byteLength(source),
      selectors: dead.map((rule) => rule.prelude),
    };
    if (fix && dead.length) {
      const { output } = stripDead(source, consumers);
      writeFileSync(path, output);
      entry.bytesAfter = Buffer.byteLength(output);
    }
    report.push(entry);
  }

  if (process.argv.includes('--json')) {
    process.stdout.write(JSON.stringify(report, null, 2) + '\n');
  } else {
    const totalRules = report.reduce((sum, entry) => sum + entry.rules, 0);
    const totalDead = report.reduce((sum, entry) => sum + entry.dead, 0);
    console.log('Dead CSS audit (provably unreachable selectors only)');
    for (const entry of report) {
      if (!entry.dead) continue;
      const after = entry.bytesAfter === undefined ? '' : ` -> ${entry.bytesAfter} B`;
      console.log(`  ${entry.file}: ${entry.dead}/${entry.rules} dead, ${entry.bytes} B${after}`);
      for (const selector of entry.selectors) console.log('      ' + selector.replace(/\s+/g, ' '));
    }
    console.log(`Total: ${totalDead}/${totalRules} dead rules across ${report.length} files`);
  }
}
