// Documentation checks: every relative link and anchor in the Markdown files
// must point to an existing file/heading, and every chapter has a README.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function markdownFiles() {
  const files = [path.join(root, 'README.md'), path.join(root, 'CHANGELOG.md')];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.md')) files.push(p);
    }
  };
  walk(path.join(root, 'docs'));
  return files;
}

/** GitHub's heading anchor algorithm. */
export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');
}

function anchors(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
  const seen = new Map();
  const out = new Set();
  for (const m of text.matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const base = slug(m[1].replace(/`/g, ''));
    const n = seen.get(base) || 0;
    seen.set(base, n + 1);
    out.add(n ? `${base}-${n}` : base);
  }
  return out;
}

test('slug follows the GitHub algorithm', () => {
  assert.equal(slug('No answer from the instrument'), 'no-answer-from-the-instrument');
  assert.equal(slug('"Permission denied" / port cannot be opened'), 'permission-denied--port-cannot-be-opened');
  assert.equal(slug('IEEE-488.2 common commands'), 'ieee-4882-common-commands');
  assert.equal(slug('Fields marked with ⚠'), 'fields-marked-with-');
});

test('all relative links and anchors in the documentation are valid', () => {
  const problems = [];
  for (const file of markdownFiles()) {
    const text = fs.readFileSync(file, 'utf8').replace(/```[\s\S]*?```/g, '');
    for (const m of text.matchAll(/\]\(([^)\s]+)\)|<img[^>]+src="([^"]+)"/g)) {
      const target = m[1] || m[2];
      if (/^(https?:|mailto:)/.test(target)) continue;
      const [rel, anchor] = target.split('#');
      const dest = rel ? path.resolve(path.dirname(file), decodeURIComponent(rel)) : file;
      if (!fs.existsSync(dest)) {
        problems.push(`${path.relative(root, file)}: missing ${target}`);
        continue;
      }
      if (anchor && dest.endsWith('.md') && !anchors(dest).has(anchor)) {
        problems.push(`${path.relative(root, file)}: missing anchor ${target}`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('every documentation chapter has a README and screenshots exist', () => {
  const chapters = fs.readdirSync(path.join(root, 'docs')).filter((d) => /^\d\d-/.test(d));
  assert.ok(chapters.length >= 22, `found ${chapters.length} chapters`);
  for (const c of chapters) assert.ok(fs.existsSync(path.join(root, 'docs', c, 'README.md')), c);
  const shots = fs.readdirSync(path.join(root, 'docs', 'screenshots')).filter((f) => f.endsWith('.png'));
  assert.ok(shots.length >= 20, `found ${shots.length} screenshots`);
});
