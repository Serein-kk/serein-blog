/**
 * 零依赖 Markdown 解析器
 * ------------------------------------------------------------------
 * 为什么自己写：本机命令行网络不稳（npm 安装经常失败），
 * 自己实现可以让整个博客不依赖任何第三方包，克隆下来就能构建。
 *
 * 支持的语法（覆盖个人博客日常写作）：
 *   - ATX 标题 # ~ ######，支持 {#自定义锚点}
 *   - 段落、硬换行（行尾两个空格）
 *   - 粗体 **x** / __x__、斜体 *x* / _x_、删除线 ~~x~~
 *   - 行内代码 `x`、围栏代码块 ```lang
 *   - 有序 / 无序列表，支持嵌套与任务列表 - [x]
 *   - 引用 >，以及 GitHub 风格提示块 > [!NOTE]
 *   - 表格（支持 :---: 对齐）
 *   - 图片 ![alt](src "title")、链接 [text](href "title")
 *   - 自动链接 <https://...>
 *   - 分隔线 --- *** ___
 *   - 原文 HTML 块（整行以标签开头，到空行为止）
 */

const PH = '\u0000'; // 占位符标记，正文里不可能自然出现

const TEXT_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
const ATTR_ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** 转义正文文本（保留引号，避免破坏 `"标题"` 语法） */
export function escapeText(value) {
  return String(value).replace(/[&<>]/g, (c) => TEXT_ESCAPES[c]);
}

/** 转义要放进 HTML 属性的值 */
export function escapeAttr(value) {
  return String(value).replace(/[&<>"']/g, (c) => ATTR_ESCAPES[c]);
}

/** 去掉 HTML 标签，得到纯文本 */
export function stripTags(html) {
  return String(html).replace(/<[^>]*>/g, '');
}

/** 把 HTML 实体还原成普通字符（用于生成长度统计 / 摘要） */
export function decodeEntities(text) {
  return String(text)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

/** 由标题文本生成锚点 id，中英文都保留，可读性更好 */
export function slugify(text) {
  const slug = stripTags(String(text))
    .toLowerCase()
    .replace(/[`*_~[\]()!]/g, '')
    .trim()
    .replace(/[\s\u3000]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug;
}

/* ============================ 行内解析 ============================ */

const CODE_SPAN_RE = /(`+)([\s\S]*?)\1/g;
const IMAGE_RE = /!\[([^\]]*)\]\(\s*([^\s)]+?)(?:\s+"([^"]*)")?\s*\)/g;
const LINK_RE = /\[([^\]]*)\]\(\s*([^\s)]+?)(?:\s+"([^"]*)")?\s*\)/g;
const AUTOLINK_RE = /<((?:https?:\/\/|mailto:)[^\s<>]+)>/g;

function makeInlineContext() {
  return { stash: [] };
}

function keep(ctx, html) {
  ctx.stash.push(html);
  return `${PH}${ctx.stash.length - 1}${PH}`;
}

/** 行内强调：粗体 → 斜体 → 删除线 */
function emphasize(text) {
  return text
    .replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>')
    .replace(/__(?=\S)([\s\S]*?\S)__/g, '<strong>$1</strong>')
    .replace(/\*(?=\S)([^*\n]*?\S)\*/g, '<em>$1</em>')
    .replace(/(^|[\s(（[「])_(?=\S)([^_\n]*?\S)_(?![\p{L}\p{N}])/gu, '$1<em>$2</em>')
    .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');
}

function renderInline(raw, ctx) {
  let out = String(raw);

  // 1) 行内代码最先处理，避免代码里的 * [ ] 被当成语法
  out = out.replace(CODE_SPAN_RE, (m, ticks, code) =>
    keep(ctx, `<code>${escapeText(code.replace(/^ (.*) $/, '$1'))}</code>`)
  );

  // 2) 图片要在链接之前，否则 ![x](y) 里的 [x](y) 会被当成链接
  out = out.replace(IMAGE_RE, (m, alt, src, title) =>
    keep(
      ctx,
      `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"` +
        (title ? ` title="${escapeAttr(title)}"` : '') +
        ' loading="lazy" decoding="async">'
    )
  );

  // 3) 链接；链接文字递归处理，所以 [**粗**](url) 也能正常工作
  out = out.replace(LINK_RE, (m, label, href, title) => {
    const external = /^(?:https?:)?\/\//.test(href);
    const attrs = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    const titleAttr = title ? ` title="${escapeAttr(title)}"` : '';
    return keep(
      ctx,
      `<a href="${escapeAttr(href)}"${titleAttr}${attrs}>${renderInline(label, ctx)}</a>`
    );
  });

  // 4) 尖括号自动链接
  out = out.replace(AUTOLINK_RE, (m, url) =>
    keep(
      ctx,
      `<a href="${escapeAttr(url)}" target="_blank" rel="noopener noreferrer">${escapeText(url)}</a>`
    )
  );

  // 5) 剩下的都是纯文本，可以安全转义了
  out = escapeText(out);
  out = emphasize(out);

  // 6) 行尾两个以上空格 = 硬换行
  out = out.replace(/ {2,}\n/g, '<br>\n');

  return out;
}

function restoreInline(html, ctx) {
  if (!ctx.stash.length) return html;
  const re = new RegExp(`${PH}(\\d+)${PH}`, 'g');
  let guard = 0;
  let result = html;
  // 占位内容里可能还有占位符（嵌套链接文字），循环还原几轮
  while (re.test(result) && guard < 8) {
    re.lastIndex = 0;
    result = result.replace(re, (m, i) => ctx.stash[Number(i)] ?? '');
    guard++;
  }
  return result;
}

/* ============================ 块级解析 ============================ */

const FENCE_RE = /^ {0,3}(`{3,}|~{3,})\s*([\w+#.:-]*)\s*$/;
const HEADING_RE = /^ {0,3}(#{1,6})\s+(.*?)\s*$/;
const HR_RE = /^ {0,3}(?:(?:\*\s*){3,}|(?:-\s*){3,}|(?:_\s*){3,})$/;
const QUOTE_RE = /^ {0,3}>[ ]?(.*)$/;
const LIST_RE = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
const TABLE_DIVIDER_RE = /^ {0,3}\|?[\s:|-]*-[\s:|-]*\|?\s*$/;
const HTML_BLOCK_RE = /^ {0,3}<(?:\/?[a-zA-Z][\w-]*|!--)/;

function indentOf(line) {
  const m = line.match(/^(\s*)/);
  return m[1].replace(/\t/g, '  ').length;
}

/** 拆表格行，支持 \| 转义 */
function splitTableRow(line) {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  const cells = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i++) {
    const ch = trimmed[i];
    if (ch === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i++;
    } else if (ch === '|') {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current);
  return cells.map((c) => c.trim());
}

const CALLOUT_TYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'];
const CALLOUT_WARN = new Set(['WARNING', 'CAUTION']);

/**
 * 解析块级内容
 * @param {string[]} lines
 * @param {object} ctx  { stash, headings, usedIds }
 * @returns {string} HTML
 */
function parseBlocks(lines, ctx) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // 空行
    if (line.trim() === '') {
      i++;
      continue;
    }

    // 围栏代码块
    const fence = line.match(FENCE_RE);
    if (fence) {
      const marker = fence[1][0];
      const lang = fence[2] || '';
      const body = [];
      i++;
      while (i < lines.length) {
        const close = lines[i].match(FENCE_RE);
        if (close && close[1][0] === marker && close[1].length >= fence[1].length) {
          i++;
          break;
        }
        body.push(lines[i]);
        i++;
      }
      const langAttr = lang ? ` class="language-${escapeAttr(lang)}"` : '';
      const langLabel = `<span class="code-lang">${escapeText(lang || 'text')}</span>`;
      const langBadge = `<span>${escapeText(lang ? lang.toUpperCase() : 'CODE')}</span>`;
      out.push(
        `<figure class="code">` +
          `<figcaption class="code-head">${langLabel}${langBadge}</figcaption>` +
          `<pre class="code-block"><code${langAttr}>${escapeText(body.join('\n'))}</code></pre>` +
          `</figure>`
      );
      continue;
    }

    // 分隔线（要放在列表之前判断，避免 --- 被当列表）
    if (HR_RE.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    // 标题
    const heading = line.match(HEADING_RE);
    if (heading) {
      const level = heading[1].length;
      let text = heading[2].replace(/\s+#+\s*$/, '');
      let id = '';
      const custom = text.match(/\s*\{#([^}]+)\}\s*$/);
      if (custom) {
        id = custom[1];
        text = text.slice(0, custom.index);
      }
      if (!id) {
        id = slugify(text) || `section-${ctx.usedIds.size + 1}`;
      }
      // 同名标题自动加后缀，保证 id 唯一
      if (ctx.usedIds.has(id)) {
        let n = 2;
        while (ctx.usedIds.has(`${id}-${n}`)) n++;
        id = `${id}-${n}`;
      }
      ctx.usedIds.add(id);

      const inner = restoreInline(renderInline(text, ctx), ctx);
      if (level >= 2 && level <= 3) {
        ctx.headings.push({ level, id, text: decodeEntities(stripTags(inner)) });
      }
      out.push(`<h${level} id="${escapeAttr(id)}">${inner}</h${level}>`);
      i++;
      continue;
    }

    // 引用 / 提示块
    const quote = line.match(QUOTE_RE);
    if (quote) {
      const body = [];
      while (i < lines.length) {
        const m = lines[i].match(QUOTE_RE);
        if (m) {
          body.push(m[1]);
          i++;
          continue;
        }
        // 引用内部的空行：后面若还是引用行，就继续吞
        if (lines[i].trim() === '' && i + 1 < lines.length && QUOTE_RE.test(lines[i + 1])) {
          body.push('');
          i++;
          continue;
        }
        break;
      }
      let type = null;
      const head = body[0] && body[0].match(/^\[!(\w+)\]\s*(.*)$/);
      if (head && CALLOUT_TYPES.includes(head[1].toUpperCase())) {
        type = head[1].toUpperCase();
        if (head[2]) body[0] = head[2];
        else body.shift();
      }
      const inner = parseBlocks(body, ctx);
      if (type) {
        const warn = CALLOUT_WARN.has(type) ? ' callout--warn' : '';
        out.push(
          `<aside class="callout${warn}">` +
            `<p class="callout-label">${escapeText(type)}</p>` +
            `${inner}</aside>`
        );
      } else {
        out.push(`<blockquote>${inner}</blockquote>`);
      }
      continue;
    }

    // 表格
    if (line.includes('|') && i + 1 < lines.length && TABLE_DIVIDER_RE.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const header = splitTableRow(line);
      const aligns = splitTableRow(lines[i + 1]).map((c) => {
        if (/^:-+:$/.test(c)) return 'center';
        if (/^:-+$/.test(c)) return 'left';
        if (/^-+:$/.test(c)) return 'right';
        return '';
      });
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim() !== '') {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const th = header
        .map((c, idx) => `<th${aligns[idx] ? ` style="text-align:${aligns[idx]}"` : ''}>${restoreInline(renderInline(c, ctx), ctx)}</th>`)
        .join('');
      const tb = rows
        .map(
          (row) =>
            '<tr>' +
            header
              .map((_, idx) => {
                const cell = row[idx] ?? '';
                return `<td${aligns[idx] ? ` style="text-align:${aligns[idx]}"` : ''}>${restoreInline(renderInline(cell, ctx), ctx)}</td>`;
              })
              .join('') +
            '</tr>'
        )
        .join('');
      out.push(`<div class="table-wrap"><table class="table"><thead><tr>${th}</tr></thead><tbody>${tb}</tbody></table></div>`);
      continue;
    }

    // 列表
    const listMatch = line.match(LIST_RE);
    if (listMatch) {
      const parsed = parseList(lines, i, ctx);
      out.push(parsed.html);
      i = parsed.next;
      continue;
    }

    // 原文 HTML 块（到空行结束），方便嵌 iframe / video 之类
    if (HTML_BLOCK_RE.test(line) && !/^ {0,3}<(?:https?|mailto)/.test(line)) {
      const body = [];
      while (i < lines.length && lines[i].trim() !== '') {
        body.push(lines[i]);
        i++;
      }
      out.push(body.join('\n'));
      continue;
    }

    // 段落：一直收集到空行或下一个块级语法
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() !== '') {
      const next = lines[i];
      if (
        FENCE_RE.test(next) ||
        HEADING_RE.test(next) ||
        HR_RE.test(next) ||
        QUOTE_RE.test(next) ||
        LIST_RE.test(next) ||
        HTML_BLOCK_RE.test(next) ||
        (next.includes('|') && i + 1 < lines.length && TABLE_DIVIDER_RE.test(lines[i + 1]) && lines[i + 1].includes('-'))
      ) {
        break;
      }
      para.push(next);
      i++;
    }
    const standalone = para.length === 1
      ? para[0].trim().match(/^!\[([^\]]*)\]\(\s*([^\s)]+?)(?:\s+"([^"]*)")?\s*\)$/)
      : null;
    if (standalone) {
      const [, alt, src, title] = standalone;
      const caption = alt || title || '';
      out.push(
        `<figure class="figure">` +
          `<img src="${escapeAttr(src)}" alt="${escapeAttr(alt)}"` +
          (title ? ` title="${escapeAttr(title)}"` : '') +
          ' loading="lazy" decoding="async">' +
          (caption ? `<figcaption>${escapeText(caption)}</figcaption>` : '') +
          `</figure>`
      );
    } else {
      out.push(`<p>${restoreInline(renderInline(para.join('\n'), ctx), ctx)}</p>`);
    }
  }

  return out.join('\n');
}

/**
 * 解析列表：支持嵌套、松紧列表、任务列表
 * 返回 { html, next }
 */
function parseList(lines, start, ctx) {
  const first = lines[start].match(LIST_RE);
  const ordered = /^\d/.test(first[2]);
  const startNo = ordered ? parseInt(first[2], 10) : 1;
  const baseIndent = indentOf(lines[start]);
  const items = [];
  let i = start;
  let loose = false;

  while (i < lines.length) {
    const line = lines[i];

    if (line.trim() === '') {
      // 空行之后若还有属于本列表的内容，说明是「松散列表」
      let j = i;
      while (j < lines.length && lines[j].trim() === '') j++;
      if (j >= lines.length) {
        i = j;
        break;
      }
      const nextMatch = lines[j].match(LIST_RE);
      const nextIndent = indentOf(lines[j]);
      if ((nextMatch && indentOf(lines[j]) >= baseIndent) || nextIndent > baseIndent) {
        loose = true;
        i = j;
        continue;
      }
      i = j;
      break;
    }

    const m = line.match(LIST_RE);
    const indent = indentOf(line);

    if (m && indent === baseIndent) {
      // 新的一项
      const markerWidth = m[2].length + 1;
      const contentIndent = baseIndent + markerWidth;
      const itemLines = [m[3]];
      i++;
      while (i < lines.length) {
        const cur = lines[i];
        if (cur.trim() === '') {
          let j = i;
          while (j < lines.length && lines[j].trim() === '') j++;
          if (j >= lines.length) {
            i = j;
            break;
          }
          const nm = lines[j].match(LIST_RE);
          const ni = indentOf(lines[j]);
          const belongs = (nm && ni >= baseIndent) || ni >= contentIndent;
          if (!belongs) {
            i = j;
            break;
          }
          itemLines.push('');
          loose = true;
          i = j;
          continue;
        }
        const ci = indentOf(cur);
        if (ci >= contentIndent) {
          itemLines.push(cur.replace(/^[ \t]{0,40}/, (sp) => sp.slice(Math.min(sp.length, contentIndent))));
          i++;
          continue;
        }
        if (ci > baseIndent) {
          // 缩进不足但确实还在这一项里（懒续行）
          itemLines.push(cur.trimStart());
          i++;
          continue;
        }
        break;
      }
      items.push(itemLines);
      continue;
    }

    if (indent > baseIndent) {
      // 理论上不会到这里（上面的内层循环已消化），保险处理
      i++;
      continue;
    }

    break;
  }

  const tag = ordered ? 'ol' : 'ul';
  const startAttr = ordered && startNo !== 1 ? ` start="${startNo}"` : '';
  const body = items
    .map((itemLines) => {
      // 任务列表
      const taskMatch = itemLines[0].match(/^\[([ xX])\]\s+(.*)$/);
      let prefix = '';
      if (taskMatch) {
        const checked = taskMatch[1].toLowerCase() === 'x';
        prefix =
          `<input type="checkbox" disabled${checked ? ' checked' : ''} class="task-box"> `;
        itemLines = [taskMatch[2], ...itemLines.slice(1)];
      }
      let inner = parseBlocks(itemLines, ctx);
      if (!loose && inner.startsWith('<p>')) {
        // 紧凑列表不包 <p>：只脱掉第一个段落的外壳，
        // 后面的嵌套列表 / 代码块要原样保留
        const end = inner.indexOf('</p>');
        if (end !== -1) inner = inner.slice(3, end) + inner.slice(end + 4);
      }
      inner = prefix + inner;
      const cls = taskMatch ? ' class="task-item"' : '';
      return `<li${cls}>${inner}</li>`;
    })
    .join('\n');

  return { html: `<${tag}${startAttr}>\n${body}\n</${tag}>`, next: i };
}

/* ============================ 对外接口 ============================ */

/**
 * 渲染 Markdown
 * @param {string} source
 * @returns {{ html: string, toc: Array<{level:number,id:string,text:string}> }}
 */
export function renderMarkdown(source) {
  const ctx = { stash: [], headings: [], usedIds: new Set() };
  const lines = String(source).replace(/\r\n?/g, '\n').split('\n');
  const html = parseBlocks(lines, ctx);
  return { html, toc: ctx.headings };
}

/** 把 Markdown 转成纯文本（用于自动摘要 / 字数统计） */
export function markdownToPlainText(source) {
  const { html } = renderMarkdown(source);
  return decodeEntities(stripTags(html)).replace(/\s+/g, ' ').trim();
}

/** 估算阅读时长（分钟）：中文按 300 字/分，英文按 200 词/分 */
export function readingTime(source) {
  const text = markdownToPlainText(source);
  const cjk = (text.match(/[\u4e00-\u9fff]/g) || []).length;
  const words = (text.replace(/[\u4e00-\u9fff]/g, ' ').match(/[A-Za-z0-9]+/g) || []).length;
  const minutes = cjk / 300 + words / 200;
  return Math.max(1, Math.round(minutes));
}
