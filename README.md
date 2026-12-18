# EVL 双语视频库

[打开网站](https://tomhunts.github.io/EVL/)

首页只列出 videos.json 登记的课程，按 uploadedAt 从新到旧排列，每页最多 9 条。年份筛选使用 publishedAt。本地导入的课程只在对应浏览器的「本地课程」中显示。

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
