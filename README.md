# 同人工作室 · DSH Novel Fanfic

[![npm](https://img.shields.io/npm/v/dsh-novel-fanfic.svg)](https://www.npmjs.com/package/dsh-novel-fanfic)
[![license](https://img.shields.io/npm/l/dsh-novel-fanfic.svg)](https://github.com/DrizzleGig/dsh-novel-fanfic/blob/main/LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/DrizzleGig/dsh-novel-fanfic.svg?style=social)](https://github.com/DrizzleGig/dsh-novel-fanfic/stargazers)

**给 DeepSeek Harness 同人作者的原著资料库和写作侧栏。** 写之前查人物、称呼和知情范围，写完后核对草稿。原著保持只读，你决定的改写单独保存在本作里。

**v0.5.0** · [安装与升级](#安装与升级) · [第一次检查](#从导入到第一次检查) · [更新记录](https://github.com/DrizzleGig/dsh-novel-fanfic/blob/main/CHANGELOG.md)

## 如果让江临提前一章知道秘密

原著第三章，江临才看见信封里的铜哨。你写第二章时，AI 却写出了「江临知道铜哨藏在抽屉里」。

打开 **本章 → 查草稿**，查看这句为什么被标记。点「看依据」可以回到原句。如果你决定让江临提前发现铜哨，就在「人物知情」展开后文证据，点「本章提前知情」。确认前，侧栏会列出要回看的章节，提醒你第三章那场「第一次发现」可能也需要调整。

| 从本章目标出发 | 核对谁在何时知情 | 确认前看改写影响 |
| --- | --- | --- |
| ![本章侧栏](https://raw.githubusercontent.com/DrizzleGig/dsh-novel-fanfic/v0.5.0/assets/v0.5.0/chapter.png) | ![人物知情时间线](https://raw.githubusercontent.com/DrizzleGig/dsh-novel-fanfic/v0.5.0/assets/v0.5.0/knowledge.png) | ![改写影响预览](https://raw.githubusercontent.com/DrizzleGig/dsh-novel-fanfic/v0.5.0/assets/v0.5.0/impact.png) |

截图来自 Windows 版 DeepSeek Harness，使用合成书稿。时间线里已主动展开后文证据。

## 安装与升级

需要 Node.js 20 或更新版本。先确认自己使用的 DSH 配置，选择对应的一条命令。已安装旧版也可用同一条命令指定版本。

**桌面版**先打开一次 DeepSeek Harness 初始化配置。保存工作并完全退出桌面程序后，在终端运行

```bash
dsh plugin --profile desktop add dsh-novel-fanfic@0.5.0
```

**Web 版**在终端运行

```bash
dsh plugin --profile web add dsh-novel-fanfic@0.5.0
```

重新启动对应的 DSH。旧书未显示时，检查插件的 `root` 是否指向原有 `.dsh-novel-fanfic` 文件夹的上一级。先核对路径，避免重复导入。升级或回退前建议备份项目目录。

空白会话可从输入框旁点「同人」。发出第一条消息后，入口移到会话标题栏。也可在右栏新标签页选择「同人工作室」。

**展开侧栏和启用模型工具各自独立。** 首次使用默认关闭模型工具。可在侧栏顶部切换，或在会话里输入 `/fic on`、`/fic off`。独立模式会记住下次启动时的偏好。安装了故事总控时，用 `/cue` 确认当前会话的工具状态。

## 从导入到第一次检查

1. **导入原著。** 填写本地文件路径，或点「选择目录」后选择文件。点「预览」，核对书名和分章，再确认导入。相同文件可以直接打开已有项目。
2. **整理人物。** 点「整理本章人物」，对照原句勾选姓名。可手动补充、添加别名或合并到已有角色。候选由本机规则提取，确认后才写入资料库。
3. **登记知情时间。** 进入「人物知情 → 记录知情时间」，选择人物、首次明确得知线索的章节，填入该章原文中的短语。切回要写的章节，查看「已知情」「尚未得知」「资料不足」三种状态。
4. **准备起稿。** 在「本章」写任务卡，保存目标、情绪、节拍和开放问题。点「预览起稿指令」，勾选要带入的目标、视角、知情和锚点。复制后自行粘贴到会话。
5. **检查草稿。** 在「查草稿」中贴入文字，点「运行检查」。检查器会标出有依据的疑点，例如错名、称呼过早、提前知情、世界规则冲突和连续照抄。正文由你修改。

可以用下面这段格式试写。检查结果取决于这本书已确认的资料和当前章节。

```text
【标签】原著向
【正文】江临知道铜哨藏在抽屉里。
```

## 四个入口

| 入口 | 可以做什么 |
| --- | --- |
| 本章 | 切章、写任务卡、看原著锚点与场景约束、处理待办、起稿和检查 |
| 原著 | 查人物、势力、关系、世界、冲突和原文。全文检索可跳到命中句。也能登记漫画和短剧资料 |
| 本作 | 写创作前提、管理改写和忽略记录、复核后文、声明 AU 规则、私设句及常见错名 |
| 剧情 | 看时间线、伏笔、事件，查看和导出 Markdown 分析报告 |

### 收到提醒后怎么选

| 写作意图 | 操作 | 生效范围 |
| --- | --- | --- |
| 核对原著写法 | 看依据 | 定位原句，返回后继续检查 |
| 这句是梦境或误导 | 忽略并填写理由 | 保存匹配的忽略记录，可撤销 |
| 有意保留一处写法 | 登记为改动 → 预览影响 → 确认改写 | 写入本作设定，对有明确原句的检查项按章节和原句匹配 |
| 让人物从本章起提前知情 | 人物知情 → 展开后文证据 → 本章提前知情 | 调整该人物对指定线索的知情时点，影响后续相关场景约束和检查 |

改写后点 **本作 → 复核后文** 重新计算。「复核本章改写」会提示保存时匹配的章节。「撤销改写」移除本作记录，恢复原检查规则。原著和正文都不会随之改动。

影响预览按人物及别名、原文提及、知情时点、关联事实和任务卡匹配，展示前 60 个匹配章节。它可能遗漏间接影响，也可能列出无需调整的段落。改写按项目共享，不同分线没有独立的改写账本。

## 保存、联网与限制

- 原著支持 TXT、Markdown，编码为 UTF-8 或 GB18030，最大 20 MiB。PDF 和 EPUB 请先转换。漫画支持本地 CBZ、ZIP、图片或图片文件夹。中文 OCR 依赖 Windows 识别能力和语言包。
- 项目数据保存在 `.dsh-novel-fanfic/<project>/`。原著副本、人物和证据、章节任务卡、本作设定、私设及忽略记录分开存放。退出项目或关闭工具会保留已保存的数据。
- **草稿和未保存的任务卡仅在当前面板内按章暂存。** 切换项目、关闭标签页或退出 DSH 前请另存正文。收起侧栏后可在同一面板继续。
- 人物知情时间线默认隐藏未来证据。查看全书原文、剧情、提案或分析可能涉及剧透。人物候选和草稿检查依靠本地规则，无法判断全部性格偏差或剧情因果。
- 本地整理和检查无需调用外部模型。使用网络搜图、在线作品匹配、红果查询或下载图片时会访问相应服务。请只使用有权使用的资料。复制指令到会话、发送消息或让模型调用工具时，相关内容可能交给会话配置的模型服务。
- 插件可独立使用。它不写入 beat 的剧情决策账本或 fade 的记忆账本。

## 命令与开发

| 命令 | 用途 |
| --- | --- |
| `/fic status` | 查看工具状态和当前项目 |
| `/fic projects`、`/fic use <项目>`、`/fic leave` | 列出、切换和退出项目 |
| `/fic import <文件>`、`/fic search <词>` | 导入和检索原著 |
| `/fic plan get ch002`、`/fic plan list` | 查看任务卡 |
| `/fic contract ch002 --source canon` | 生成第二章场景契约 |
| `/fic check ch002 --source canon --text <URI编码的正文>` | 检查指定章节的草稿 |
| `/fic review`、`/fic confirm`、`/fic reject`、`/fic resolve` | 查看待办、确认或拒绝提案、裁决矛盾 |
| `/fic delta list`、`/fic declare list` | 查看本作设定和私设 |

模型工具包括 `fic_state`、`fic_source`、`fic_lookup`、`fic_plan`、`fic_contract`、`fic_check`、`fic_avatar` 和 `fic_analyze`。开发者可在独立工作目录运行 `npm ci`、`npm run check` 和 `npm test`。

[只读服务契约](https://github.com/DrizzleGig/dsh-novel-fanfic/blob/main/docs/contract.md) · [第三方组件说明](https://github.com/DrizzleGig/dsh-novel-fanfic/blob/main/THIRD_PARTY_NOTICES.md) · [历史版本](https://github.com/DrizzleGig/dsh-novel-fanfic/releases)

## 共同作者

v0.1.0 共同作者 [@MiyueWinter](https://github.com/MiyueWinter)，参与文案、测试、设计与开发。

## 喜欢它？

如果「同人工作室」帮你记清了原著和自己的改写，欢迎在 [GitHub](https://github.com/DrizzleGig/dsh-novel-fanfic) 点亮 ⭐，也欢迎提交 [Issue](https://github.com/DrizzleGig/dsh-novel-fanfic/issues) 或 [PR](https://github.com/DrizzleGig/dsh-novel-fanfic/pulls)。

## 许可证

MIT License，见 [LICENSE](LICENSE)。
