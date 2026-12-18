# EVL 双语精学

[打开网站](https://tomhunts.github.io/EVL/)

## 从任意电脑添加课程

1. 取 YouTube 链接中 watch?v= 后的 11 位视频 ID。短链接、shorts、live 和 embed 使用路径中的视频 ID，忽略时间参数。
2. 在 videos 下创建与 ID 同名的文件夹，放入 build.py 生成的两个文件。以 Dying Is Complicated 为例：
   - videos/fEjvSbI_PT4/fEjvSbI_PT4.en-zh.srt
   - videos/fEjvSbI_PT4/fEjvSbI_PT4.videolab.json
3. 编辑根目录 videos.json，在数组中加入带双引号的完整链接。各链接用英文逗号分隔，最后一项后不加逗号。清单顺序就是展示顺序。
4. 提交到 main。等待 Pages 部署完成，再刷新网站。更新已有课程只需替换相应文件。

字幕使用 UTF-8 编码，英文在上，中文在下。时间和双语原文来自 SRT，标题、精讲和词汇来自 videolab/1 课程包。两份文件条数及英文必须一致。保留原有内置课程。网页手动导入只保存在当前浏览器，同 ID 仓库课程刷新后优先。

仓库公开，请只提交允许公开的内容。
