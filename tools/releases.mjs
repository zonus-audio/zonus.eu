// Reads the published GitHub releases of Zonus into src/content/releases.json: `node tools/releases.mjs`.
// It runs before the build, so the site itself never contacts another host. Any failure stops it: the
// published site then stays as it was, instead of losing its versions.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const API = 'https://api.github.com/repos/zonus-audio/zonus/releases?per_page=100';

// A file's system, by its name. macOS first, since "darwin" holds "win". null: not a download to offer.
export const systemOf = (name) => {
  if (/sha256|\.sig$|\.asc$/i.test(name)) return null;
  if (/source/i.test(name)) return 'source';
  if (/macos|darwin|\.dmg$/i.test(name)) return 'macos';
  if (/windows|win(32|64)|\.(exe|msi)$/i.test(name)) return 'windows';
  if (/linux|\.(appimage|deb|rpm)$/i.test(name)) return 'linux';
  return null;
};

export const convert = (list) => list.filter((r) => !r.draft).map((r) => ({
  version: r.tag_name === 'nightly' ? r.name || 'nightly' : r.tag_name.replace(/^v/, ''),
  channel: r.tag_name === 'nightly' ? 'nightly' : r.prerelease ? 'beta' : 'stable',
  date: r.published_at.slice(0, 10),
  url: r.html_url,
  files: r.assets.map((a) => ({ system: systemOf(a.name), name: a.name, url: a.browser_download_url, size: a.size, downloads: a.download_count })).filter((f) => f.system),
})).sort((a, b) => b.date.localeCompare(a.date));

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const token = process.env.GITHUB_TOKEN;
  const res = await fetch(API, { headers: { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) } });
  if (!res.ok) throw new Error(`GitHub answered ${res.status} for ${API}`);
  const releases = convert(await res.json());
  writeFileSync(join(import.meta.dirname, '../src/content/releases.json'), `${JSON.stringify(releases, null, 2)}\n`);
  console.log(`${releases.length} releases`);
}
