#!/usr/bin/env node
/**
 * 自检脚本
 * ------------------------------------------------------------------
 * 手写的 Markdown 解析器需要回归测试，否则改一处很容易悄悄弄坏另一处。
 *
 *   node tools/selftest.mjs            跑解析器测试
 *   node tools/selftest.mjs --dist     额外扫描 dist/ 产物是否干净
 *
 * 退出码 0 表示全部通过，1 表示有失败项。
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { renderMarkdown, markdownToPlainText, readingTime, slugify } from '../lib/markdown.mjs';
import { parseFrontMatter } from '../lib/frontmatter.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CHECK_DIST = process.argv.includes('--dist');

let passed = 0;
const failures = [];

/** 断言 HTML 里包含某段子串 */
function has(label, source, needle) {
  const { html } = renderMarkdown(source);
  if (html.includes(needle)) {
    passed++;
  } else {
    failures.push({ label, needle, html });
  }
}

/** 断言 HTML 里不包含某段子串 */
function lacks(label, source, needle) {
  const { html } = renderMarkdown(source);
  if (!html.includes(needle)) {
    passed++;
  } else {
    failures.push({ label, needle: `不应出现：${needle}`, html });
  }
}

/** 断言任意表达式为真 */
function ok(label, condition, detail = '') {
  if (condition) passed++;
  else failures.push({ label, needle: detail, html: '' });
}

/* ============================ 行内语法 ============================ */

has('粗体', '这是**重点**内容', '<strong>重点</strong>');
has('下划线粗体', '这是__重点__内容', '<strong>重点</strong>');
has('斜体', '这是*强调*内容', '<em>强调</em>');
has('删除线', '这是~~删掉~~内容', '<del>删掉</del>');
has('行内代码', '用 `const a = 1` 声明', '<code>const a = 1</code>');
has('硬换行', '第一行  \n第二行', '<br>');

// 行内代码里的 Markdown 语法不应被解析
has('代码保护链接', '写作 `[文字](网址)` 这样', '<code>[文字](网址)</code>');
lacks('代码内的链接不成链', '写作 `[文字](网址)` 这样', '<a href="网址"');

// 链接里可以嵌强调
has('链接内粗体', '[**加粗的链接**](https://example.com)', '<strong>加粗的链接</strong>');
has('外链新窗口', '[外链](https://example.com)', 'target="_blank"');
lacks('站内链接不加新窗口', '[站内](posts/a.html)', 'target="_blank"');

has('自动链接', '看 <https://example.com> 这个', '<a href="https://example.com"');
has('图片', '![说明](images/a.png)', '<img src="images/a.png" alt="说明"');

// 变量名里的下划线不应触发斜体
lacks('变量名下划线不斜体', '变量 snake_case_name 是这样的', '<em>');

/* ============================ 块级语法 ============================ */

has('一级标题', '# 标题', '<h1 id="标题">');
has('中文锚点', '# 深度优先搜索（DFS）', 'id="深度优先搜索-dfs"');
has('自定义锚点', '## 标题 {#custom}', 'id="custom"');
has('分隔线', 'a\n\n---\n\nb', '<hr>');

// 围栏代码块
has('代码块', '```js\nconst a = 1;\n```', '<code class="language-js">const a = 1;</code>');
has('代码块转义', '```\n<script>alert(1)</script>\n```', '&lt;script&gt;');
has('代码块语言标签', '```python\nprint(1)\n```', '<span class="code-lang">python</span>');
has('代码块使用 figure 外壳', '```js\nconst a = 1;\n```', '<figure class="code">');
has(
  '代码块头部两段式',
  '```python\nprint(1)\n```',
  '<figcaption class="code-head"><span class="code-lang">python</span><span>PYTHON</span></figcaption>'
);

// 四反引号包裹，内部可以安全地写三反引号
has(
  '嵌套围栏',
  '````markdown\n```js\nconst a = 1;\n```\n````',
  '<code class="language-markdown">```js\nconst a = 1;\n```</code>'
);

// 列表
has('无序列表', '- 甲\n- 乙', '<ul>');
has('有序列表', '1. 甲\n2. 乙', '<ol>');
has('有序列表起始值', '3. 甲\n4. 乙', '<ol start="3">');
has('嵌套列表', '- 甲\n  - 甲一\n- 乙', '<li>甲\n<ul>');
has('任务列表', '- [x] 做完\n- [ ] 没做', '<input type="checkbox" disabled checked');
has('任务列表未勾选', '- [ ] 没做', '<input type="checkbox" disabled class="task-box">');

// 引用与提示块
has('普通引用', '> 引用内容', '<blockquote>');
has('提示块 NOTE', '> [!NOTE]\n> 内容', '<p class="callout-label">NOTE</p>');
has('提示块 WARNING', '> [!WARNING]\n> 内容', 'callout callout--warn');
has('提示块 TIP', '> [!TIP]\n> 内容', '<p class="callout-label">TIP</p>');
lacks('未知提示块退化为引用', '> [!UNKNOWN]\n> 内容', 'callout-');

// 表格
has('表格', '| 甲 | 乙 |\n| --- | --- |\n| 1 | 2 |', '<table class="table">');
has('表格对齐', '| 甲 |\n| :---: |\n| 1 |', 'text-align:center');
has('表格转义竖线', '| 甲 |\n| --- |\n| a\\|b |', '<td>a|b</td>');

// 标题与图片
lacks('标题不带旧锚点', '## 标题', 'heading-anchor');
has('独立图片使用 figure', '![说明](images/a.png)', '<figure class="figure">');
has('独立图片保留图注', '![说明](images/a.png)', '<figcaption>说明</figcaption>');

// 原文 HTML
has('原文 HTML', '<div class="x">内容</div>', '<div class="x">内容</div>');
lacks('原文 HTML 不被转义', '<div class="x">内容</div>', '&lt;div');

/* ============================ 安全性 ============================ */

lacks('普通文本转义尖括号', '比较 a < b 和 c > d', '<b');
has('普通文本正确转义', '比较 a < b', 'a &lt; b');
lacks('链接属性不可注入', '[文字](x" onmouseover="alert(1))', 'onmouseover="alert(1)"');
has('标题转义', '# <script>x</script>', '&lt;script&gt;');

/* ============================ 其它 ============================ */

ok('slugify 中文', slugify('深度优先搜索（DFS）') === '深度优先搜索-dfs', slugify('深度优先搜索（DFS）'));
ok('slugify 英文', slugify('Hello, World!') === 'hello-world', slugify('Hello, World!'));
ok('纯文本提取', markdownToPlainText('**粗**体').includes('粗体'), markdownToPlainText('**粗**体'));
ok('阅读时长至少 1 分钟', readingTime('短') === 1, String(readingTime('短')));

// front matter
{
  const { data, content } = parseFrontMatter(
    '---\ntitle: 标题\ndate: 2026-01-02\ntags: [甲, 乙]\ndraft: false\ncount: 3\n---\n正文'
  );
  ok('front matter 标题', data.title === '标题', JSON.stringify(data));
  ok('front matter 日期', data.date === '2026-01-02', String(data.date));
  ok('front matter 数组', Array.isArray(data.tags) && data.tags.length === 2, JSON.stringify(data.tags));
  ok('front matter 布尔', data.draft === false, String(data.draft));
  ok('front matter 数字', data.count === 3, String(data.count));
  ok('front matter 正文分离', content.trim() === '正文', content);

  const multi = parseFrontMatter('---\ntags:\n  - 甲\n  - 乙\n---\n正文');
  ok('front matter 多行列表', Array.isArray(multi.data.tags) && multi.data.tags.join() === '甲,乙', JSON.stringify(multi.data.tags));

  const none = parseFrontMatter('没有 front matter 的正文');
  ok('无 front matter', Object.keys(none.data).length === 0 && none.content.startsWith('没有'), none.content);
}

/* ============================ dist 产物扫描 ============================ */

function scanDist() {
  const dist = path.join(ROOT, 'dist');
  if (!fs.existsSync(dist)) {
    console.log('  ⚠ dist/ 不存在，先运行 node build.mjs');
    return;
  }

  const files = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else files.push(full);
    }
  })(dist);

  // 只扫 HTML：.js/.css 里出现反引号和 undefined 是正常的
  // 代码块和行内代码里保留 Markdown 原文也是正常的，先挖掉再检查
  const stripCode = (html) =>
    html
      .replace(/<pre[\s\S]*?<\/pre>/g, '')
      .replace(/<code[\s\S]*?<\/code>/g, '')
      .replace(/<script[\s\S]*?<\/script>/g, '')
      .replace(/<style[\s\S]*?<\/style>/g, '');

  const rules = [
    ['占位符残留', /\u0000\d+\u0000/],
    ['未渲染的围栏代码块', /^\s*```/m],
    ['未渲染的行内代码', /`[^`\n]+`/],
    ['对象未序列化', /\[object Object\]/],
    ['值为 undefined', /(?:href|src)="undefined"/],
    ['远程字体依赖', /fonts\.(?:googleapis|gstatic)\.com/],
  ];

  let problems = 0;
  const htmlFiles = files.filter((f) => f.endsWith('.html'));

  for (const file of htmlFiles) {
    const rel = path.relative(ROOT, file).replace(/\\/g, '/');
    const text = stripCode(fs.readFileSync(file, 'utf8'));
    for (const [name, re] of rules) {
      if (re.test(text)) {
        console.log(`  ⚠ ${name} → ${rel}`);
        problems++;
      }
    }
  }

  // 检查每个页面引用的本地资源是否真实存在
  for (const file of htmlFiles) {
    const text = fs.readFileSync(file, 'utf8');
    const dir = path.dirname(file);
    for (const m of text.matchAll(/(?:href|src)="([^"]+)"/g)) {
      const url = m[1];
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) continue;
      const target = path.resolve(dir, decodeURIComponent(url.split('#')[0].split('?')[0]));
      if (!fs.existsSync(target)) {
        console.log(`  ⚠ 死链 → ${path.relative(ROOT, file).replace(/\\/g, '/')} 引用了 ${url}`);
        problems++;
      }
    }
  }

  // 检查 CSS 里的本地资源引用（字体文件的 url()）
  let cssRefs = 0;
  for (const file of files.filter((f) => f.endsWith('.css'))) {
    const text = fs.readFileSync(file, 'utf8');
    const dir = path.dirname(file);
    for (const m of text.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
      const url = m[1].trim();
      if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) continue;
      cssRefs++;
      const target = path.resolve(dir, decodeURIComponent(url.split('#')[0].split('?')[0]));
      if (!fs.existsSync(target)) {
        console.log(`  ⚠ 死链 → ${path.relative(ROOT, file).replace(/\\/g, '/')} 引用了 ${url}`);
        problems++;
      }
    }
  }

  console.log(
    problems
      ? `  ⚠ dist 扫描发现 ${problems} 处问题`
      : `  ✔ dist 扫描通过（${htmlFiles.length} 个页面，${cssRefs} 个 CSS 资源引用，链接全部可达）`
  );
  if (problems) process.exitCode = 1;
}

/* ============================ 输出结果 ============================ */

console.log('');
console.log(`  解析器测试：${passed} 项通过${failures.length ? `，${failures.length} 项失败` : ''}`);
for (const f of failures) {
  console.log('');
  console.log(`  ✗ ${f.label}`);
  console.log(`    期望：${f.needle}`);
  console.log(`    实际：${(f.html || '').slice(0, 300).replace(/\n/g, '\\n')}`);
}
if (failures.length) process.exitCode = 1;

if (CHECK_DIST) {
  console.log('');
  console.log('  dist 产物扫描：');
  scanDist();
}

console.log('');
