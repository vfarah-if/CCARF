import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderMarkdown, slug } from '../scripts/lib/markdown.mjs';

const html = (md) => renderMarkdown(md).html;

test('headings get ids, and second-level headings make the table of contents', () => {
  const { html: out, toc } = renderMarkdown('# Title\n\n## Week **one**\n\n### Detail\n\n#### Small\n\n## Exam `day`');
  assert.equal(
    out,
    '<h1 id="title">Title</h1>\n<h2 id="week-one">Week <strong>one</strong></h2>\n<h3 id="detail">Detail</h3>\n<h4 id="small">Small</h4>\n<h2 id="exam-day">Exam <code>day</code></h2>',
  );
  assert.deepEqual(toc, [
    { id: 'week-one', text: 'Week one' },
    { id: 'exam-day', text: 'Exam day' },
  ]);
});

test('slugs are short, lower case and free of markup', () => {
  assert.equal(slug('Domain 1: Agentic <em>loops</em>!'), 'domain-1-agentic-loops');
  assert.equal(slug('x'.repeat(80)).length, 60);
});

test('paragraphs join their lines and inline marks render', () => {
  assert.equal(
    html('Some **bold** and *italic*\ntext with `a < b`.'),
    '<p>Some <strong>bold</strong> and <em>italic</em> text with <code>a &lt; b</code>.</p>',
  );
});

test('all text is escaped, so markup in the guide cannot run', () => {
  assert.equal(html('<script>alert("x")</script>'), '<p>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;</p>');
  assert.equal(html('```\n<b>&\n```'), '<pre><code>&lt;b&gt;&amp;</code></pre>');
});

test('only https and in-page links become links', () => {
  assert.equal(html('[Guide](https://example.com/a?b=1&c=2)'), '<p><a href="https://example.com/a?b=1&amp;c=2" target="_blank" rel="noopener">Guide</a></p>');
  assert.equal(html('[Week one](#week-one)'), '<p><a href="#week-one">Week one</a></p>');
  assert.equal(html('[Bad](javascript:alert(1))'), '<p>Bad)</p>');
  assert.equal(html('[Plain](http://example.com)'), '<p>Plain</p>');
});

test('lists nest, number and show task boxes', () => {
  assert.equal(
    html('- one\n  - inner\n- [x] done\n- [ ] to do\n\n1. first\n2. second'),
    '<ul><li>one<ul><li>inner</li></ul></li><li><span class="box" aria-hidden="true">☑</span> done</li><li><span class="box" aria-hidden="true">☐</span> to do</li></ul>\n<ol><li>first</li><li>second</li></ol>',
  );
});

test('tables keep their header and skip the divider row', () => {
  assert.equal(
    html('| Domain | Weight |\n|---|---:|\n| D1 | 27% |'),
    '<div class="scroll"><table class="stack"><thead><tr><th>Domain</th><th>Weight</th></tr></thead><tbody><tr><td>D1</td><td>27%</td></tr></tbody></table></div>',
  );
  assert.equal(
    html('| Only | header |'),
    '<div class="scroll"><table class="stack"><thead><tr><th>Only</th><th>header</th></tr></thead><tbody></tbody></table></div>',
  );
});

test('quotes join their lines and Windows line endings are handled', () => {
  assert.equal(html('> one\r\n> two'), '<blockquote>one two</blockquote>');
});

test('a paragraph stops where a heading, list or table starts', () => {
  assert.equal(html('Text\n## Next'), '<p>Text</p>\n<h2 id="next">Next</h2>');
  assert.equal(html('Text\n- item'), '<p>Text</p>\n<ul><li>item</li></ul>');
  assert.equal(html('Text\n1. first'), '<p>Text</p>\n<ol><li>first</li></ol>');
  assert.equal(html('Text\n| A |'), '<p>Text</p>\n<div class="scroll"><table class="stack"><thead><tr><th>A</th></tr></thead><tbody></tbody></table></div>');
});

test('a paragraph also stops where code or a quote starts, and its lines are trimmed', () => {
  assert.equal(html('Text\n```\ncode\n```'), '<p>Text</p>\n<pre><code>code</code></pre>');
  assert.equal(html('Text\n> quoted'), '<p>Text</p>\n<blockquote>quoted</blockquote>');
  assert.equal(html('  indented\n    lines  '), '<p>indented lines</p>');
});

test('fenced code keeps its line breaks and ignores a language name', () => {
  assert.equal(html('```js\nconst a = 1;\nconst b = 2;\n```'), '<pre><code>const a = 1;\nconst b = 2;</code></pre>');
});

test('only one to four hashes make a heading', () => {
  assert.equal(html('##### Not a heading'), '<p>##### Not a heading</p>');
});

test('a list may start indented', () => {
  assert.equal(html('  - item'), '<ul><li>item</li></ul>');
});

test('a table without a divider row keeps its second row, and every cell renders inline marks', () => {
  assert.equal(
    html('| **Domain** | `weight` |\n| D1 | *27%* |'),
    '<div class="scroll"><table class="stack"><thead><tr><th><strong>Domain</strong></th><th><code>weight</code></th></tr></thead><tbody><tr><td>D1</td><td><em>27%</em></td></tr></tbody></table></div>',
  );
});
