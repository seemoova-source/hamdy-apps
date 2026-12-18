const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const context = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, 'sarab-release.js'), 'utf8'), context);
const lookup = context.SarabReleaseLookup;

const releases = [
  {
    tag_name: 'sarrab-v1.7.89', published_at: '2026-12-16T12:00:00Z',
    assets: [{ name: 'Sarrab-1.7.89-win-x64.zip', browser_download_url: 'https://github.com/seemoova-source/siraj-reading/releases/download/sarrab-v1.7.89/Sarrab-1.7.89-win-x64.zip' }],
  },
  {
    tag_name: 'sarrab-v1.7.91', published_at: '2026-12-18T13:36:00Z',
    assets: [{ name: 'Sarrab-1.7.91-win-x64.zip', browser_download_url: 'https://github.com/seemoova-source/siraj-reading/releases/download/sarrab-v1.7.91/Sarrab-1.7.91-win-x64.zip' }],
  },
  {
    tag_name: 'sarrab-android-v1.7.91', published_at: '2026-12-18T13:30:00Z',
    assets: [{ name: 'Sarrab-1.7.91-android.apk', browser_download_url: 'https://github.com/seemoova-source/siraj-reading/releases/download/sarrab-android-v1.7.91/Sarrab-1.7.91-android.apk' }],
  },
  {
    tag_name: 'sarrab-v9.9.9', draft: true,
    assets: [{ name: 'Sarrab-win-x64.zip', browser_download_url: 'https://github.com/seemoova-source/siraj-reading/releases/download/sarrab-v9.9.9/Sarrab-win-x64.zip' }],
  },
  {
    tag_name: 'sarrab-v2.0.0',
    assets: [{ name: 'Sarrab-win-x64.zip', browser_download_url: 'https://evil.example/Sarrab.zip' }],
  },
];

function makeCard() {
  const chip = { textContent: 'جارٍ جلب آخر إصدار' };
  const summary = { textContent: 'جارٍ جلب أحدث الإصدارات من GitHub Releases.' };
  const updateDate = { textContent: 'الإصدار يُجلب مباشرة من GitHub' };
  const windowsVersion = { textContent: 'آخر إصدار' };
  const androidVersion = { textContent: 'آخر إصدار' };
  const windows = {
    dataset: { kind: 'windows' }, href: '',
    querySelector: () => windowsVersion,
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; },
  };
  const android = {
    dataset: { kind: 'android' }, href: '',
    querySelector: () => androidVersion,
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; },
  };
  const card = {
    querySelector(selector) {
      return {
        '.titles .chip': chip,
        '[data-release-summary]': summary,
        '.update-date': updateDate,
        'a[data-kind="windows"]': windows,
        'a[data-kind="android"]': android,
      }[selector] || null;
    },
  };
  return { card, chip, summary, updateDate, windows, android, windowsVersion, androidVersion };
}

test('GitHub Releases selects latest stable Windows and Android assets for Sarab', () => {
  const latest = lookup.latestSarabReleases(releases);
  assert.equal(latest.windows.version, '1.7.91');
  assert.equal(latest.android.version, '1.7.91');
  assert.match(latest.windows.url, /sarrab-v1\.7\.91/);
  assert.match(latest.android.url, /sarrab-android-v1\.7\.91/);
});

test('card shows current versions, direct links, and release date from the selected assets', () => {
  const latest = lookup.latestSarabReleases(releases);
  const state = makeCard();
  assert.equal(lookup.updateCard(state.card, latest), true);
  assert.equal(state.chip.textContent, 'ويندوز وأندرويد 1.7.91');
  assert.equal(state.windows.href, latest.windows.url);
  assert.equal(state.android.href, latest.android.url);
  assert.equal(state.windowsVersion.textContent, '1.7.91');
  assert.equal(state.androidVersion.textContent, '1.7.91');
  assert.match(state.summary.textContent, /ويندوز 1\.7\.91.*أندرويد 1\.7\.91/);
  assert.notEqual(state.updateDate.textContent, 'الإصدار يُجلب مباشرة من GitHub');
});

test('API failure keeps the card on the live download page rather than stale asset links', () => {
  const state = makeCard();
  lookup.showFallback(state.card);
  assert.equal(state.windows.href, 'https://seemoova-source.github.io/siraj-reading/sarab/');
  assert.equal(state.android.href, 'https://seemoova-source.github.io/siraj-reading/sarab/');
  assert.doesNotMatch(state.summary.textContent, /1\.7\.89/);
});
