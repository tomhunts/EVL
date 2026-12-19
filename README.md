# EVL 双语视频库

[打开网站](https://tomhunts.github.io/EVL/)

首页只列出 videos.json 登记的课程，按 uploadedAt 从新到旧排列，每页最多 9 条。年份筛选使用 publishedAt。本地导入的课程只在对应浏览器的「本地课程」中显示。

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
分类 <分类>，视频发布日期 <YYYY-MM-DD>。
基于 tomhunts/EVL 最新 main，把两个成品和 metadata.json 放进对应的
videos/<视频ID>/，按视频 ID 更新 videos.json，保留其他课程。
新课用当前上传时间，旧课保留首次上传时间。检查后提交并推送到 main。
请返回提交链接，并说明网站是否已验证。
```

**发布检查**　原技能第 5 步针对旧版 VideoLab 2。EVL 使用下方的文件目录和课程索引。若 Dot 没有仓库写入权限，可按下节手动上传。Pages 更新后，打开[网站](https://tomhunts.github.io/EVL/)，在「公开课程」找到新课，点击逐字稿中的不同句子，检查「逐句精讲」和播放时间是否对应。

## 从另一台电脑上传

1. 从 YouTube 的 watch?v= 参数或短链接路径取得 11 位 ID。以 fEjvSbI_PT4 为例，在 videos/fEjvSbI_PT4/ 放入三个 UTF-8 文件。
   - fEjvSbI_PT4.en-zh.srt 双语字幕，先英文后中文
   - fEjvSbI_PT4.videolab.json 精讲课程包，使用 videolab/1 格式，条数及英文与字幕一致
   - metadata.json 视频资料，复制下方示例后修改
2. 在根目录 videos.json 数组中加入同一个资料对象，以英文逗号分隔。也可以只加入带双引号的视频链接，网站将读取该目录下的 metadata.json。完整对象优先，避免两处资料不一致时请仅维护链接或同步修改。
3. 提交到 main，等待 Pages 发布。更新字幕不需要改变首次上传时间。仅上传文件而不登记链接不会出现在首页。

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
