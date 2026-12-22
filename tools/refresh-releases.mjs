/* بيحدّث releases.json — آخر إصدار لكل مستودع بيتحمل منه على صفحة البرامج.
   الصفحة بتقرا الملف ده بدل ما تنده GitHub API من متصفح الزائر
   (الـAPI ليه حد ٦٠ طلب في الساعة لكل IP، فمش مضمون للزوار).

   التشغيل (محتاج توكن GitHub بصلاحية قراءة الريبوهات):
     GITHUB_TOKEN=... node tools/refresh-releases.mjs
*/
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const INDEX = path.join(ROOT, 'index.html');
const OUT = path.join(ROOT, 'releases.json');
const TOKEN = process.env.GITHUB_TOKEN || '';

const html = fs.readFileSync(INDEX, 'utf8');
const repos = [...new Set(
  [...html.matchAll(/https:\/\/github\.com\/(seemoova-source\/[A-Za-z0-9._-]+)\/releases\/download\//g)]
    .map((m) => m[1])
)].sort();

if (!repos.length) {
  console.error('مفيش روابط تحميل في index.html');
  process.exit(1);
}

let prev = {};
try { prev = JSON.parse(fs.readFileSync(OUT, 'utf8')).repos || {}; } catch (e) { /* أول مرة */ }

const out = {};
for (const repo of repos) {
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=30`, {
      headers: Object.assign(
        { Accept: 'application/vnd.github+json', 'User-Agent': 'hamdy-apps-release-check' },
        TOKEN ? { Authorization: `token ${TOKEN}` } : {}
      ),
    });
    if (!res.ok) {
      console.error(`  ${repo}: HTTP ${res.status}`);
      if (prev[repo]) { out[repo] = prev[repo]; console.error(`  ${repo}: سيبت آخر نسخة معروفة زي ما هي`); }
      continue;
    }
    const list = await res.json();
    const rels = list
      .filter((r) => !r.draft && !r.prerelease)
      .slice(0, 15)
      .map((r) => {
        /* أرقام الإصدارات لازم تفضل لاتينية زي الـtag: «١٫٧٩٢» تتحول 1.7.92
           (بس الأرقام الموصولة بنقطة — مش أي رقم في الكلام). */
        const fixVer = (t) => String(t || '').replace(/[٠-٩]+(?:[.\u066B][٠-٩]+)+/g, (m) =>
          m.replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\u066B/g, '.'));
        const note = fixVer(String(r.body || ''))
          .replace(/\r/g, '')
          .replace(/[ \t]+/g, ' ')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
          .slice(0, 800);
        /* لو رقم الإصدار في نص الإصدار اتكتب بفواصل غلط (1.792 بدل 1.7.92)
           بنصلحه من الـtag نفسه — بس لو الأرقام هي هي. */
        const tagVer = (String(r.tag_name || '').match(/(\d+(?:\.\d+)+)/) || [])[1];
        let noteFixed = note;
        if (tagVer) {
          const digits = tagVer.replace(/\./g, '');
          noteFixed = note.replace(/(?<![\d.])(\d+(?:\.\d+)+)(?![\d.])/g, (m) =>
            m.replace(/\./g, '') === digits ? tagVer : m);
        }
        return {
          tag: r.tag_name,
          at: r.published_at,
          url: `https://github.com/${repo}/releases/tag/${encodeURIComponent(r.tag_name)}`,
          note: noteFixed || undefined,
        };
      });
    if (!rels.length) { if (prev[repo]) out[repo] = prev[repo]; continue; }
    out[repo] = rels;
    console.log(`  ${repo}: ${rels.map((r) => r.tag).join(', ')}`);
  } catch (e) {
    console.error(`  ${repo}: ${e.message}`);
    if (prev[repo]) { out[repo] = prev[repo]; console.error(`  ${repo}: سيبت آخر نسخة معروفة زي ما هي`); }
  }
}

fs.writeFileSync(
  OUT,
  JSON.stringify({ updated_at: new Date().toISOString(), repos: out }, null, 2) + '\n',
  'utf8'
);
console.log(`كتبت ${Object.keys(out).length} مستودع في releases.json`);
