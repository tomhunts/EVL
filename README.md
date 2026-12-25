# EVL 双语视频库

[打开网站](https://tomhunts.github.io/EVL/)

首页提供每日 30 秒精听、编辑精选和最新收录。课程库按主题、建议难度、时长和年份筛选，每页最多 12 条。时长取最后一条字幕结束时间，年份取 publishedAt。新课可在资料对象中指定 difficulty（建议难度）、featured（是否精选）和 dailyCue（每日试听的起始字幕序号，从 1 开始）。每日片段按本地日期轮换，建议选择完整的自然段。

「我的学习」包含最近学习、收藏课程、收藏句子、生词本及本地课程。当前句、收藏及字幕语言选择保存在当前站点的浏览器本地存储中，清除站点数据后不会保留。长课按字幕停顿和句末标点自动分成约 5 分钟的练习单元，菜单可以直接跳转。手机竖屏可切换逐字稿、逐句精讲、理解自测。

## 在 Dot 中生成逐句精讲

以 [videolab-course Skill](skills/videolab-course/SKILL.md) 的 1–7 步为准。Skill 和配套脚本都保存在仓库；换环境后重新克隆最新 `main` 即可，无须依赖旧电脑。生成/校验脚本只需 Python 3.9+ 标准库；要从允许处理的原始口述音频转录，按 Skill 第 2 步在私有工作区建立虚拟环境并安装 [requirements.txt](skills/videolab-course/requirements.txt)。

- **仅制作：** 提供 YouTube 链接及已有英文 SRT/VTT（如果有），说“用 videolab-course 制作课程，不发布”。按第 1–5 步交付双语 SRT 和精讲 JSON，英文与毫秒级时间轴使用已确认来源。
- **制作并发布：** 说“把这个 YouTube 链接发布到 EVL”。在允许获取音频时优先 M4A、MP3 备用；沿用 medium / CPU int8 / beam_size=5 英文 ASR；按视频 ID 记录断点并备份到获授权的私有持久存储。执行第 1–7 步，生成三份课程文件、同步索引、构建、校验、提交和上线验收。
- **复校旧课：** 明确指定视频 ID 和复校范围；保留首次上传时间、既有分类与无关字段，不把机器识别声称为人工原音核验。

发布前必须确认云端 Git HTTPS 凭据、远端 `main` 及本地改动范围。没有写入权限时先完成私有成果并报告，不声称上线。提交前运行 `python3 build_site.py`、`python3 check_site.py --strict-course <ID>`、`git diff --check`。只提交必要课程文件、索引和生成页面，再执行 `git push origin main`。用 `git ls-remote origin refs/heads/main` 核对远端，并用 `python3 skills/videolab-course/scripts/verify_online.py <ID>` 比较线上课程文件与远端主分支的 SHA-256；最后检查浏览器字幕和精讲交互。Pages 未完成明确写“待部署”，保留私有中间材料至确认上线。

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
  "uploadedAt": "2026-12-18T16:51:12+08:00",
  "subject": "人体与健康",
  "cueCount": 176
}
```

titleEn 和 titleZh 为英文原题及中文译名。publisher 为频道名，category 为视频类型，如生命科学、科技访谈、历史文化。publishedAt 为原视频发布日期，uploadedAt 为课程首次发布提交时间，请填写含时区的日期时间；部署完成时间另记。cueCount 必须与两份课程文件实际条数一致；新课必须写有效 subject 并同步到索引。仓库公开，请只上传可公开的内容。

## 生成和检查 SEO 页面

在项目根目录运行以下命令（Python 3.9+，无需安装依赖）。

```sh
python3 build_site.py
python3 check_site.py --strict-course <ID>
git diff --check
```

编辑首页请修改 `templates/home.tmpl`，生成的 `index.html` 会被覆盖。课程可在资料对象中增加 summary、seoTitle、seoDescription。每门课以 YouTube ID 为固定地址，修改标题不会改变网址。下架时同时移除对应的 courses/<视频ID>/index.html，检查脚本会报告遗留页面。仅本地导入的课程不会公开。

发布时同时包含生成文件、脚本、模板及对应的 JS、CSS。保持 .nojekyll。在仓库根目录通过 `python3 -m http.server 8000` 本地预览。线上核对 /EVL/sitemap.xml、/EVL/courses/ 及课程详情页后，在 Google Search Console 使用网址前缀 https://tomhunts.github.io/EVL/ 。模板已包含 Google 提供的 HTML 标记，发布后选择 HTML 标记完成验证，在站点地图中提交 sitemap.xml。


## 公开课分类与检查

历史课程以 topics.json 里的 YouTube ID 对应专题。新课将 subject 写入 videos.json 中的课程对象，若清单只登记链接则写入 metadata.json。保留 category 用于原分类名搜索。一级主题由专题自动确定。可选专题见 build_site.py 中的 GROUPS。未指定有效专题或存在未登记目录时，构建将报告具体课程并停止。不要把待发布素材放在公开 videos 目录。

difficulty 可人工指定。缺少评级时，先采用已有编辑建议，否则按英文每分钟词数和长词比例估算 B1/B2/C1，仅作选课参考。dailyCue 缺省从第一句开始，设置 null 可排除非逐字稿等不适合试听的内容。课程变更后重新生成并检查所有页面。
