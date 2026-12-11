import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./docs-stats.mjs', import.meta.url));

function setup(t) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'docs-stats-')));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  mkdirSync(join(root, 'home'));
  const work = join(root, 'work');
  mkdirSync(work);

  function writeDoc(name, content) {
    const path = join(work, name);
    writeFileSync(path, content);
    return path;
  }

  function run(args) {
    return spawnSync(process.execPath, [script, ...args], {
      cwd: work,
      encoding: 'utf8',
      env: { PATH: process.env.PATH, HOME: join(root, 'home') },
    });
  }

  return { work, writeDoc, run, runOnDoc: (name, content) => run([writeDoc(name, content)]) };
}

test('reports words and the deepest heading', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('a.md', '# Title\n\nOne two three.\n\n### Deep\n\nFour five.\n');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /words: 7\n/);
  assert.match(result.stdout, /heading depth: 3\n/);
  assert.match(result.stdout, /sentences over 25 words: 0\n/);
  assert.match(result.stdout, /paragraphs over 4 sentences: 0\n$/);
});

test('reports zero for an empty file', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('empty.md', '');
  assert.equal(result.status, 0);
  assert.match(result.stdout, /words: 0\n {2}heading depth: 0\n/);
});

test('flags a sentence over 25 words with its line number', (t) => {
  const { runOnDoc } = setup(t);
  const long = words(26);
  const result = runOnDoc('long.md', `# Title\n\nShort one.\n\nIntro. ${long}.\n`);
  assert.match(result.stdout, /sentences over 25 words: 1\n {4}line 5: 26 words\n/);
});

test('does not flag a sentence of exactly 25 words', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('edge.md', `${words(25)}.\n`);
  assert.match(result.stdout, /sentences over 25 words: 0\n/);
});

test('uses the line where a long sentence starts when it spans lines', (t) => {
  const { runOnDoc } = setup(t);
  const lines = ['# Title', '', 'Short start.', `${words(15)}`, `${words(15)}.`, ''];
  const result = runOnDoc('span.md', lines.join('\n'));
  assert.match(result.stdout, /sentences over 25 words: 1\n {4}line 4: 30 words\n/);
});

test('flags a paragraph over 4 sentences with its first line', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('para.md', '# T\n\nOne. Two. Three. Four. Five.\n');
  assert.match(result.stdout, /paragraphs over 4 sentences: 1\n {4}line 3: 5 sentences\n$/);
});

test('does not flag a paragraph of exactly 4 sentences', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('para4.md', 'One. Two. Three. Four.\n');
  assert.match(result.stdout, /paragraphs over 4 sentences: 0\n$/);
});

test('counts each list item as its own paragraph', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('list.md', '- One. Two. Three.\n- Four. Five. Six.\n1. Seven. Eight.\n');
  assert.match(result.stdout, /paragraphs over 4 sentences: 0\n$/);
});

test('ignores fenced code blocks, even with long lines and headings inside', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    'Intro.',
    '',
    '```js',
    `# not a heading ${words(40)}.`,
    '```',
    '',
    '~~~',
    words(40),
    '~~~',
  ];
  const result = runOnDoc('code.md', content.join('\n'));
  assert.match(result.stdout, /words: 1\n/);
  assert.match(result.stdout, /heading depth: 0\n/);
  assert.match(result.stdout, /sentences over 25 words: 0\n/);
});

test('treats an unclosed fence as code until the end of the file', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('open.md', `Intro.\n\n\`\`\`\n${words(40)}.\n`);
  assert.match(result.stdout, /words: 1\n/);
});

test('keeps text after a short fence inside a longer fence', (t) => {
  const { runOnDoc } = setup(t);
  const content = ['Before.', '', '````md', '```', 'inner', '```', '````', '', 'After.'].join('\n');
  const result = runOnDoc('nested.md', content);
  assert.match(result.stdout, /words: 2\n/);
});

test('ignores frontmatter', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('fm.md', `---\ntitle: ${words(40)}\n---\n\nOne two.\n`);
  assert.match(result.stdout, /words: 2\n/);
});

test('keeps line numbers after frontmatter', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('fmline.md', `---\ntitle: x\n---\n\n${words(30)}.\n`);
  assert.match(result.stdout, /line 5: 30 words/);
});

test('does not treat a leading rule without a closing rule as frontmatter', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('rule.md', '---\n\nOne two three.\n');
  assert.match(result.stdout, /words: 3\n/);
});

test('ignores import and export lines, including multi-line ones', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    "import A from './a.mdx';",
    'import {',
    '  B,',
    "} from './b';",
    `export const meta = { title: '${words(30)}' };`,
    '',
    'Real text here.',
  ].join('\n');
  const result = runOnDoc('mdx.mdx', content);
  assert.match(result.stdout, /words: 3\n/);
});

test('ignores JSX tags, multi-line tags, and comments', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    '<Tabs groupId="pm">',
    '<TabItem',
    '  value="npm"',
    '  label="npm">',
    '',
    'Run the command.',
    '',
    '</TabItem>',
    '</Tabs>',
    '<!-- hidden comment -->',
    '{/* another hidden comment */}',
    'Click <b>here</b> now.',
  ].join('\n');
  const result = runOnDoc('jsx.mdx', content);
  assert.match(result.stdout, /words: 6\n/);
});

test('counts inline code as one word and does not split sentences inside it', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('inline.md', 'Call `foo.bar(). baz` now. Use `<T>` too.\n');
  assert.match(result.stdout, /words: 6\n/);
  assert.match(result.stdout, /paragraphs over 4 sentences: 0\n$/);
});

test('does not split sentences after common abbreviations', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc(
    'abbr.md',
    'Use a tool, e.g. the CLI, i.e. the new one. Then stop. Done. Yes.\n',
  );
  assert.match(result.stdout, /paragraphs over 4 sentences: 0\n$/);
});

test('counts link text but not the URL, and skips images and tables', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    'See [the guide](https://example.com/a/very/long/path) now.',
    '',
    '![alt text](x.png)',
    '',
    '| A | B |',
    '| --- | --- |',
    '| one. two. three. four. five. six. | x |',
  ].join('\n');
  const result = runOnDoc('links.md', content);
  assert.match(result.stdout, /paragraphs over 4 sentences: 0\n$/);
  assert.match(result.stdout, /words: 13\n/);
});

test('handles Windows line endings', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('crlf.md', `# T\r\n\r\n${words(30)}.\r\n`);
  assert.match(result.stdout, /line 3: 30 words/);
});

test('keeps prose lines that start with import or export in a .md file', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('prose.md', "import the data now.\n\nexport const a = 'b';\n");
  assert.match(result.stdout, /words: 8\n/);
});

test('keeps prose that starts with import or export in a .mdx file', (t) => {
  const { runOnDoc } = setup(t);
  const content = 'First line.\nimport the data now.\n\nexport your data now.\n';
  const result = runOnDoc('prose.mdx', content);
  assert.match(result.stdout, /words: 10\n/);
});

test('drops statement lines in a .mdx file only at the start or after a blank line', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    "import A from './a';",
    "import './styles.css';",
    '',
    'Text line.',
    "import B from './b';",
    '',
    "export default function Layout() { return 'x'; }",
    '',
    'Last.',
  ].join('\n');
  const result = runOnDoc('stmt.mdx', content);
  assert.match(result.stdout, /words: 7\n/);
});

test('ends an export statement at the first blank line when a bracket in a string is open', (t) => {
  const { runOnDoc } = setup(t);
  const content = ['export const label = "(";', '', `Real text here. ${words(30)}.`].join('\n');
  const result = runOnDoc('open.mdx', content);
  assert.match(result.stdout, /words: 33\n/);
  assert.match(result.stdout, /line 3: 30 words/);
});

test('strips JSX tags with nested braces and quoted angle brackets', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    '<Foo style={{color: "red", content: ">"}}>text</Foo>',
    '',
    '<Bar title="a > b" data={{ a: { b: 1 } }}',
    '  other="x">more</Bar>',
    '',
    '<>fragment</>',
  ].join('\n');
  const result = runOnDoc('nested.mdx', content);
  assert.match(result.stdout, /words: 3\n/);
});

test('keeps a bare less-than sign that does not start a tag', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('lt.md', 'Use x <y in math.\n\nNext "quote paragraph.\n\nMore > text.\n');
  assert.match(result.stdout, /words: 10\n/);
});

test('ignores indented code blocks in a .md file', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    'Intro text.',
    '',
    `    # not a heading ${words(40)}.`,
    '',
    '\tsecond block',
    '',
    'After.',
  ].join('\n');
  const result = runOnDoc('indent.md', content);
  assert.match(result.stdout, /words: 3\n/);
  assert.match(result.stdout, /heading depth: 0\n/);
});

test('keeps indented lines inside lists and lazy continuations', (t) => {
  const { runOnDoc } = setup(t);
  const content = [
    '- Item one.',
    '',
    '    More about item one.',
    '',
    '- Item two.',
    '    - Nested item.',
    '',
    'Paragraph start',
    '    continued here.',
  ].join('\n');
  const result = runOnDoc('lists.md', content);
  assert.match(result.stdout, /words: 14\n/);
});

test('does not treat indented text in a .mdx file as code', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('indent.mdx', '<Tabs>\n\n    Indented text here.\n\n</Tabs>\n');
  assert.match(result.stdout, /words: 3\n/);
});

test('reads setext headings for heading depth and does not count the underline', (t) => {
  const { runOnDoc } = setup(t);
  const content = ['Title', '=====', '', `${words(30)}`, '-----------', '', 'Body text.', ''].join(
    '\n',
  );
  const result = runOnDoc('setext.md', content);
  assert.match(result.stdout, /words: 33\n/);
  assert.match(result.stdout, /heading depth: 2\n/);
  assert.match(result.stdout, /sentences over 25 words: 0\n/);
});

test('treats a rule after a blank line as a rule, not a heading', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('rule2.md', 'Some text.\n\n---\n\nMore text.\n');
  assert.match(result.stdout, /heading depth: 0\n/);
  assert.match(result.stdout, /words: 4\n/);
});

test('does not split sentences after Mr., Mrs., and Dr.', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc(
    'titles.md',
    'Ask Dr. Smith. Mr. Jones agrees. Mrs. Lee too. Done. Yes.\n',
  );
  assert.match(result.stdout, /paragraphs over 4 sentences: 1\n {4}line 1: 5 sentences\n/);
});

test('ignores frontmatter after a byte order mark', (t) => {
  const { runOnDoc } = setup(t);
  const result = runOnDoc('bom.md', '﻿---\ntitle: x y z\n---\n\nOne two.\n');
  assert.match(result.stdout, /words: 2\n/);
});

test('reports each file in the given order', (t) => {
  const { writeDoc, run } = setup(t);
  const first = writeDoc('one.md', 'One.\n');
  const second = writeDoc('two.md', 'Two words.\n');
  const result = run([second, first]);
  assert.equal(result.status, 0);
  assert.ok(result.stdout.indexOf(second) < result.stdout.indexOf(first));
  assert.match(result.stdout, /words: 2\n[\s\S]*words: 1\n/);
});

test('fails with a clear message when no path is given', (t) => {
  const { run } = setup(t);
  const result = run([]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /^error: no file paths given/);
});

test('fails before any report when a file is missing', (t) => {
  const { work, writeDoc, run } = setup(t);
  const good = writeDoc('good.md', 'Fine.\n');
  const missing = join(work, 'missing.md');
  const result = run([good, missing]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, new RegExp(`^error: file not found: ${escapeRegExp(missing)}`));
});

test('fails when the path is a folder', (t) => {
  const { work, run } = setup(t);
  const result = run([work]);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /^error: not a file:/);
});

function words(count) {
  return Array.from({ length: count }, (_, index) => `word${index}`).join(' ');
}

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
