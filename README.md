# EVL 双语视频库

[打开网站](https://tomhunts.github.io/EVL/)

首页提供每日 30 秒精听、编辑精选和最新收录。课程库按主题、建议难度、时长和年份筛选，每页最多 12 条。时长取最后一条字幕结束时间，年份取 publishedAt。新课可在资料对象中指定 difficulty（建议难度）、featured（是否精选）和 dailyCue（每日试听的起始字幕序号，从 1 开始）。每日片段按本地日期轮换，建议选择完整的自然段。

「我的学习」包含最近学习、收藏课程、收藏句子、生词本及本地课程。当前句、收藏及字幕语言选择保存在当前站点的浏览器本地存储中，清除站点数据后不会保留。长课按字幕停顿和句末标点自动分成约 5 分钟的练习单元，菜单可以直接跳转。手机竖屏可切换逐字稿、逐句精讲、理解自测。

## 在 Dot 中生成逐句精讲

### 首次使用

本仓库保存了 [videolab-course 技能原文](skills/videolab-course/SKILL.md) 和 [生成脚本](skills/videolab-course/scripts/build.py)。已有该技能可直接开始。换电脑时，下载仓库并解压，在 Dot 中打开 EVL 文件夹，确认本机有 Python 3。无需安装第三方 Python 包。

如果 Dot 没有识别技能，在对话中先发送下面这句话。无法访问项目目录时，直接附上上面两个文件。

> 请先阅读 skills/videolab-course/SKILL.md，使用同目录下的 scripts/build.py，按第 1 至 4 步生成课程。跳过第 5 步，EVL 的发布流程见本项目 README。

### 每次制作新课

1. 在 Dot 的 EVL 项目中新建对话，附上英文原版 `.srt` 或 `.vtt` 字幕。准备同一视频的 YouTube 链接和标题，无需上传视频。
2. 复制下面的提示词，替换尖括号里的内容后发送。

```text
用 $videolab-course 为 EVL 制作逐句精讲，只执行技能第 1 至 4 步。
视频链接 <YouTube 链接>
标题 <视频原题>
英文字幕见附件。请先通读全文，保留英文、顺序和毫秒时间轴。
按雅思 5.5 到 7 分的难度逐条写自然中文翻译、句意和语法讲解，
从原句选出重点表达，给出语境义和新例句。长视频分批完成后合并。
用脚本生成 .videolab.json 和 .en-zh.srt，核对条数和时间轴，
抽查开头、中间、结尾及跨句翻译，告诉我文件位置和检查结果。
不要修改 courses.js，也先不要发布。
```

3. 检查 Dot 交付的两个文件。打开 `<视频ID>.en-zh.srt`，确认每段英文在上、中文在下。打开 `<视频ID>.videolab.json`，确认 `videoId` 对应链接，且每条 `cues` 都有译文、精讲和词汇例句。脚本负责解析字幕、校验和打包，翻译与讲解由 Dot 撰写。
4. 需要公开时，在同一对话补充下方资料。如果只想保存课程，保留两个文件即可。

```text
请按 EVL 的 README 发布刚生成的课程。频道 <频道名>，中文标题 <译名>，
分类 <分类>，根据课程实际内容选择 build_site.py 的 GROUPS 中的一个专题写入 subject，视频发布日期 <YYYY-MM-DD>。
基于 tomhunts/EVL 最新 main，把两个成品和 metadata.json 放进对应的
videos/<视频ID>/，按视频 ID 更新 videos.json，保留其他课程。
新课用当前上传时间，旧课保留首次上传时间。执行 python3 build_site.py 和 python3 check_site.py，检查后将 index.html、courses/、sitemap.xml 与课程文件一起提交并推送到 main。
请返回提交链接，并说明网站是否已验证。
```

**发布检查**　原技能第 5 步针对旧版 VideoLab 2。EVL 使用下方的文件目录和课程索引。若 Dot 没有仓库写入权限，可按下节手动上传。Pages 更新后，打开[网站](https://tomhunts.github.io/EVL/)，在「课程库」找到新课，点击逐字稿中的不同句子，检查「逐句精讲」和播放时间是否对应。

## 从另一台电脑上传

1. 从 YouTube 的 watch?v= 参数或短链接路径取得 11 位 ID。以 fEjvSbI_PT4 为例，在 videos/fEjvSbI_PT4/ 放入三个 UTF-8 文件。
   - fEjvSbI_PT4.en-zh.srt 双语字幕，先英文后中文
   - fEjvSbI_PT4.videolab.json 精讲课程包，使用 videolab/1 格式，条数及英文与字幕一致
   - metadata.json 视频资料，复制下方示例后修改
2. 在根目录 videos.json 数组中加入同一个资料对象，以英文逗号分隔。也可以只加入带双引号的视频链接，网站将读取该目录下的 metadata.json。完整对象优先，避免两处资料不一致时请仅维护链接或同步修改。
3. 按下方说明生成并检查静态页面，连同课程文件一起提交到 main，等待 Pages 发布。更新字幕不需要改变首次上传时间。仅上传文件而不登记链接不会出现在首页。

## metadata.json 示例

```json
{
  "url": "https://www.youtube.com/watch?v=fEjvSbI_PT4",
  "titleEn": "Dying Is Complicated",
  "titleZh": "死亡的过程有多复杂？",
  "publisher": "Kurzgesagt – In a Nutshell",
  "category": "生命科学",
  "publishedAt": "2026-11-10",
  "uploadedAt": "2026-12-18T16:51:12+08:00"
}
```

titleEn 和 titleZh 为英文原题及中文译名。publisher 为频道名，category 为视频类型，如生命科学、科技访谈、历史文化。publishedAt 为原视频发布日期，uploadedAt 为课程首次上传时间，请填写含时区的日期时间。仓库公开，请只上传可公开的内容。

## 生成和检查 SEO 页面

在项目根目录运行以下命令（Python 3.9+，无需安装依赖）。

```sh
python3 build_site.py
python3 check_site.py
```

编辑首页请修改 `templates/home.tmpl`，生成的 `index.html` 会被覆盖。课程可在资料对象中增加 summary、seoTitle、seoDescription。每门课以 YouTube ID 为固定地址，修改标题不会改变网址。下架时同时移除对应的 courses/<视频ID>/index.html，检查脚本会报告遗留页面。仅本地导入的课程不会公开。

发布时同时包含生成文件、脚本、模板及对应的 JS、CSS。保持 .nojekyll。通过 Start.command 本地预览。线上核对 /EVL/sitemap.xml、/EVL/courses/ 及课程详情页后，在 Google Search Console 使用网址前缀 https://tomhunts.github.io/EVL/ 。模板已包含 Google 提供的 HTML 标记，发布后选择 HTML 标记完成验证，在站点地图中提交 sitemap.xml。


## 公开课分类与检查

历史课程以 topics.json 里的 YouTube ID 对应专题。新课将 subject 写入 videos.json 中的课程对象，若清单只登记链接则写入 metadata.json。保留 category 用于原分类名搜索。一级主题由专题自动确定。可选专题见 build_site.py 中的 GROUPS。未指定有效专题或存在未登记目录时，构建将报告具体课程并停止。不要把待发布素材放在公开 videos 目录。

difficulty 可人工指定。缺少评级时，先采用已有编辑建议，否则按英文每分钟词数和长词比例估算 B1/B2/C1，仅作选课参考。dailyCue 缺省从第一句开始，设置 null 可排除非逐字稿等不适合试听的内容。课程变更后重新生成并检查所有页面。
