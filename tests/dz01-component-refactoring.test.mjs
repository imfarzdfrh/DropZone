import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');

test('setup page delegates summary actions but retains draft ownership', () => {
  const page = read('app/pages/setup-builder.vue');
  const summary = read('app/components/setup/SetupSummaryHeading.vue');
  assert.match(page, /<SetupSummaryHeading\s+v-model:confirmation-open="clearConfirmationOpen"/);
  assert.match(page, /@clear="clearBuild"/);
  assert.match(page, /function clearBuild\(\)\s*\{[\s\S]*?selection\.value = \{\}/);
  assert.match(summary, /class="studio-summary-heading"/);
  assert.match(summary, /:disabled="!selectedCount"/);
  assert.match(summary, /emit\('update:confirmationOpen', false\)/);
  assert.match(summary, /emit\('clear'\)/);
  assert.doesNotMatch(summary, /localStorage|router\.|useCommerceCart/);
});

test('compatibility report is presentational and keeps verified, unknown and conflict states', () => {
  const page = read('app/pages/setup-builder.vue');
  const report = read('app/components/setup/SetupCompatibilityReport.vue');
  assert.match(page, /<SetupCompatibilityReport\s+:compatibility="compatibility"\s+:estimate-watts="estimateWatts"\s+@fix="changeSlot"/);
  assert.match(page, /evaluateSetup\(selection\.value, allParts\.value\)/);
  assert.match(report, /class="studio-system-report"/);
  assert.match(report, /compatibility\.verdict === 'compatible'/);
  assert.match(report, /compatibility\.verdict === 'unknown'/);
  assert.match(report, /compatibility\.verdict === 'incompatible'/);
  assert.match(report, /compatibility\.verifiedRules\.length/);
  assert.match(report, /issue in compatibility\.issues/);
  assert.match(report, /emit\('fix', issue\.slots\[0\]!\)/);
  assert.doesNotMatch(report, /evaluateSetup\(|useCommerceCart\(/);
});

test('initial and reset demo selections share one factory while live starts empty', () => {
  const page = read('app/pages/setup-builder.vue');
  assert.match(page, /function initialSelection\(\): SetupSelection\s*\{\s*return liveCommerceEnabled \? \{\} : \{/);
  assert.match(page, /ref<SetupSelection>\(initialSelection\(\)\)/);
  assert.match(page, /function reset\(\)[\s\S]*?selection\.value = initialSelection\(\)/);
  assert.equal([...page.matchAll(/desk: 'desk-carbon'/g)].length, 1);
});
