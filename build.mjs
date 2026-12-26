#!/usr/bin/env node
/**
 * Serein Blog 构建脚本
 * ------------------------------------------------------------------
 * 零第三方依赖。做四件事：
 *   1. 读取 site.config.json、content/essays/*.md 和 content/yasu/quotes.json
 *   2. 渲染主页、个人空间、随笔列表、随笔文章页、雅俗共赏句集、项目页和 404
 *   3. 把 assets/ 与 content/essays/ 里的图片等静态文件复制过去
 *   4. 生成完整的 dist/，可以直接双击 index.html 或丢到静态托管
 *
 *   node build.mjs                  构建
 *   node build.mjs --serve          构建后启动本地预览
 *   node build.mjs --serve --port 8080
 *   node build.mjs --serve --host 0.0.0.0   让同一局域网的设备也能访问
 */

import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseFrontMatter } from './lib/frontmatter.mjs';
import { renderMarkdown, markdownToPlainText, readingTime, slugify } from './lib/markdown.mjs';
import {
  renderHome,
  renderSpace,
  renderEssaysIndex,
  renderEssayPage,
  renderYasu,
  renderTreehole,
  renderProjects,
  renderNotFound,
} from './lib/templates.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)));
const DIST = path.join(ROOT, 'dist');
const ASSETS_DIR = path.join(ROOT, 'assets');
const ESSAYS_DIR = path.join(ROOT, 'content', 'essays');
const YASU_DIR = path.join(ROOT, 'content', 'yasu');
const QUOTES_FILE = path.join(YASU_DIR, 'quotes.json');
const CONFIG_FILE = path.join(ROOT, 'site.config.json');

/* --------------------------------------------------------------------------
   工具函数
   -------------------------------------------------------------------------- */

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`读取 ${path.relative(ROOT, file)} 失败：${error.message}`);
  }
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function normalizeDate(value) {
  const match = String(value ?? '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function normalizeTags(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean);
  }
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/[,，]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function makeSummary(data, content) {
  const manual = typeof data.summary === 'string' ? data.summary.trim() : '';
  if (manual) return manual;

  const plain = markdownToPlainText(content);
  if (!plain) return '';
  return plain.length > 92 ? `${plain.slice(0, 92).trimEnd()}…` : plain;
}

function makeSlug(data, file) {
  const raw = data.slug ? String(data.slug) : path.basename(file, path.extname(file));
  const slug = slugify(raw);
  if (!slug) {
    throw new Error(`无法为 ${path.relative(ROOT, file)} 生成文章文件名，请填写 slug 字段`);
  }
  return slug;
}

/* --------------------------------------------------------------------------
   读取文章
   -------------------------------------------------------------------------- */

function readPosts(dir, folder) {
  if (!fs.existsSync(dir)) {
    throw new Error(`找不到 content/${folder}/ 目录`);
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => path.join(dir, entry.name));

  const posts = [];
  const drafts = [];
  const slugs = new Map();

  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    const { data, content } = parseFrontMatter(source);
    const relative = path.relative(ROOT, file).replace(/\\/g, '/');
    const title = typeof data.title === 'string' ? data.title.trim() : '';

    if (data.draft === true) {
      drafts.push(relative);
      continue;
    }

    if (!title) {
      throw new Error(`${relative} 缺少 title 字段`);
    }

    const date = normalizeDate(data.date);
    if (!date) {
      throw new Error(`${relative} 的 date 字段需要写成 YYYY-MM-DD`);
    }

    const slug = makeSlug(data, file);
    if (slugs.has(slug)) {
      throw new Error(`文章网址 ${slug}.html 重复：${slugs.get(slug)} 与 ${relative}`);
    }
    slugs.set(slug, relative);

    const { html, toc } = renderMarkdown(content);
    posts.push({
      slug,
      title,
      date,
      tags: normalizeTags(data.tags),
      summary: makeSummary(data, content),
      readingMinutes: readingTime(content),
      html,
      toc,
      sourceFile: relative,
    });
  }

  posts.sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    return byDate !== 0 ? byDate : a.title.localeCompare(b.title, 'zh-CN');
  });

  return { posts, drafts, total: files.length };
}

/* --------------------------------------------------------------------------
   读取雅俗共赏句集
   -------------------------------------------------------------------------- */

function readQuotes() {
  const data = readJson(QUOTES_FILE);
  if (!Array.isArray(data.quotes)) {
    throw new Error('content/yasu/quotes.json 需要包含 quotes 数组');
  }

  return data.quotes.map((item, index) => {
    const text = typeof item?.text === 'string' ? item.text.trim() : '';
    if (!text) {
      throw new Error(`content/yasu/quotes.json 第 ${index + 1} 句缺少 text`);
    }
    return {
      text,
      author: typeof item.author === 'string' ? item.author.trim() : '',
      source: typeof item.source === 'string' ? item.source.trim() : '',
      kind: typeof item.kind === 'string' && item.kind.trim() ? item.kind.trim() : '句子',
    };
  });
}

/* --------------------------------------------------------------------------
   复制静态文件
   -------------------------------------------------------------------------- */

function copyPostAssets(source, folder) {
  const target = path.join(DIST, folder);
  ensureDir(target);

  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (entry.name.startsWith('.')) continue;
    if (entry.isFile() && entry.name.toLowerCase().endsWith('.md')) continue;
    const from = path.join(source, entry.name);
    const to = path.join(target, entry.name);
    fs.cpSync(from, to, { recursive: true });
  }
}

function copyAssets() {
  if (!fs.existsSync(ASSETS_DIR)) {
    throw new Error('找不到 assets/ 目录');
  }
  fs.cpSync(ASSETS_DIR, path.join(DIST, 'assets'), { recursive: true });
}

/* --------------------------------------------------------------------------
   构建
   -------------------------------------------------------------------------- */

function build() {
  const startedAt = Date.now();
  const site = readJson(CONFIG_FILE);

  if (!site.title) throw new Error('site.config.json 缺少 title');

  const essayResult = readPosts(ESSAYS_DIR, 'essays');
  const essays = essayResult.posts;
  const quotes = readQuotes();
  // 首页每 10 秒轮换的句子与雅俗共赏页共用同一份已规范化的数据
  site.yasuQuotes = quotes;
  const drafts = essayResult.drafts;

  if (fs.existsSync(DIST)) {
    fs.rmSync(DIST, { recursive: true, force: true });
  }
  ensureDir(DIST);

  copyAssets();
  copyPostAssets(ESSAYS_DIR, 'essays');

  // 主页
  fs.writeFileSync(path.join(DIST, 'index.html'), renderHome({ site, root: '' }));
  fs.writeFileSync(path.join(DIST, 'space.html'), renderSpace({ site, root: '' }));

  // 随笔列表
  ensureDir(path.join(DIST, 'essays'));
  fs.writeFileSync(
    path.join(DIST, 'essays', 'index.html'),
    renderEssaysIndex({ site, root: '../', essays }),
  );

  // 文章页：essays 按日期从新到旧排序
  essays.forEach((essay, index) => {
    const newer = index > 0 ? essays[index - 1] : null;
    const older = index < essays.length - 1 ? essays[index + 1] : null;
    const html = renderEssayPage({
      site,
      root: '../',
      essay,
      newer: newer ? { slug: newer.slug, title: newer.title } : null,
      older: older ? { slug: older.slug, title: older.title } : null,
    });
    fs.writeFileSync(path.join(DIST, 'essays', `${essay.slug}.html`), html);
  });

  // 雅俗共赏句集
  ensureDir(path.join(DIST, 'yasu'));
  fs.writeFileSync(
    path.join(DIST, 'yasu', 'index.html'),
    renderYasu({ site, root: '../', quotes }),
  );

  // 树洞
  fs.writeFileSync(path.join(DIST, 'treehole.html'), renderTreehole({ site, root: '' }));

  // 项目页、404
  fs.writeFileSync(path.join(DIST, 'projects.html'), renderProjects({ site, root: '' }));
  fs.writeFileSync(path.join(DIST, '404.html'), renderNotFound({ site, root: '' }));

  const elapsed = Date.now() - startedAt;
  const pageCount = 6 + essays.length; // 主页、个人空间、随笔列表、雅俗共赏句集、树洞、项目页 + 随笔文章页（404 另算）

  console.log('');
  console.log(`  ✔ 构建完成：${essays.length} 篇随笔，${quotes.length} 句雅俗共赏，${pageCount} 个页面 + 404`);
  if (drafts.length) {
    console.log(`  ℹ 跳过草稿 ${drafts.length} 篇`);
    for (const draft of drafts) console.log(`    - ${draft}`);
  }
  console.log(`  → dist/（耗时 ${elapsed} ms）`);
  console.log('');
}

/* --------------------------------------------------------------------------
   本地预览服务器
   -------------------------------------------------------------------------- */

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.woff2': 'font/woff2',
};

function resolveTarget(pathname) {
  let relative = pathname.replace(/^\/+/, '');
  if (!relative) relative = 'index.html';
  if (relative.endsWith('/')) relative += 'index.html';

  const base = path.resolve(DIST, relative);
  if (base !== DIST && !base.startsWith(DIST + path.sep)) return null;

  const candidates = [base];
  if (!path.extname(base)) {
    candidates.push(`${base}.html`, path.join(base, 'index.html'));
  }

  for (const candidate of candidates) {
    const resolved = path.resolve(candidate);
    if (resolved !== DIST && !resolved.startsWith(DIST + path.sep)) continue;
    if (fs.existsSync(resolved) && fs.statSync(resolved).isFile()) return resolved;
  }
  return null;
}

function createServer() {
  return http.createServer((req, res) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
      res.end('Method Not Allowed');
      return;
    }

    let pathname;
    try {
      pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (pathname.includes('\0')) {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    let file = resolveTarget(pathname);
    let status = 200;

    if (!file) {
      file = path.join(DIST, '404.html');
      status = 404;
      if (!fs.existsSync(file)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 Not Found');
        return;
      }
    }

    const ext = path.extname(file).toLowerCase();
    const headers = {
      'Content-Type': MIME[ext] || 'application/octet-stream',
      'Cache-Control': 'no-store',
    };

    fs.readFile(file, (error, buffer) => {
      if (error) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Internal Server Error');
        return;
      }
      res.writeHead(status, { ...headers, 'Content-Length': buffer.length });
      res.end(req.method === 'HEAD' ? undefined : buffer);
    });
  });
}

function startServer(port, host) {
  const server = createServer();

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`\n  端口 ${port} 已被占用，换一个试试：node build.mjs --serve --port ${port + 1}\n`);
    } else {
      console.error(`\n  本地预览启动失败：${error.message}\n`);
    }
    process.exitCode = 1;
  });

  server.listen(port, host, () => {
    const shownHost = host === '0.0.0.0' || host === '::' ? 'localhost' : host;
    console.log(`  本地预览：http://${shownHost}:${port}/`);
    if (host === '0.0.0.0' || host === '::') {
      console.log('  同一局域网的设备也可以用这台电脑的 IP 访问。');
    }
    console.log('  按 Ctrl + C 停止。\n');
  });
}

/* --------------------------------------------------------------------------
   入口
   -------------------------------------------------------------------------- */

const args = process.argv.slice(2);

function getOption(name, fallback) {
  const withEquals = args.find((arg) => arg.startsWith(`${name}=`));
  if (withEquals) return withEquals.slice(name.length + 1);
  const index = args.indexOf(name);
  if (index !== -1 && index + 1 < args.length) return args[index + 1];
  return fallback;
}

try {
  build();

  if (args.includes('--serve') || args.includes('-s')) {
    const port = Number(getOption('--port', '4173'));
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error('--port 需要一个 1 到 65535 之间的整数');
    }
    const host = getOption('--host', '127.0.0.1');
    startServer(port, host);
  }
} catch (error) {
  console.error(`\n  ✗ 构建失败：${error.message}\n`);
  process.exit(1);
}
