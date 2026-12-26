# Serein_kk 的个人博客

一个零第三方依赖的静态博客，用 Serein Studio 设计系统搭起来，目前有七个部分：

- **主页**：只有一屏，没有页头页脚，右上角是可拖动的主题拉绳（点击或向下拉过阈值切换主题），左上角是本地时间与天气组件（天气按访客 IP 粗略定位后从 Open-Meteo 获取，需要联网；拿不到时显示「天气不可用」），主题切换下方是音乐卡片（点击播放本地 MP3，内置 5 首可切换曲目；点「选歌」弹出封面与曲目列表，选中即播放，不会自动播放；手机上在右下角；卡片可按住封面、标题等非按钮区域拖动，位置会按浏览器记住，跨页面和刷新后保留；没有设置 `src` 的曲目会回退到浏览器生成的轻音乐）。中间是圆形头像，鼠标移上去（或键盘聚焦；触屏与窄屏常驻显示）会在头像右侧浮现呈扇形排开的「随笔」「项目」「雅俗共赏」「树洞」「+」五颗小球，点击头像进入个人空间；头像下方每 10 秒随机换一句雅俗共赏的句子，句子会散成蒸汽粒子再聚成下一句（首句由服务端渲染，禁用 JS 与减少动态效果时退回静态文字）
- **个人空间**：头像、名字、状态、三条近况、「关于我」和联系方式（社交账号、邮箱、GitHub；微信、QQ 可扫码或复制账号，抖音、B站、小红书可直接打开主页，邮箱可写邮件）；右侧有一棵秋色小树，会随天气（晴、云、雨、雪、雾、雷暴）和明暗主题改变外观，平时轻轻摇摆、从树冠里飘落小片树叶；点一下会摇晃掉叶，按住树体可以拖动（地面固定不动），窄屏自动隐藏
- **随笔**：按年份分组的文章列表，以及支持侧边目录、提示块、表格、代码复制的阅读页
- **雅俗共赏**：名言与诗词句集，不需要写文章，也没有单独的文章页；内容放在 `content/yasu/quotes.json`，页面上以卡片展示；首页头像下方每 10 秒会以蒸汽粒子形式随机轮换其中一句
- **树洞**：单页留言区，只放评论区，不放文章；评论由 Utterances 托管，数据保存在 GitHub 仓库的 Issues 里，访客需要用 GitHub 登录后留言
- **项目**：项目清单和「Serein Design System」的详细案例
- **404**：一个轻量的兜底页

站内页面切换使用无刷新外壳：页头、页脚和音乐播放器常驻，切换时只替换正文。播放中的音乐在首页、随笔、雅俗共赏、树洞、项目、个人空间等页面之间不会中断，音乐卡片在未拖动时首页位于右上角、进入内页后移到右下角；拖动后停留在放置的位置；浏览器前进/后退也走同一套外壳。直接打开任意内页、禁用 JS 或外壳加载失败时，仍会退回普通的多页跳转。

外观基于 `serein-design-system` 的 Serein Studio v2.5：亮色、暗色两套主题共用同一组变量。博客在 `assets/blog.css` 顶部覆盖了一套米色纸感 + 墨色主题，页面底色与顶栏叠加纸纹（亮色 `paper-texture.svg`、暗色 `paper-texture-dark.svg`），标题与长文阅读使用思源宋体，界面文字使用思源黑体。字体来自 Fontsource 可变字体并随站点本地打包，不依赖外部字体服务，离线也能正常显示。

## 快速开始

需要 Node.js 18 以上，不需要 `npm install`。

```bash
# 构建，生成 dist/
node build.mjs

# 构建并启动本地预览（默认 http://127.0.0.1:4173/）
node build.mjs --serve

# 指定端口
node build.mjs --serve --port 8080

# 同一局域网的设备也能访问（用这台电脑的 IP 打开）
node build.mjs --serve --host 0.0.0.0
```

也可以在项目目录里用 `npm run build`、`npm run preview`、`npm test`，同样不需要安装依赖。

改完文章后重新运行 `node build.mjs --serve` 即可。预览地址关了之后，`dist/index.html` 也可以直接双击打开。

## 写一篇随笔

在 `content/essays/` 下新建 `whatever.md`：

```markdown
---
title: 文章标题
date: 2026-12-19
slug: my-slug
tags: [随笔, 建站]
summary: 列表和主页显示的一句话简介，不写会自动截取正文开头。
---

正文从这里开始。
```

- `title` 和 `date` 必填，日期写成 `YYYY-MM-DD`。
- `slug` 可省略，默认用文件名；它就是文章网址，例如 `essays/my-slug.html`。
- `draft: true` 的文章不会进入构建结果。
- 支持的 Markdown 写法见站内的《Markdown 速查》`content/essays/markdown-cheatsheet.md`。
- 提示块写成 `> [!NOTE]`、`> [!TIP]`、`> [!IMPORTANT]`、`> [!WARNING]`、`> [!CAUTION]`，会渲染成 Serein Studio 的提示块样式。
### 图片

图片和文章放在一起，放到 `content/essays/images/`，构建时会复制到 `dist/essays/images/`。文章里直接写：

```markdown
![说明](images/picture.png)
```

单独一行的图片会渲染成带说明文字的插图块。文件名尽量不要用空格和中文。

## 改雅俗共赏的句子

编辑 `content/yasu/quotes.json`，`quotes` 是一个句子列表，每项格式：

```json
{
  "text": "此心安处是吾乡。",
  "author": "苏轼",
  "source": "《定风波·南海归赠王定国侍人寓娘》",
  "kind": "诗词"
}
```

- `text` 必填；`author` / `source` 可留空；`kind` 填 `诗词` 或 `名言`。
- 改完重新构建即可；不需要写 Markdown 文章，也不会生成单独的详情页。
- 也可以在 Pages CMS 左侧打开「雅俗共赏句子」，在那里增删、拖动排序并修改作者、出处、类型，保存后会写回同一个 `content/yasu/quotes.json`。

## 树洞留言

树洞页在 `treehole.html`，页面只有标题和评论区，不放文章。评论由 [Utterances](https://utteranc.es/) 托管，数据保存在 GitHub 仓库的 Issues 里；评论按页面路径（`pathname`）自动关联同一个 Issue。

- 首次使用要先在仓库安装 Utterances app：<https://github.com/apps/utterances>，授权 `Serein-kk/serein-blog`。没安装时评论框仍会显示，但无法真正提交评论。
- 访客留言需要登录 GitHub；这是静态站托管评论的登录方式，不是博客自己的账号系统。
- 评论配置在 `site.config.json` 的 `comments` 字段：

```json
{
  "provider": "utterances",
  "repo": "Serein-kk/serein-blog",
  "issueTerm": "pathname"
}
```

## 改站点信息

站点名称、导航、主页文案、项目列表都在 `site.config.json`：

- `theme`：默认主题，`light`（亮色，当前）或 `dark`（暗色）；右上角的按钮可以随时切换，选择会保存在浏览器里
- `brandIcon`：左上角品牌方块里的两个字符
- `music`：全站常驻的音乐卡片（`title`、`artist` 作兜底，`playlist` 为可切换曲目列表，每项有 `title`、`artist`、`src`、`preset`；`src` 指向本地音频（如 `assets/audio/if-only.mp3`），播放时使用浏览器原生 `<audio>`；不写 `src` 会回退到按 `preset` 由 Web Audio 生成的轻音乐，当前 5 首 MP3 放在 `assets/audio/`，没有自动播放；站内换页时播放不中断，内页音乐卡片显示在右下角）
- `avatar`：主页与个人空间共用的头像路径，默认 `assets/avatar.svg`
- `comments`：树洞评论区配置（`provider`、`repo`、`issueTerm`；`provider: "utterances"` 时才加载评论）
- `nav` / `navCta`：桌面导航和移动端主按钮；当前 `navCta` 指向个人空间 `space.html`
- `space`：个人空间页文案（`eyebrow`、`title`、`lead`、`status`、`note`、`pull`、`paragraphs`、`meta`）
- `space.contacts`：个人空间联系方式区块（`index`、`title`、`note`、`socialLabel`、`emailLabel`、`social`、`email`、`github`）；社交与邮箱每条有 `tag`、`label`、`value`，可选 `href`（有 `href` 的条目整行为链接，显示“打开主页/写邮件”，不再显示复制或二维码）；没有 `href` 时显示复制按钮，社交项若再加 `qr`（如 `assets/qr/wechat.png`）和 `qrNote`，还会显示“二维码”按钮并弹出对应二维码；删掉整个字段就不显示该区块
- `projects`：项目列表，`featured` 用于项目页的精选计数，项目清单始终显示全部项目
- `caseStudy`：项目页的详细案例，不需要可以删掉这个字段

## 目录结构

```text
serein-blog/
├─ content/
│  ├─ essays/          随笔（.md）和图片（images/）
│  └─ yasu/            雅俗共赏句集（quotes.json）
├─ assets/
│  ├─ serein.css       设计系统共用样式（来自 serein-design-system）
│  ├─ blog.css         博客页面级样式
│  ├─ paper-texture.svg       亮色纸纹平铺图
│  ├─ paper-texture-dark.svg  暗色纸纹平铺图
│  ├─ serein.js        主题切换、移动菜单、代码复制、目录高亮
│  ├─ blog.js          首页动效、时间/天气、全站音乐播放与选歌弹层、个人空间复制按钮与二维码弹层、树洞评论加载、「+」小球提示、无刷新站内导航
│  ├─ audio/           首页音乐 MP3（如果呢、还是会想你、我只能离开、把回忆拼好给你、罗生门）
│  ├─ fonts/           Fontsource 本地字体（fonts.css、文件与许可证）
│  ├─ qr/              社交平台二维码（wechat/qq.png，仅没有主页链接的账号）
│  ├─ avatar.svg       主页与个人空间头像
│  └─ favicon.svg      浏览器小图标
├─ lib/
│  ├─ frontmatter.mjs  读取文章头部
│  ├─ markdown.mjs     Markdown 渲染（自己实现，无依赖）
│  └─ templates.mjs    页面骨架和组件
├─ tools/
│  └─ selftest.mjs     解析器自测 + 构建产物检查
├─ build.mjs           构建、复制静态文件、本地预览
├─ site.config.json    站点配置
└─ dist/               构建结果（自动生成，可整个删除）
```

## 检查

```bash
node build.mjs
node tools/selftest.mjs --dist
```

自测会检查解析器行为、外部字体依赖、`dist/` 里 CSS 引用的字体文件，以及页面中是否有未渲染的 Markdown、占位符残留和死链。

## 部署

已部署到 GitHub Pages：

- 仓库：https://github.com/Serein-kk/serein-blog
- 线上地址：https://serein-kk.github.io/serein-blog/

推送到 `main` 分支后，`.github/workflows/pages.yml` 会自动构建、跑自测并发布 `dist/`。首次使用或 fork 后需在仓库的 Settings → Pages 把 Source 设为 GitHub Actions。

### 不用数据库在线改内容

直接在 GitHub 仓库网页打开要改的文件，点右上角铅笔图标编辑并 Commit changes，等 Actions 跑完（约 1 分钟）网站就会更新；也可以在仓库页面按 `.` 打开 github.dev 编辑。常用位置：

- 文章：`content/essays/*.md`
- 雅俗共赏句子：`content/yasu/quotes.json`
- 站点配置：`site.config.json`
- 页面样式：`assets/blog.css`

`dist/` 是生成结果，不需要手动改，也不要提交到仓库。所有站内链接和资源都是相对路径，放在子目录（例如 `用户名.github.io/blog/`）里也能正常显示。

`dist/` 会带上本地字体文件（约 11 MB）与首页音乐文件（约 20 MB），部署时请一起上传；页面本身不会请求外部字体服务。

如果托管平台支持构建命令，可以填：

- 构建命令：`node build.mjs`
- 输出目录：`dist`

## 设计规范

博客遵循工作区里的 `serein-design-system`（Serein Studio v2.5，MIT）。改版式前先读它的品牌 DNA、设计变量和对应场景文件；颜色只用 CSS 变量，组件样式直接复用，页面特有的布局放在 `assets/blog.css`。

- `assets/serein.css`：来自 `serein-design-system/assets/serein.css`，不要在这里写博客专属样式；升级设计系统时整体覆盖
- `assets/blog.css`：顶部覆盖米色纸感主题与思源宋体阅读排版，其余放博客独有的小样式（单屏头像主页与五颗小球、首页右侧音乐卡片与内页右下角音乐卡片、个人空间页与联系方式卡、二维码弹层、树洞评论区、当前导航项、标签行、无目录文章的排版）
- `assets/serein.js`：来自 `serein-design-system/assets/serein.js`，负责主题切换、移动菜单、代码复制和目录高亮
- `assets/fonts/`：来自 `serein-design-system/assets/fonts/`（Fontsource 可变字体，OFL 许可），整体复制，不要只挑单个 woff2 文件
- `assets/blog.js`：博客独有的交互（首页光标轨迹光痕、左上角时间与天气、首页随机句蒸汽粒子、个人空间秋色天气小树与交互、全站常驻音乐播放、选歌弹层与卡片拖动、个人空间联系方式复制与二维码弹层、树洞评论加载与主题重载、「+」小球提示、站内无刷新导航与换页后的页面初始化），不属于设计系统
- 页面模板开头保留 `<!-- Serein Studio (MIT) · © 2026 Serein_kk -->`；`lib/templates.mjs` 的 `layout()` 里统一输出

主题变量可以通过 `data-theme` 切换，亮色是 `light`，暗色是 `dark`。要改主色或字体，改 `assets/blog.css` 顶部的 `:root` / `[data-theme="dark"]` 覆盖块，不要在各个页面里写死颜色，也不要破坏同步来的设计系统文件。
