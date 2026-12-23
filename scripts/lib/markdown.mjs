// A small Markdown renderer for the study guide: headings, paragraphs, nested
// lists, task boxes, tables, fenced code, quotes, links, bold, italic and code.
// Output is an HTML fragment; all text is escaped.

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const slug = (s) =>
  s
    .toLowerCase()
    .replace(/<[^>]+>/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);

function inline(text) {
  const codes = [];
  let s = esc(text).replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = s
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, href) => {
      const url = href.replace(/&amp;/g, '&');
      if (/^https:\/\//.test(url)) return `<a href="${esc(url)}" target="_blank" rel="noopener">${label}</a>`;
      if (/^#[a-z0-9-]+$/.test(url)) return `<a href="${url}">${label}</a>`;
      return label;
    })
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[\s(])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  // biome-ignore lint/suspicious/noControlCharactersInRegex: NUL marks where each code span goes back; escaped Markdown never contains it.
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`);
}

function list(lines, start) {
  const indent = (l) => l.match(/^\s*/)[0].length;
  const base = indent(lines[start]);
  const ordered = /^\s*\d+\.\s/.test(lines[start]);
  let html = ordered ? '<ol>' : '<ul>';
  let i = start;
  while (i < lines.length) {
    const l = lines[i];
    const m = l.match(/^(\s*)(?:[-*]|\d+\.)\s+(.*)$/);
    if (!m || indent(l) < base) break;
    if (indent(l) > base) {
      const [sub, next] = list(lines, i);
      html = html.replace(/<\/li>$/, `${sub}</li>`);
      i = next;
      continue;
    }
    let body = m[2];
    const box = body.match(/^\[( |x)\]\s+(.*)$/i);
    if (box) body = `<span class="box" aria-hidden="true">${box[1].trim() ? '☑' : '☐'}</span> ${inline(box[2])}`;
    else body = inline(body);
    html += `<li>${body}</li>`;
    i++;
  }
  return [html + (ordered ? '</ol>' : '</ul>'), i];
}

// Each block reader takes the lines and the index of the block's first line,
// and returns the block's HTML and the index of the line after it.

// Code runs to the closing fence, or to the end when there is none; a language name is ignored.
function readFence(lines, start) {
  const body = [];
  let i = start + 1;
  for (; i < lines.length && !lines[i].startsWith('```'); i++) body.push(lines[i]);
  return [`<pre><code>${esc(body.join('\n'))}</code></pre>`, i + 1];
}

const HEADING = /^(#{1,4})\s+(.*)$/;

// Second-level headings also make the table of contents.
function readHeading(lines, start, toc) {
  const [, hashes, text] = lines[start].match(HEADING);
  const level = hashes.length;
  const id = slug(text);
  if (level === 2) toc.push({ id, text: text.replace(/[*`]/g, '') });
  return [`<h${level} id="${id}">${inline(text)}</h${level}>`, start + 1];
}

const cells = (row) =>
  row
    .replace(/^\||\|$/g, '')
    .split('|')
    .map((c) => c.trim());

// Rows run while lines start with a bar. The first is the header, and a divider row under it is skipped.
function readTable(lines, start) {
  const rows = [];
  let i = start;
  for (; i < lines.length && lines[i].startsWith('|'); i++) rows.push(lines[i]);
  const head = cells(rows[0]);
  const body = rows.slice(/^\|[\s:|-]+\|$/.test(rows[1] || '') ? 2 : 1).map(cells);
  const html =
    `<div class="scroll"><table class="stack"><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>` +
    body.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('') +
    '</tbody></table></div>';
  return [html, i];
}

function readQuote(lines, start) {
  const body = [];
  let i = start;
  for (; i < lines.length && lines[i].startsWith('>'); i++) body.push(lines[i].replace(/^>\s?/, ''));
  return [`<blockquote>${inline(body.join(' '))}</blockquote>`, i];
}

// Every block but the paragraph, each known by its first line, in the order they are tried.
const BLOCKS = [
  { starts: (l) => l.startsWith('```'), read: readFence },
  { starts: (l) => HEADING.test(l), read: readHeading },
  { starts: (l) => /^\s*([-*]|\d+\.)\s+/.test(l), read: list },
  { starts: (l) => l.startsWith('|'), read: readTable },
  { starts: (l) => l.startsWith('>'), read: readQuote },
];

// A paragraph runs until a blank line or a line that starts another block, and joins its lines.
function readParagraph(lines, start) {
  const para = [];
  let i = start;
  for (; i < lines.length && lines[i].trim() && !BLOCKS.some((b) => b.starts(lines[i])); i++) para.push(lines[i].trim());
  return [`<p>${inline(para.join(' '))}</p>`, i];
}

export function renderMarkdown(src) {
  const lines = src.replace(/\r/g, '').split('\n');
  const out = [];
  const toc = [];
  let i = 0;
  while (i < lines.length) {
    if (!lines[i].trim()) {
      i++;
      continue;
    }
    const read = BLOCKS.find((b) => b.starts(lines[i]))?.read ?? readParagraph;
    const [html, next] = read(lines, i, toc);
    out.push(html);
    i = next;
  }
  return { html: out.join('\n'), toc };
}
