# ContextLite · 本地上下文精简工具

[English](README.md) · [下载最新版](https://github.com/xing58947-lgtm/ContextLite/releases/latest) · [观看 16 秒操作演示](https://raw.githubusercontent.com/xing58947-lgtm/ContextLite/main/docs/demo.mp4) · [MIT 开源协议](LICENSE)

从项目里挑出本次提问需要的代码，遮盖常见敏感值，检查哪些文件能放进预算，再复制给 AI。

![内置示例的操作演示](docs/demo.gif)

## 先跑一次示例

1. Windows x64 用户解压后双击 ContextLite.exe。也可以直接用新版 Edge 或 Chrome 打开 ContextLite.html。源码包需要先构建。
2. 点「载入示例」。示例预算为 800，关键词会优先保留 src 和 README。日志整份放不下，左侧标出「超预算」。点 8K 观察它重新加入。
3. 切换「提取代码结构」，看看哪些函数体被省略。再切到 XML，检查最终文本。
4. 打开自己的项目文件夹，或粘贴日志。打开文件夹和拖入会替换工作区。「添加文件」和「粘贴文本」可以追加。导入真实文件时会清掉示例内容、预算与示例关键词。
5. 可按目录或单个文件取消勾选，追加内容时会保留排除项。查看高亮、路径、超预算文件及完整正文，再复制或导出。长预览底部可继续查看，复制和导出始终包含整个结果。

## 界面预览

| 脱敏预览 | 中文深色模式 |
| --- | --- |
| [![脱敏高亮](docs/masking.png)](docs/masking.png) | [![中文界面](docs/chinese.png)](docs/chinese.png) |

示例的 742 个原文 Token 最终导出了 147 个。优先文件加上格式开销后，整份日志已放不下，因此被跳过。这组数字只说明本例的取舍。

## 统计说明

- 原文为已选文件的正文总量，包含超预算文件，不计被过滤、未选中的内容。脱敏命中按已选文件和路径中的占位符出现次数计算。
- 导出量以 o200k_base 对完整导出文本分词，包含分隔符和路径。实际聊天的系统提示、对话历史、模型输出和工具调用另计。不能据此推算所有 AI 的扣费或额度。
- 关键词以空格分隔。每个词命中路径得 10 分，否则命中正文得 1 分。同分按路径排序，整份放不下就跳过，继续尝试下一份。预算按最终输出复核。
- 结构模式支持 Python、JavaScript、TypeScript 的常见声明。没有识别到声明时退回精简空白模式。代码结构会丢失实现细节，排查具体错误时建议保留相关文件全文。

## 文件和隐私

接受常见 UTF-8 代码、文本、日志和配置。单文件最多 1 MiB，读取合计最多 12 MiB、1,500 项，已加载的忽略规则会在读取匹配文件前生效。跳过依赖、构建目录、常见密钥文件、.env 系列、二进制等。目录内提供的 .gitignore 用于过滤，父目录排除优先。单独选择文件时无法看到未导入的忽略规则。不要选择整个用户目录。

应用不需要联网，不会主动保存原文或还原表。Windows 启动器会将内置页面写入 %LOCALAPPDATA%\ContextLite，优先调用 Edge 或 Chrome 打开独立窗口。浏览器扩展、系统剪贴板、导出文件由你管理。正则可能误报和漏报，特别是自定义密钥、跨行内容、特殊编码及无标识的个人信息。请逐项复核，勿直接发送机密项目。详情见 [SECURITY.md](SECURITY.md)。

## 开发和命令行

Node.js 22+ 环境运行以下命令。将 ./src 换成实际目录或文件。输出文件必须尚不存在。

```sh
npm ci
npm test
npm run build
node dist/contextlite.cjs ./src --focus "login auth" --budget 8000 --mode outline --format md --out pack.md --report
```

界面输出在 dist/ContextLite.html。命令行模式有 full、compact、outline，格式有 md、xml。省略 --out 时结果输出到标准输出，统计写入标准错误。Windows 构建命令与测试见 [英文说明](README.md)。
