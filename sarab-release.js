(function (root) {
  'use strict';

  const REPO = 'seemoova-source/siraj-reading';
  const API_URL = `https://api.github.com/repos/${REPO}/releases?per_page=100`;
  const DOWNLOAD_PAGE = 'https://seemoova-source.github.io/siraj-reading/sarab/';
  const DOWNLOAD_PREFIX = `https://github.com/${REPO}/releases/download/`;
  const TAG = /^sarrab-(android-)?v(\d+)\.(\d+)\.(\d+)$/;

  function parseTag(tag) {
    const match = TAG.exec(String(tag || ''));
    if (!match) return null;
    const versionParts = [Number(match[2]), Number(match[3]), Number(match[4])];
    return {
      platform: match[1] ? 'android' : 'windows',
      version: versionParts.join('.'),
      versionParts,
    };
  }

  function compareVersions(a, b) {
    for (let i = 0; i < 3; i++) {
      if (a[i] !== b[i]) return a[i] > b[i] ? 1 : -1;
    }
    return 0;
  }

  function safeAssetUrl(value) {
    const url = String(value || '').trim();
    return url.toLowerCase().startsWith(DOWNLOAD_PREFIX) && !/[\s"'<>]/.test(url) ? url : '';
  }

  function latestSarabReleases(releases) {
    const latest = { windows: null, android: null };
    for (const release of Array.isArray(releases) ? releases : []) {
      if (release?.draft || release?.prerelease) continue;
      const tag = parseTag(release?.tag_name);
      if (!tag) continue;
      const assets = Array.isArray(release.assets) ? release.assets : [];
      const asset = assets.find((item) => tag.platform === 'windows'
        ? /win.*\.zip$/i.test(String(item?.name || ''))
        : /\.apk$/i.test(String(item?.name || '')));
      const url = safeAssetUrl(asset?.browser_download_url);
      if (!asset || !url) continue;
      const current = latest[tag.platform];
      if (!current || compareVersions(tag.versionParts, current.versionParts) > 0) {
        latest[tag.platform] = {
          version: tag.version,
          versionParts: tag.versionParts,
          url,
          publishedAt: release.published_at || '',
        };
      }
    }
    return latest;
  }

  function setVersionLabel(anchor, version) {
    if (!anchor) return;
    const bdi = anchor.querySelector('.v bdi');
    if (bdi) bdi.textContent = version || 'آخر إصدار';
    anchor.href = version && anchor.dataset.latestUrl ? anchor.dataset.latestUrl : DOWNLOAD_PAGE;
    if (version) {
      const label = anchor.dataset.kind === 'windows' ? 'تحميل ويندوز' : 'تحميل أندرويد';
      anchor.setAttribute('aria-label', `${label} ${version}`);
    } else anchor.removeAttribute('aria-label');
  }

  function formatDate(latest) {
    const timestamps = [latest.windows, latest.android]
      .map((item) => Date.parse(item?.publishedAt || ''))
      .filter(Number.isFinite);
    if (!timestamps.length) return '';
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: 'Africa/Cairo', day: 'numeric', month: 'long', year: 'numeric',
    }).format(new Date(Math.max(...timestamps)));
  }

  function updateCard(card, latest) {
    if (!card) return false;
    const win = latest?.windows || null;
    const android = latest?.android || null;
    if (!win && !android) return false;

    const chip = card.querySelector('.titles .chip');
    const summary = card.querySelector('[data-release-summary]');
    const updateDate = card.querySelector('.update-date');
    const winLink = card.querySelector('a[data-kind="windows"]');
    const androidLink = card.querySelector('a[data-kind="android"]');

    if (chip) {
      if (win && android && win.version === android.version) chip.textContent = `ويندوز وأندرويد ${win.version}`;
      else chip.textContent = [win && `ويندوز ${win.version}`, android && `أندرويد ${android.version}`].filter(Boolean).join(' · ');
    }
    if (winLink) winLink.dataset.latestUrl = win?.url || '';
    setVersionLabel(winLink, win?.version);
    if (androidLink) androidLink.dataset.latestUrl = android?.url || '';
    setVersionLabel(androidLink, android?.version);

    if (summary) {
      summary.textContent = [win && `ويندوز ${win.version}`, android && `أندرويد ${android.version}`]
        .filter(Boolean).join(' · ');
    }
    const date = formatDate(latest);
    if (updateDate && date) updateDate.textContent = `آخر تحديث: ${date}`;
    return true;
  }

  function showFallback(card) {
    if (!card) return;
    const chip = card.querySelector('.titles .chip');
    const summary = card.querySelector('[data-release-summary]');
    const updateDate = card.querySelector('.update-date');
    if (chip) chip.textContent = 'أحدث إصدار من GitHub';
    if (summary) summary.textContent = 'تعذر جلب رقم الإصدار الآن. افتح صفحة التحميل لرؤية أحدث نسخة.';
    if (updateDate) updateDate.textContent = 'الإصدار يُجلب مباشرة من GitHub';
    ['windows', 'android'].forEach((platform) => {
      const anchor = card.querySelector(`a[data-kind="${platform}"]`);
      if (!anchor) return;
      anchor.href = DOWNLOAD_PAGE;
      anchor.removeAttribute('aria-label');
      const bdi = anchor.querySelector('.v bdi');
      if (bdi) bdi.textContent = 'آخر إصدار';
    });
  }

  function refresh(card, fetcher) {
    const request = fetcher || root.fetch?.bind(root);
    if (!request) {
      showFallback(card);
      return Promise.reject(new Error('fetch is unavailable'));
    }
    return request(API_URL, { headers: { Accept: 'application/vnd.github+json' } })
      .then((response) => {
        if (!response.ok) throw new Error(`GitHub Releases returned ${response.status}`);
        return response.json();
      })
      .then((releases) => {
        const latest = latestSarabReleases(releases);
        if (!latest.windows && !latest.android) throw new Error('No Sarab release assets found');
        updateCard(card, latest);
        return latest;
      })
      .catch((error) => {
        showFallback(card);
        throw error;
      });
  }

  root.SarabReleaseLookup = { parseTag, compareVersions, latestSarabReleases, updateCard, showFallback, refresh };
  if (root.document) {
    const card = root.document.querySelector('.card[data-name="سَراب"]');
    if (card) refresh(card).catch(() => {});
  }
})(typeof window !== 'undefined' ? window : globalThis);
