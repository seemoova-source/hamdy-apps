/* شارة «آخر إصدار» — بتقارن الوسم اللي على الصفحة بآخر الإصدارات المسجّلة
   في releases.json (بيتولّد بأداة tools/refresh-releases.mjs، مش من متصفح الزائر
   عشان GitHub API ليه حد ٦٠ طلب/ساعة لكل IP). لو فيه أحدث، بتقول عليه صريح. */
(function () {
  'use strict';
  var DL = /^https:\/\/github\.com\/(seemoova-source\/[A-Za-z0-9._-]+)\/releases\/download\/([^\/]+)\//;

  var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
  }
  /* أرقام الإصدارات تفضل لاتينية زي الـtag بالحرف: «١٫٧٩٢» تبقى 1.7.92.
     بنلمس بس الأرقام الموصولة بنقطة/فاصلة عشرية، مش أي رقم في الكلام. */
  function fixVer(s) {
    return String(s == null ? '' : s).replace(/[٠-٩]+(?:[.\u066B][٠-٩]+)+/g, function (m) {
      return m.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
        .replace(/\u066B/g, '.');
    });
  }
  function arDate(iso) {
    var d = new Date(iso);
    if (isNaN(d.getTime())) return '';
    return arNum(d.getUTCDate()) + ' ' + AR_MONTHS[d.getUTCMonth()] + ' ' + arNum(d.getUTCFullYear());
  }
  function daysAgo(iso) {
    var t = new Date(iso).getTime();
    if (isNaN(t)) return null;
    return (Date.now() - t) / 86400000;
  }

  function ver(tag) {
    var m = String(tag || '').match(/(\d+(?:\.\d+)*)/);
    return m ? m[1].split('.').map(Number) : null;
  }
  function family(tag) {
    return String(tag || '').replace(/\d+(?:\.\d+)*.*$/, '');
  }
  function cmp(a, b) {
    var n = Math.max(a.length, b.length);
    for (var i = 0; i < n; i++) {
      var x = a[i] || 0, y = b[i] || 0;
      if (x !== y) return x > y ? 1 : -1;
    }
    return 0;
  }
  function safe(s) {
    return String(s == null ? '' : s).replace(/[<>&"]/g, '');
  }

  var byRepo = {};
  Array.prototype.forEach.call(document.querySelectorAll('a[href*="/releases/download/"]'), function (a) {
    var m = DL.exec(a.href || a.getAttribute('href') || '');
    if (!m) return;
    var card = a.closest ? a.closest('article') : null;
    if (!card) return;
    var repo = m[1], tag = decodeURIComponent(m[2]);
    byRepo[repo] = byRepo[repo] || { cards: [], tags: {} };
    if (byRepo[repo].cards.indexOf(card) === -1) byRepo[repo].cards.push(card);
    byRepo[repo].tags[tag] = 1;
  });
  if (!Object.keys(byRepo).length) return;

  fetch('releases.json', { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (data) {
      if (!data || !data.repos) return;
      Object.keys(byRepo).forEach(function (repo) {
        var list = data.repos[repo];
        if (!list || !list.length) return;
        var info = byRepo[repo];
        var tags = Object.keys(info.tags);

        /* نجمع إصدارات الصفحة حسب «عائلة» الوسم (museum-v، rawi-valley-v…)
           ونقارن كل عائلة بأحدث إصدار ليها، مش كل وسم لوحده. */
        var fams = {};
        tags.forEach(function (tag) {
          var f = family(tag), v = ver(tag);
          if (!v) return;
          if (!fams[f] || cmp(v, fams[f]) > 0) fams[f] = v;
        });

        var newer = null, newest = null;
        Object.keys(fams).forEach(function (f) {
          var latest = null;
          for (var i = 0; i < list.length; i++) {
            var rel = list[i];
            if (family(rel.tag) !== f) continue;
            var rv = ver(rel.tag);
            if (!rv) continue;
            latest = { v: rv, tag: rel.tag, url: rel.url, at: rel.at, note: rel.note };
            break;
          }
          if (!latest) return;
          if (!newest || cmp(latest.v, newest.v) > 0) newest = latest;
          if (cmp(latest.v, fams[f]) > 0 && (!newer || cmp(latest.v, newer.v) > 0)) newer = latest;
        });
        if (!newest) return;

        info.cards.forEach(function (card) {
          /* تاريخ آخر تحديث مكتوب بالإيد في الكارت — بنحدّثه من بيانات الإصدارات
             عشان ما يقدمش (زي ما حصل مع مقام الحرف). */
          var dateEl = card.querySelector('.update-date');
          if (dateEl && newest.at) {
            var txt = arDate(newest.at);
            if (txt) dateEl.textContent = 'آخر تحديث: ' + txt;
          }
          if (newest.at && (daysAgo(newest.at) <= 7) && !card.querySelector('.rel-new-chip')) {
            var chip = document.createElement('span');
            chip.className = 'rel-new-chip';
            chip.textContent = 'جديد';
            var ttl = card.querySelector('.titles');
            if (ttl) ttl.appendChild(chip);
          }
          if (card.querySelector('.rel-note')) return;
          var titles = card.querySelector('.titles');
          var el = document.createElement('span');
          el.className = 'sub rel-note' + (newer ? ' rel-new' : '');
          if (newer) {
            el.innerHTML = 'فيه إصدار أحدث على GitHub: <a href="' + safe(newer.url) +
              '" rel="noopener" dir="ltr">' + safe(newer.tag) + '</a>';
          } else {
            el.textContent = 'آخر إصدار على GitHub: ' + newest.tag;
            el.setAttribute('dir', 'auto');
          }
          if (titles && titles.parentNode) titles.insertAdjacentElement('afterend', el);
          else (card.querySelector('.body') || card).appendChild(el);

          if (newest.note && !card.querySelector('.rel-what')) {
            var d = document.createElement('details');
            d.className = 'rel-what';
            var sm = document.createElement('summary');
            sm.textContent = 'الجديد في ' + newest.tag;
            var nbody = document.createElement('p');
            nbody.textContent = fixVer(newest.note);
            d.appendChild(sm); d.appendChild(nbody);
            el.insertAdjacentElement('afterend', d);
          }
        });
      });
      renderFresh(data);
    })
    .catch(function () {});

  /* آخر التحديثات: أحدث إصدار لكل برنامج، الأحدث الأول */
  function renderFresh(data) {
    var box = document.getElementById('fresh-list');
    var wrapEl = document.getElementById('fresh');
    if (!box || !wrapEl) return;
    var items = [];
    Object.keys(byRepo).forEach(function (repo) {
      var list = data.repos[repo] || [];
      var best = null;
      list.forEach(function (r) {
        var t = new Date(r.at || 0).getTime();
        if (!best || t > best.t) best = { t: t, tag: r.tag, url: r.url, at: r.at };
      });
      if (!best) return;
      var card = byRepo[repo].cards[0];
      var name = (card && card.getAttribute('data-name')) || (card && card.querySelector('h2') ? card.querySelector('h2').textContent : repo);
      items.push({ name: name, tag: best.tag, url: best.url, at: best.at, t: best.t });
    });
    items.sort(function (a, b) { return b.t - a.t; });
    items = items.slice(0, 4);
    if (!items.length) return;
    box.innerHTML = items.map(function (it) {
      var v = ver(it.tag);
      var short = v ? v.join('.') : it.tag;
      var d = new Date(it.at);
      var ds = isNaN(d.getTime()) ? '' : arNum(d.getUTCDate()) + ' ' + AR_MONTHS[d.getUTCMonth()];
      return '<li><a href="' + safe(it.url) + '" rel="noopener"><b>' + safe(it.name) + '</b> ' +
        '<bdi dir="ltr">' + safe(short) + '</bdi> <i>' + ds + '</i></a></li>';
    }).join('');
    wrapEl.hidden = false;
  }
})();
