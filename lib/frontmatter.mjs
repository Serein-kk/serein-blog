/**
 * Front matter 解析
 * ------------------------------------------------------------------
 * 文章开头用三条横线包起来的一段配置，例如：
 *
 *   ---
 *   title: 我的第一篇文章
 *   date: 2026-01-01
 *   tags: [随笔, 教程]
 *   summary: 一句话介绍
 *   draft: false
 *   ---
 *
 * 只实现个人博客够用的子集，不引入 YAML 依赖。
 */

const FM_RE = /^\uFEFF?[\s]*---\r?\n([\s\S]*?)\r?\n---[ \t]*\r?\n?/;

/** 解析值：数组 / 布尔 / 数字 / 字符串 */
function parseValue(raw) {
  const value = raw.trim();
  if (value === '') return '';

  // [a, b, c]
  if (value.startsWith('[') && value.endsWith(']')) {
    return value
      .slice(1, -1)
      .split(',')
      .map((item) => unquote(item.trim()))
      .filter((item) => item !== '');
  }

  // 多行列表写法：
  //   tags:
  //     - 随笔
  //     - 教程
  if (value === '|' || value === '>') return value;

  if (/^(true|false)$/i.test(value)) return value.toLowerCase() === 'true';
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return unquote(value);
}

function unquote(text) {
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith("'") && text.endsWith("'"))
  ) {
    return text.slice(1, -1);
  }
  return text;
}

/**
 * @param {string} source 文件原文
 * @returns {{ data: Record<string, any>, content: string }}
 */
export function parseFrontMatter(source) {
  const text = String(source);
  const match = text.match(FM_RE);
  if (!match) return { data: {}, content: text };

  const block = match[1];
  const data = {};
  const lines = block.split(/\r?\n/);
  let currentKey = null;
  let listBuffer = null;

  for (const line of lines) {
    if (line.trim() === '' || line.trim().startsWith('#')) continue;

    // 续行列表：  - 值
    const listItem = line.match(/^\s*-\s+(.*)$/);
    if (listItem && currentKey && listBuffer) {
      listBuffer.push(unquote(listItem[1].trim()));
      continue;
    }

    const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
    if (!kv) {
      // 简易多行字符串续行
      if (currentKey && typeof data[currentKey] === 'string') {
        data[currentKey] += `\n${line.trim()}`;
      }
      continue;
    }

    // 收尾上一个列表
    if (currentKey && listBuffer) {
      data[currentKey] = listBuffer;
      listBuffer = null;
    }

    const key = kv[1];
    const rawValue = kv[2];
    currentKey = key;

    if (rawValue.trim() === '') {
      // 可能是多行列表，先占位
      listBuffer = [];
      data[key] = [];
      continue;
    }

    data[key] = parseValue(rawValue);
  }

  if (currentKey && listBuffer && listBuffer.length) {
    data[currentKey] = listBuffer;
  } else if (currentKey && Array.isArray(data[currentKey]) && data[currentKey].length === 0) {
    // 空列表：保持空数组
  }

  return { data, content: text.slice(match[0].length) };
}
