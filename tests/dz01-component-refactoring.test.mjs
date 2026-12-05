import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('summary heading is read-only and removed controls are not rendered', () => {
  const page = read('app/pages/setup-builder.vue');
  const summary = read('app/components/setup/SetupSummaryHeading.vue');
  const showcase = read('app/components/setup/SetupProductShowcase.vue');
  assert.match(page, /<SetupSummaryHeading\s+:selected-count="chosenParts.length"/);
  assert.match(summary, /class="studio-summary-heading"/);
  assert.doesNotMatch(summary, /studio-clear-actions|confirmationOpen|defineEmits|localStorage|router\.|useCommerceCart/);
  assert.doesNotMatch(page, /clearBuild|clearConfirmationOpen|Model changes update the preview|<kbd>←/);
  assert.doesNotMatch(showcase, /class="focused-product-header"|modelIndex\?:|modelCount\?:/);
});

test('general compatibility report is removed but blocking conflicts remain actionable', () => {
  const page = read('app/pages/setup-builder.vue');
  const report = read('app/components/setup/SetupCompatibilityReport.vue');
  assert.match(page, /<SetupCompatibilityReport\s+v-if="compatibility.verdict === 'incompatible'"/);
  assert.match(page, /evaluateSetup\(selection\.value, allParts\.value\)/);
  assert.match(page, /if \(compatibility\.value\.verdict === 'incompatible'\)/);
  assert.match(report, /class="studio-conflict-alert"/);
  assert.match(report, /issue\.severity === 'error'/);
  assert.match(report, /emit\('fix', issue\.slots\[0\]!\)/);
  assert.doesNotMatch(report, /studio-system-report|studio-report-title|compatibility\.verifiedRules\.length|evaluateSetup\(|useCommerceCart\(/);
});

test('initial and reset demo selections share one factory while live starts empty', () => {
  const page = read('app/pages/setup-builder.vue');
  assert.match(page, /function initialSelection\(\): SetupSelection\s*\{\s*return liveCommerceEnabled \? \{\} : \{/);
  assert.match(page, /ref<SetupSelection>\(initialSelection\(\)\)/);
  assert.match(page, /function reset\(\)[\s\S]*?selection\.value = initialSelection\(\)/);
  assert.equal([...page.matchAll(/desk: 'desk-carbon'/g)].length, 1);
});
