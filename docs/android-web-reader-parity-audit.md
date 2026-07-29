# Android / Web 阅读器一致性审计

- 审计日期：2026-07-29
- 比较基线：当前仓库中的 Web 阅读器与 Android Milestone 3 Connected Alpha
- 范围：从进入阅读器开始的 EPUB、漫画、共同阅读器设置、进度、选择菜单、加载反馈与动画
- 明确排除：阅读器以外的页面、文档明确不做的能力、Android 设备专属能力，以及本文第 3 节列出的浏览器/系统表现

## 1. 结论

截至阶段 7 后的本轮修复，Android 已移除生产阅读器中的风险验证内容，建立 revision-aware 阅读进度与章节/卷状态，并对齐 EPUB 的内容语义、完整排版设置、目录导航和选择动作，以及漫画的服务端布局、卷导航、图片动作与有界预取。Book / Shelf / Global 设置、全局 Reading / Menu 面板、流式翻译和沉浸式阅读也已接通。交互与 motion 已有明确阈值和时序；两端现在还会用同一份 EPUB / 漫画 fixture 在四个合同视口渲染真实生产 reader，并生成像素差异图与并排审查图。阶段 7 又把目录改成 Web 同构的右侧 drawer，以产品卡片重做两类设置，并用自绘圆形 thumb/track 替换原生 Slider。本轮进一步以 grapheme-safe DOM 测量分页替换 EPUB CSS columns，用当前页和目标页两个独立 surface 实现跟手与 settle，并把 Web 移动端的分词、逐行高亮、双手柄及跨页自动扩选完整移入 Android WebView；边距联动也恢复为 Lock / Lock open 图标。最后一轮又逐项扫描阅读器 SVG/图标，把共享操作统一到与 Web Lucide 相同的 24×24 路径、2px 圆端描边和 16/20/24 尺寸层级。Android 现也会在正文批量预取完成后把前后章送入 WebView 的三项 layout cache，命中正文与分页缓存的切章不再显示 Loading；若应用上次在阅读器内被系统结束，下次认证成功后也会像 Web 一样查询当前阅读书籍并恢复到阅读器。当前仍不能把整体标为“几乎一致”，主要剩余项是完整退出/跨内容转场、elevation/backdrop-blur 细节，以及尚未进入自动截图或录屏矩阵的状态。

最优先的差异如下：

1. EPUB 与漫画的 reader 入场已采用 Web 时序，但当前目的地切换会立即移除旧 composable，因此关闭 reader 的反向退出动画仍未得到运行时保证；跨章节/卷也只有方向明确的出场/替换，没有完整的相邻内容入场轨道。
2. Android EPUB 当前章节会保留完整确定性分页结果，但尚未像 Web 一样缓存前后章节的 layout；跨章 payload 已预热，目标章仍要在 WebView 内重新测量。
3. 设置已经使用响应式卡片、28dp 色点、圆形步进按钮、accent selected surface、Lock / Lock open 圆形按钮和底部 Default；仍有 DropdownMenu 与 Web 存在细小组件差异。WebView 主题色仍由 Kotlin hex 映射，未来 token 变化可能漂移。
4. 同内容截图中，漫画源图比例、单页几何、背景和进度 pill 外框已经非常接近；Android 已用 8dp track、16dp 圆形 accent thumb 和 1dp border 替换原生 Slider。共享 reader icon 已改用与 Web 相同的 Lucide 路径；剩余视觉差异主要是 elevation 与 Web backdrop blur。
5. 自动视觉合同目前覆盖两个稳定 reader 状态和四个手机/横屏视口；尚未覆盖 800×1280 平板、四种 EPUB 模式的逐一截图、全部漫画布局组合、settings/TOC、loading/error/retry、选择、旋转和真实手势录屏，因此不能把新 harness 等同于完整视觉验收。

本文因此把“回归基础设施已完成”和“所有 parity 差异已完成”分开标注；前者已完成，后者仍以每一行的状态为准。

## 2. 判定方法

### 2.1 参考来源

- 产品范围以 [`android-app-plan.md`](android-app-plan.md)、[`android-connected-alpha.md`](android-connected-alpha.md) 和 [`android-reader-risk-validation.md`](android-reader-risk-validation.md) 为准。
- 平台边界以 [ADR 0012](adr/0012-preserve-koyomi-design-with-native-platform-behavior.md)、[ADR 0013](adr/0013-support-phones-and-tablets-from-the-first-release.md)、[ADR 0017](adr/0017-first-release-reads-server-library-content-only.md) 和 [ADR 0030](adr/0030-separate-reader-device-and-server-settings.md) 为准。
- 阅读器合同以 [ADR 0018](adr/0018-online-reading-follows-latest-content.md)、[ADR 0019](adr/0019-keep-reading-positions-per-content-revision.md)、[ADR 0021](adr/0021-use-a-restricted-webview-as-the-epub-layout-engine.md)、[ADR 0022](adr/0022-ship-all-four-epub-reading-modes.md)、[ADR 0023](adr/0023-include-cross-page-selection-in-the-first-reader.md) 和 [ADR 0024](adr/0024-ship-the-full-manga-reading-model.md) 为准。
- 视觉合同以 [`design/README.md`](../design/README.md)、[`design/tokens.json`](../design/tokens.json) 和 [`design/visual-test-contract.json`](../design/visual-test-contract.json) 为准。
- 页面事实以当前生产路径源码为准；Preview、fixture、风险验证按钮和文档里的计划描述不当作已完成能力。

### 2.2 优先级

| 等级 | 含义 |
| --- | --- |
| P0 | 会呈现错误内容、丢失阅读状态，或阻止共同阅读模型成立 |
| P1 | 用户一眼可见，或会明显改变主要操作结果 |
| P2 | 可见的布局、文案、状态或次要交互差异 |
| P3 | 微小几何、时长或视觉润色差异；不阻断阅读但影响“几乎一致” |

附加标记：

- `合同`：ADR 或视觉合同直接要求。
- `M4` / `M5`：产品计划已安排到后续里程碑；它仍是当前差异，不代表明确不做。
- `静态推断`：由 Compose、HTML、CSS 或状态流可确定，仍需截图/录屏复核实际观感。
- 未显示状态的差异项默认为 `⬜ 待处理`。
- `🟨 阶段 N 部分完成`：该行已有明确改善，但 Web 描述的全部结果尚未闭环。
- `✅ 阶段 N 完成`：该行描述的差异已有源码和自动化证据证明消除。

### 2.3 “延期”不等于“排除”

当前 Android 处于 M3。文档把持久下载/离线/sync 安排在 M4，把完整阅读器交互和原生润色安排在 M5。只要它是双方共同的阅读结果，例如目录、进度、排版设置、翻页或选择动作，本文仍记录差异并标记对应里程碑。

## 3. 排除范围

以下内容不计为本轮 Android 相对 Web 的阅读器缺失。

### 3.1 阅读器以外

- 首页、书库、收藏、搜索、书籍详情、登录、通知和通用应用外壳。
- 从详情页点击阅读按钮之前的目录样式、按钮文案或卡片进度样式。
- Web 的书架管理、上传、扫描、元数据、插件、追踪和管理型 mutation。

这些内容已由 [`android-web-non-reader-parity-audit.md`](android-web-non-reader-parity-audit.md) 单独审计。

### 3.2 文档明确不做

- Android 本地 EPUB/漫画导入、临时 EPUB 路由和本地书库。
- EPUB 正文全文搜索与漫画 OCR。
- Android 完整替代 Web 管理端。
- 多阅读者 profile、局域网自动发现、第三方分析和应用层内容二次加密。
- 离线执行书架管理、元数据、插件或追踪配置变更。

### 3.3 Android 设备专属能力

- App 私有存储、下载队列、WorkManager、Wi-Fi 下载、离线副本、缓存清理、存储配额和“保持亮屏”的具体 UI。
- 会话过期时离线副本继续可读、Keystore、服务器连接和证书信任流程。
- 系统栏底层绘制、系统返回手势、系统分享面板和通知渠道的具体外观。阅读器“默认沉浸、菜单与状态栏同步、导航栏保持隐藏”的产品状态流属于本轮实现范围。

Android 不重复实现 Web 的 Reader Cache 设置界面，但会读取同一个服务端配置；Web 修改缓存字节预算或预读数量后，Android 在进入阅读器或重新回到前台时同步应用。切换章节/卷本身不再要求先检查配置。Android 独有的下载/离线设置仍不要求做成同一套界面。

### 3.4 浏览器或系统独有表现

- 鼠标 hover、右边缘 peek、鼠标翻页指针（包括 Web 的 inline data-URI SVG chevron）、滚轮和 Ctrl+滚轮的逐项复制。
- “在新标签页打开”的字面动作；Android 只需提供合适的原生等价结果。
- 浏览器自身的 Fullscreen API 和 PWA standalone 判定；Android 使用固定沉浸式阅读状态，不复制双击或 header 全屏入口。
- 浏览器鼠标 Selection、系统 ActionMode、惯性滚动、涟漪、键盘和系统底部抽屉的底层绘制。EPUB 触摸选区的产品级高亮、手柄和跨页行为不再排除，Android 已与 Web 共用同一套自绘交互语义。
- 字体抗锯齿、WebView/浏览器换行器的不可控细微差异。

共同的信息层级、正文内容、可调排版、操作结果、页面边界、方向语义和产品定义的动画仍应尽量一致。

### 3.5 外部服务配置

- 翻译、ChatGPT 或其他 provider 的密钥与服务端配置继续由 Web 管理，不要求 Android 复制管理表单。
- 阅读器里的选择/图片动作及其成功、加载、失败结果属于共同阅读行为，因此仍需对齐；离线时网络动作不可用是允许的。

## 4. 已经一致或接近一致的基础

| 项目 | 当前情况 | 证据 |
| --- | --- | --- |
| 阅读器路由 | 两端都按 EPUB / Manga 类型进入对应阅读器 | `ReaderRoute.tsx`、`ReaderNavigation.kt` |
| 在线内容版本 | Android M3 与 Web 在线阅读都读取服务器当前最新 revision | `KoyomiApiClient.kt`、ADR 0018 |
| EPUB 模式枚举 | 都有 Horizontal / Vertical 与 Scroll / Page turn 的 2×2 组合名称 | `appearanceSettings.ts`、shared `ReaderModels.kt` |
| EPUB 默认模式 | 都是 Horizontal + Scroll | `readerAppearanceSettingsDefaults`、`EpubReaderUiState` |
| 漫画模式枚举 | 都有 Scroll / Page turn、Adaptive / Original / Single / Double、RTL / LTR 和封面是否配对 | `mangaAppearanceSettings.ts`、`MangaSettingsSheet.kt` |
| 漫画默认值 | 都是黑色背景、Adaptive、Page turn、RTL、封面单独成页 | Web 配置默认值与 `MangaReaderUiState` |
| 漫画缩放范围 | 两端都把交互缩放限制在 1×–4× | `useMangaReaderPageZoom.ts`、`MangaReaderScreen.kt` |
| 语义色 | EPUB light、warm、dark 与漫画 white、gray、black 的色值已进入共享 token | `design/tokens.json`、`GeneratedDesignTokens.kt` |
| EPUB 安全边界 | Android 使用受限 WebView，禁用 file access 和网络导航，并通过 typed bridge 通信 | `RestrictedEpubWebView.kt`、ADR 0021 |
| 手机/平板方向 | Android 阅读器可在 portrait / landscape 下重组 | `BoxWithConstraints` 与 ADR 0013 |

这些只是模型名称或基础设施接近，并不表示对应模式的内容排版与交互已经一致。

## 5. 共同阅读器外壳、状态与导航

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| R01 | P0 · ✅ 阶段 2 完成 | 打开时读取服务器进度，按 `contentRevision` 恢复章节/卷及段落、偏移或源页面 | Android 现在先读取 revision-aware progress；EPUB 恢复段落/像素偏移，漫画恢复源页/拆分页 offset | revision、内容 ID 与当前 payload 必须同时匹配才应用；旋转和重排继续使用同一锚点。 |
| R02 | P0 · ✅ 阶段 2 完成 | 滚动、翻页、切章节/卷会保存进度；关闭和页面隐藏前 flush | Android 以 800ms 合并 EPUB bridge 与漫画 spread 位置，并在退出、切内容和 pause 时 flush | 保存队列只保留最新值；退出后的 catalog 同步会更新 Home/详情“继续阅读”投影。 |
| R03 | P0 · ✅ 阶段 2 完成 | EPUB 到章末、漫画到卷末时可产生 100% 进度并联动完成状态 | Android 现在按章节/卷序号计算 book progress；末页提交精确 1.0，并刷新服务器完成投影 | 漫画当前卷及 EPUB 当前章也会在 reader state 中立即标为完成。 |
| R04 | P0 · ✅ 阶段 7 完成 | EPUB 目录或漫画卷目录为右侧 320px / 最大 80vw drawer；当前分组默认展开，当前项使用 accent surface | Android 已改为同尺寸的右侧 spring drawer、0.20 backdrop、独立 header/X、16dp 内容 padding、可折叠 major group 和当前项 accent card | 显式目标优先于旧进度恢复，选中后播放退出 motion 再跳章/卷。 |
| R05 | P0 · ✅ 阶段 5 完成 | 到边界可进入相邻章节/卷；滚动模式有显式按钮或拉动切换，分页模式直接过渡 | EPUB Scroll 支持 48px/0.78 边缘拉章，漫画 Scroll 有显式前后卷按钮；分页边界按阅读方向提交并在整本边界提示 | 连续阅读入口、阈值、回弹和边界结果已闭环；完整相邻内容入场动画由 A07 单独保留。 |
| R06 | P1 · Android 产品规则 · ✅ 阶段 7 完成 | Web 初次打开先显示 UI，无活动 2 秒后隐藏；点正文中央切换 | Android 生产 reader 初次进入即隐藏 chrome 和全部 system bars；中央单击唤出 chrome 时同步显示状态栏，2 秒无活动后一起隐藏 | 这是明确的 App 沉浸式规则，不再以 Web 的初始显示态为目标；视觉 fixture 仍可固定 chrome 以比较共同 UI。 |
| R07 | P1 · 合同 · ✅ 阶段 5 完成 | 手机显示顶部轻色栏；`md` 起改为右侧 56×56 操作 rail，正文获得更完整空间 | Android 在 768dp 以下显示 mobile top bar，达到阈值后改为右侧 56×56 action rail | 平板不再沿用全宽顶栏；鼠标 hover/peek 按第 3.4 节继续排除。 |
| R08 | P1 · ✅ 阶段 5 完成 | 手机顶部居中显示“书名（12px 大写/字距）+ 当前章/卷名（14px 加粗）”，有目录与设置 | Android 共享 chrome 使用 12sp 大写书名、1.2sp 字距和 14sp 加粗章/卷名，并居中提供目录与设置入口 | EPUB 与漫画不再各自维护不同的标题层级。 |
| R09 | P1 · 🟨 阶段 1 部分完成 | 加载和错误都在阅读器 surface 内；错误卡有 Retry | Android 初始请求失败已可原地 Retry 并保留返回动作 | 重试行为已闭环；错误卡的几何、颜色和 reader chrome 层级尚未进入 V05 视觉 fixture。 |
| R10 | P1 · ✅ 阶段 5 完成 | 内容加载后，单页图片仍有独立 loading/progress/error/retry | Android 按页保存 loading、真实传输 progress、error 和 Retry，成功后只替换对应页 | 单页失败不再写入不可见的全局错误，也不再伪装成正文。 |
| R11 | P1 · Android 产品规则 · ✅ 阶段 7 完成 | Web 可通过 Fullscreen API 切换显示模式 | Android 两类 reader 固定进入沉浸式：header/rail 不再显示全屏按钮，EPUB WebView 与漫画 Compose 均不再处理双击全屏；离开 reader 恢复两条系统栏 | chrome 显示时只恢复状态栏，导航栏始终隐藏；状态栏透明绘制在同一个 0.95 surface header 上，底色与 header 一致。 |
| R12 | P1 · M5 · ✅ Cache 设置同步完成 | 按 Reader Cache 设置预读章节/卷，切换时使用缓存 payload 与图片 | Android 读取共同 `/api/settings/reader-cache`；EPUB 按 `preloadAhead/BehindChapterCount` 批量预读正文、按 `imageWarmAhead/imageKeepBehindChapterCount` 预热插图，并应用文本/图片 MB 预算；漫画当前卷和相邻卷按 `mangaPreloadAhead/mangaKeepBehindPageCount` 预读，并应用共同图片预算 | Web 保存后，Android 在进入阅读器或回到前台时刷新配置；切章/卷直接使用当前配置，不以检查最新版为前置条件。`-1` 的无限语义与 Web 相同，图片请求仍由 4 并发许可约束。 |
| R13 | P2 · ✅ 阶段 4 完成 | 分页模式显示当前/总页、百分比和可拖动进度 slider；RTL 时 slider 方向反转 | EPUB 与漫画底栏都显示当前/总页、百分比和可拖动 slider；竖排 EPUB 与 RTL 漫画反转 slider 方向 | slider 直接跳转 renderer page/display page；视觉几何由 R18 继续追踪。 |
| R14 | P2 · ✅ 阶段 4 完成 | 到第一/最后一页继续翻时显示 2.4 秒 toast | Android 在没有相邻章/卷时显示同样持续 2.4 秒的边界 toast | EPUB 与漫画共用 `ReaderBoundaryToast`。 |
| R15 | P2 · 合同 · M5 · ✅ 阶段 5 完成 | 分页模式支持 PageUp/PageDown、Space 和方向相关箭头键 | EPUB WebView 与漫画 Compose reader 都处理 PageUp/PageDown、Space 和方向相关箭头键 | 带键盘的平板/折叠设备使用与当前 writing/reading direction 相同的上一/下一语义。 |
| R16 | P2 · ✅ 阶段 4 完成 | 阅读器可见文案来自 `readerMessages.ts`，复数和替换文本集中管理 | Android reader、设置、动作、翻译、边界和无障碍操作文案均来自 feature string resources | 动态书名、章/卷名、页数和百分比保留为数据插值，不再散落产品英文文案。 |
| R17 | P3 · 🟨 图标完成、surface 待复核 | 手机顶部栏为 `bg-surface/95`、shadow、blur，水平 16 / 垂直 8，并与浏览器顶部区域连续 | Android 两类 reader 共用同一 0.95 surface；surface 现在延伸到 status-bar inset 后再布置内容，因此状态栏底色与 header 连续；全屏按钮已移除；返回、目录、设置使用同一 Lucide 路径，手机为 20dp、rail 为 24dp | icon 轮廓与尺寸已消除差异；backdrop blur 和 shadow 仍有细小视觉差异。 |
| R18 | P3 · ✅ 阶段 7 完成 | 底部进度 pill 最大宽 512、水平 16 / 垂直 8、底距 24，包含 8px track 与圆形 accent thumb | Android 使用相同外框、1dp subtle border、12sp semibold 标签、自绘 8dp track 和 16dp 圆形 thumb；点击/拖动按最近页取整，竖排 EPUB 与 RTL 漫画反转 | 已移除 Material Slider 的竖条 thumb、分段 track 和默认 48dp 高度；仅平台抗锯齿/elevation 继续排除。 |
| R19 | P2 · M5 · ✅ 阶段 5 完成 | EPUB Scroll 向前滚动超过 20px 会立即隐藏 chrome；其余活动重置 2 秒计时 | Android WebView bridge 在向前滚动超过 20px 时立即隐藏 chrome，反向和其余活动重置计时 | 滚动方向和无活动计时现在使用同一显隐状态机。 |
| R20 | P3 · ✅ 最终 SVG/图标扫描完成 | 阅读器共享 UI 使用 Lucide：ArrowLeft、Settings、List、X、Chevron、Bot、Copy、Search、Share2、Languages、ExternalLink、RotateCcw、Lock/Unlock；选择/翻译为 16px，手机 chrome/图片动作为 20px，rail 为 24px | `ReaderIcons` 直接镜像相同 24×24 path、2dp stroke、round cap/join，并在对应 surface 使用 16/20/24dp；目录不再用书本，ChatGPT 不再用 sparkles，翻译不再用 globe，分享不再用 iOS share，漫画滚动卷按钮也恢复 16dp chevron | Web 鼠标翻页 cursor SVG 按第 3.4 节排除；EPUB 正文内 SVG 属于书籍内容而非 reader chrome，两端都按内容资源渲染。Android 系统分享面板图标按第 3.3 节排除。 |
| R21 | P0 · ✅ 重复进入白屏修复 | 每次进入文字阅读器都会建立新的 renderer session，并在该页面 ready 后注入 publication | Android 不再把 WebView readiness 保存在 Activity-scoped `EpubReaderViewModel`；每个 `RestrictedEpubWebView` 实例独立等待 ready，旧 command sequence 不会在新实例重放，render process 消失时也会重建实例 | API 36 internal lab 已在同一个 Activity/ViewModel 生命周期内连续卸载并重新挂载三次，最终 WebView 仍有 2,001 个真实 paragraph node 和非空正文。 |
| R22 | P1 · ✅ 启动恢复完成 | Web 持久化上次路由是否为 Reader；若页面未正常关闭，下次认证成功后通过 `/api/catalog/current-reading` 取得服务器当前阅读书籍并恢复阅读器；已有 `sessionStorage` 会话时直接显示应用并在后台校验 | Android 持久化同样的 Home / Reader 标记和加密会话摘要；打开 reader 写入 Reader，正常返回、跳转离开或登出写回 Home，进程在 reader 内结束则保留标记；有缓存会话时直接显示已有界面，后台校验、同步 catalog 并查询当前阅读书籍，再进入相应 EPUB / Manga reader | `Checking session` 只用于没有可恢复会话的启动；服务端返回 `401` 才清除缓存并转登录。正文与位置仍走现有在线 payload 和 revision-aware progress；当前阅读书籍查询失败时消费 reader 标记并停留 Home，避免启动循环。 |

## 6. EPUB 正文与排版

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| E01 | P0 · ✅ 阶段 1 完成 | 只渲染服务器选中章节的标题与正文片段 | Android production HTML 现在只含章节标题、真实 `chapter-body` 和空态；Aiko/实验室正文、作者、结尾与测试外链均已删除 | 真实章节不再混入任何风险验证 fixture。 |
| E02 | P0 · ✅ 阶段 1 完成 | 空章节显示集中定义的 Empty chapter 文案 | Android 空片段列表现在显示 `This chapter is empty.`，不再回退到样例书 | 内容正确性已闭环；文案统一可在后续 i18n 阶段继续校准。 |
| E03 | P0 · ✅ Web 切章状态流同步完成 | 章节列表、相邻章 ID 和当前章由 route view model 持有；缓存命中直接换章，未命中才在 reader content surface 显示 `Loading...` | Android 点击目录项会先关闭 drawer、把目标章设为当前请求并隐藏 chrome；命中预取正文时同步换章，未命中时才在保留排版背景的正文 surface 显示同构 loading card | 已删除 App 级 latest-revision 提示和显式章节切换前的 progress 查询；失败时在同一 reader surface 显示错误与 Retry，目标章加载后也不会重新弹出目录。 |
| E04 | P1 · ✅ 阶段 3 完成 | 第一段若等于章节标题或带 heading marker，会避免重复标题；后续 heading 使用 section 样式 | Android 识别服务端 heading marker 与首段标题文本，将真实段落映射为 `p/h2` 并隐藏重复的固定章标题 | 章节标题去重与章节内 heading 层级已按同一内容规则处理。 |
| E05 | P1 · ✅ 阶段 2 完成 | 每个正文片段映射为带稳定 paragraph index 的 `<p>` 或 heading，进度和选择能定位到段落 | Android 每个真实 fragment 现在带稳定 `data-reader-paragraph-index`，bridge 上报索引与像素偏移 | 进度、重排和旋转都使用段落锚点；heading 元素语义仍由 E04 单独追踪。 |
| E06 | P1 · ✅ 阶段 3 完成 | 服务端重写 EPUB 内部资源与章节链接；正文图片有 inline/block 分类、尺寸约束和分页避让 | Android 通过受限 appassets origin 代理认证资源请求，并区分 inline/block image、约束尺寸和避免 illustration block 分页拆分 | 真实 EPUB 图片保持 WebView 网络隔离，同时通过已认证 API 客户端加载。 |
| E07 | P1 · ✅ 阶段 3 完成 | 同章/跨章内部链接会导航到目标 chapter + fragment 并恢复位置 | Android 同章链接定位 fragment，跨章链接通过 typed bridge 重新加载目标章并在 layout 后应用 fragment | 外部 URL 仍被阻止；合法 EPUB 目录、脚注和章内锚点已可用。 |
| E08 | P1 · ✅ 本轮完成 | 分页由 DOM 测量器确定；按 grapheme 安全拆分，处理 ruby、禁则、heading 与图片避让，并缓存当前/前/后章 layout | Android 已移植同构的节点测量、grapheme 拆分、ruby/sup/sub 原子范围、日文禁则提示、视觉行回退和图片尺寸稳定化；批量正文预取完成后会在 WebView 空闲期计算前后章，并保留三项 layout cache | 缓存键包含书籍 revision、章节、排版设置和 viewport 尺寸；缓存命中时直接安装分页结果。 |
| E09 | P1 · ✅ 本轮完成 | 横向与竖向 page turn 都由受控 page surface 呈现，每页是可定位、可缓存的独立 DOM 结果 | Android 已移除 page-turn CSS columns；每页保存为独立 DOM node 列表，并由当前页/目标页 surface 轨道呈现 | 页码、段落/fragment 定位和进度恢复都直接映射确定性 page index，不再从整章 scrollWidth 推算。 |
| E10 | P1 · ✅ 阶段 2 完成 | 改字体、间距、边距、方向或模式前先捕获位置，重排后恢复同一段落/源位置 | Android JS 在应用 direction/mode 前捕获当前段落，并在 layout 完成后恢复 | 现有设置变化不再把 `pageIndex` 清零；后续新增 typography/margin 设置复用同一路径。 |
| E11 | P1 · ✅ 阶段 2 完成 | viewport/appearance 改变后尽量保持可读锚点 | ResizeObserver 在尺寸变化前保存当前段落/偏移，ViewModel 也跨 WebView 重建保留位置 | 旋转、分屏或 renderer 重建会回到同一段落，而不是章首。 |
| E12 | P2 · ✅ 阶段 4 完成 | 默认 18px serif、line-height 1.75、letter-spacing 0、paragraph spacing 0、content width 42rem | Android 共享默认值与 CSS variable 已使用相同 18 / 1.75 / 0 / 0 / 42 数值 | 默认排版参数与服务器/Web 设置合同一致。 |
| E13 | P2 · ✅ 本轮复核 | 默认横向边距 1.5rem、上下 4rem；四种模式有独立可调边距和锁定关系 | Android 使用四个物理 margin CSS variable；page frame 按实际 viewport 减去四边边距后提供 DOM 测量宽高 | 设置值、锁定语义、测量内容框和最终 page surface padding 使用同一组边距。 |
| E14 | P2 · ✅ 阶段 5 完成 | 章节标题默认至少 26px、sans、700、居中、line-height 1.2 | Android 真实章标题为约 26.4px sans、700、居中、line-height 1.2，颜色跟随正文 | 标题字号、字重、对齐和行高已使用共同默认值。 |
| E15 | P2 · ✅ 阶段 4 完成 | Web 对 vertical writing 设置 mixed orientation，并为段距/标题距切换到左边距 | Android vertical reader 使用 `writing-mode: vertical-rl`、`text-orientation: mixed`，并把段距和标题距切到左边距 | 竖排设置也使用对应 vertical scroll/page-turn margins。 |
| E16 | P2 · ✅ 阶段 4 完成 | Web light/warm/dark 背景和 primary/secondary/tertiary/white 字色联动 | Android 动态应用三种背景、四种字色，heading 跟随正文色，dark surface 同步声明 dark color scheme | reader Compose surface 与 WebView document 使用同一 appearance state。 |
| E17 | P2 · ✅ 阶段 4 完成 | Web 支持 serif/sans/mono、12–28px 字号、1.3–2.2 行高、0–4rem 段距、0–0.12em 字距、30–56rem 行宽 | Android 设置面板提供相同枚举、范围和步进，并把值传给 WebView CSS variables | 修改前捕获锚点，重排后恢复到同一段落。 |
| E18 | P2 · 🟨 阶段 6 视觉确认 | Web 正文选择色、链接、ruby、inline image 和 block image 都有产品级样式/行为 | Android 已显式设置链接、ruby/rt、inline image、block image、anchor target 与 illustration block 样式；共享 fixture 已实际渲染 ruby 和 block image | 图片边框、圆角、比例与基础 ruby 语义已核对；字体度量造成的换行与后续图片纵向位置不同，链接、inline image 和选择色仍缺专项截图。 |
| E19 | P3 | Web light reader surface 使用语义 token；正文 primary text 也来自 token | Android 已动态消费 appearance，但 WebView 的主题枚举仍在 Kotlin 映射为独立 hex | 行为已动态化；未来 token 变更仍可能让 WebView 色值漂移。 |
| E20 | P1 · ✅ 阶段 5 完成 | Web Scroll 是连续阅读；没有固定的逐 viewport 翻页箭头，章边界使用章节导航/拉动 | Android Scroll 保持连续滚动，不显示离散页码/翻页箭头；章边界使用 48px edge pull | Scroll 不再混入 page-turn 的逐 viewport 控件。 |
| E21 | P1 · ✅ 阶段 6 完成 | 首次打开未保存位置时从真实章首开始，章节标题和 4rem 顶距可见 | Android 不再把空 renderer progress 误作 paragraph 0 恢复点，WebView 也避让 status bar；Horizontal Scroll 上下边距统一为 4rem | 共享 fixture 截图确认章标题不会被初始恢复或 system bar 吞掉。 |

## 7. EPUB 翻页、章节切换与选择行为

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| EI01 | P1 · 合同 · M5 · ✅ 本轮复核 | 分页触摸左右 35% 为翻页区，中间 30% 为 UI 区；拖动超过 8px 后页面跟手 | Android WebView 使用精确 35/30/35 tap zone；横向拖动超过 8px 且占优后直接平移当前页/目标页轨道 | 点击、中央 UI 切换和拖动跟手已进入 production document。 |
| EI02 | P1 · ✅ 阶段 5 完成 | Web 拖动提交阈值为 `clamp(14vw, 36px, 80px)`；快速滑动为横向至少 50px 且方向优势 1.25× | Android JS 使用相同 viewport clamp、50px 与 1.25× 判断，取消时回到当前页 | 不同屏宽、慢拖和斜向拖动使用相同提交模型。 |
| EI03 | P1 · ✅ 本轮重做 | 翻页 settle 为 360ms，`cubic-bezier(0.22, 1, 0.36, 1)`，方向与横排/竖排一致 | Android 同时挂载当前页与目标页，拖动整个 page track；松手、侧边点击和进度跳转均以同一 360ms CSS transform settle | 动画不再滚动整章 column offset；目标页从正确方向完整进入，取消时当前页沿同一轨道回位。 |
| EI04 | P1 · 🟨 阶段 5 部分完成 | 下一章/上一章分页过渡同样按方向滑动，并在过渡期间锁定冲突输入 | Android 同章翻页已按方向使用 360ms 并锁定输入，章边界也能切换已预热 payload；新章节仍以 document 替换进入 | 跨章结果和缓存已闭环，但完整“旧章退出 + 新章入场”轨道仍缺 V06 录屏校准。 |
| EI05 | P1 · ✅ 阶段 5 完成 | Scroll 模式在边缘拉动 48px 触发相邻章，阻尼约 0.78；取消时 160ms 回位 | Android 在前/后边缘以 0.78 阻尼跟手，48px 提交切章，取消使用 160ms 回位 | 拉动指示、阈值、回弹和切章结果已对齐。 |
| EI06 | P1 · 合同 · M5 · ✅ 自绘选区同步完成 | 450ms 触摸长按按词起选，自绘逐行高亮和双手柄；拖到前进页缘后自动挂载、滚动并扩选后续页 | Android WebView 使用相同的 word/grapheme 命中、自绘高亮、44px 手柄、32% 页缘区、720px/s 最大滚动速度、65% 预挂载阈值和 240ms settle；横排纵向展开，竖排向左展开 | API 36 WebView 已用真实 touch sequence 验证系统原生 Selection 为空、横排跨过图片页继续选到第三页、竖排连续扩到第四页；菜单仍最多显示配置的四个动作。 |
| EI07 | P1 · ✅ ChatGPT 直达完成 | Copy、Search、ChatGPT、Share、Translate 按全局配置顺序和 enabled 状态出现，分别使用 16px Copy/Search/Bot/Share2/Languages | Android 读取同一服务器 Menu 配置，按顺序、enabled 和翻译能力显示动作；ChatGPT 现在以定向 `ACTION_SEND text/plain` 一次携带“配置 prompt + 完整选择文本”直接打开官方 App | 不再依赖 `chatgpt.com/?prompt=`、通用分享选择器或剪贴板；只有设备未安装 ChatGPT 时才退回系统选择器。 |
| EI08 | P1 · ✅ 图标复核完成 | Translate 显示加载/流式结果、错误与可关闭 dialog；header 有 16px Bot、Copy、X；Search/ChatGPT 使用完整选择文本 | Android 不再截断选择文本；翻译 dialog 显示流式 delta、完成/错误、相同路径的 Bot/Copy/X、关闭与 OpenAI model 切换重试 | SSE 事件与 Web 使用同一 `/api/reader/translate` 合同；Copy 已从底部文字按钮移回 header 图标位。 |
| EI09 | P2 · ✅ 自绘选区同步完成 | 选择菜单根据焦点 rect 在上/下方浮动，100ms 线性淡入；选择存在时阻止误翻页和自动隐藏 | Android 自绘选区向 bridge 上报完整文本、首尾页和 focus rect，Compose 菜单据此选择上/下锚点并以 100ms linear fade 显示；选择期间暂停翻页与 chrome timer | 菜单位置、入场时序和输入协调已对齐；点击正文先清除选区并吞掉该次 click。 |
| EI10 | P2 · ✅ 阶段 1 完成 | 用户通过真实长按/拖动建立选择 | Android production 已移除 “Select sample across pages” 和 fixture range，只有真实 WebView 选择能触发菜单 | 样例选择仍只存在 internal reader lab。 |
| EI11 | P2 · ✅ 阶段 3 完成 | 内部链接点击与翻页/选择冲突由 reader click guard 处理 | Android document click listener 只接管 link；同章定位 fragment，跨章发出 typed navigation event，外链阻止 | 链接点击不再被当作普通正文点击，也不再统一丢弃合法内部导航。 |
| EI12 | P2 · ✅ 阶段 5 完成 | 横排与竖排使用对应方向的上一/下一键、动画和 slider 方向 | Android 方向键、tap/drag、360ms 位移和 slider 都按当前 writing direction 解释；底部不再显示固定左右翻页图标 | 横排与竖排不再混用固定水平按钮语义。 |

## 8. EPUB 设置 UI

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| ES01 | P0 · 合同 · ✅ 阶段 4 完成 | 设置具有 This book / Current shelf / Global 作用域；切高层作用域前可确认清除更具体 override | Android 单书 override 按 server profile + book 持久化在本地，Shelf/Global 使用同一服务器 API；切高层前显示确认 | 加载时自动选择实际生效的最具体作用域，单字段更新只改变对应 override key。 |
| ES02 | P1 · ✅ 阶段 7 完成 | 45vh、最小 320px、最大宽 672px 的产品设置 sheet；标题/X 在顶部，Default 位于内容末尾 | Android 使用相同尺寸、20dp 内容 padding、24dp section gap、0.20 scrim 和 spring motion；Default 已从 header 移到底部 pill | 不再依赖 Material 默认 drag handle、scrim 或 dismiss motion。 |
| ES03 | P1 · ✅ 阶段 4 完成 | Typography & Colors、Spacing、Reading Direction、Reading Mode、Margins 分组 | Android 现在具有同样五组设置及共享标题层级 | reader 内与 Settings / Reading 入口复用同一 sheet。 |
| ES04 | P1 · ✅ 阶段 4 完成 | 可调字号、字体、字色、背景、行距、段距、字距、内容宽度 | Android 提供相同枚举、数值范围和步进，并实时驱动 WebView | 服务器设置可跨设备消费。 |
| ES05 | P1 · ✅ 锁图标恢复完成 | 四种方向/模式组合分别维护相关边距，以圆形 Lock / Lock open 按钮锁定左右或上下联动 | Android 提供 horizontal/vertical × scroll/page-turn 对应边距，并恢复 36dp 圆形锁/开锁图标、accent locked 状态和原有联动逻辑；16dp glyph 现在使用与 Web 相同的 Lucide Lock/LockOpen path | 只编辑当前组合的相关 margin record；不再用 switch 表达“锁定”语义。 |
| ES06 | P1 · ✅ 阶段 4 完成 | `Default` 只重置当前作用域，并同步到正确存储 | Android Default 分别清单书 override、删除 shelf 设置或写回 global defaults | 重置结果由 effective settings 立即反映。 |
| ES07 | P2 · ✅ 阶段 4 完成 | 设置修改后在同一阅读锚点重排 | Android 在应用 direction/mode/typography/margin 前捕获段落锚点，重排后恢复 | 设置预览不再跳章首。 |
| ES08 | Android 产品规则 · ✅ 阶段 7 完成 | 浏览器非 standalone 时可显示“双击全屏”设置 | Android 设置不显示该项，生产 reader 也不再注册 double-tap/dblclick handler | Android 固定沉浸式并由单击 chrome 控制状态栏，持久化合同中的旧字段不再驱动 App 行为。 |
| ES09 | P2 · ✅ 阶段 1 完成 | 没有风险测试按钮和安全实现说明 | Android production sheet 已移除 2,000 段压力书、样例选择、外链测试和 security debug 文案 | 风险验证控件不再暴露给正式阅读用户。 |
| ES10 | P3 · ✅ 阶段 7 完成 · 静态推断 | 设置项使用响应式 grid、12px panel radius、32px 圆形加减按钮、色点和 accent selected card | Android 已移除 FilterChip/原生颜色枚举，改用 12dp card、32dp step button、28dp color dot、accent border/surface；字体和 scope 使用右对齐 dropdown | 手机为单列，宽屏 typography 为两列；DropdownMenu 的平台弹层绘制仍是细小差异。 |

## 9. 漫画页面语义与布局

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| M01 | P0 · ✅ 阶段 3 完成 | 每次 payload 请求带实际 resolved layout、page-turn direction 和 cover pairing | Android 将当前 Original/Single/Double、RTL/LTR 与有效 cover pairing 直接写入 reader API query | 请求参数不再固定为 Single/RTL/cover separate。 |
| M02 | P0 · ✅ 阶段 3 完成 | `Original` 保留源图；`Single` 按方向拆开横向跨页图；`Double` 保留跨页图并组合普通双页 | Android 将服务器每个最终 display page 作为唯一 spread，不再对 Single payload 本地二次拆分或配对 | Original、Single、Double 和 LTR 的源图处理全部由共同服务端布局实现决定。 |
| M03 | P0 · ✅ 阶段 3 完成 | 服务器 payload 具有真实页面顺序、源页 offset、卷 ID/标题和布局结果 | payload 与 Android model 现在传递真实 display index、`sourcePageIndexes`、最终像素宽高、卷 ID/标题和全部卷 | Android 直接使用最终显示图比例和真实 source-page mapping。 |
| M04 | P0 · ✅ 阶段 1 完成 | 失败或尚未加载的页显示加载/错误状态，不伪造正文 | Android 已删除 `GLASS HARBOR / CHAPTER 01 / SFX` 合成漫画；未加载、请求失败和解码失败分别显示明确状态 | 用户不会再把 fixture 当作真实页面。 |
| M05 | P0 · ✅ 阶段 5 完成 | reader 持有全部卷、当前卷标题与相邻卷 payload，可在 reader 内切换 | Android 卷抽屉、顶栏和边界操作直接切卷并保持请求选项；前后卷 payload 与边缘图片进入 3 项 LRU 预热 | reader 内连续跨卷及已预热卷的无等待切换基础已闭环。 |
| M06 | P1 · ✅ 阶段 3 完成 | Adaptive 在 viewport 至少 1024px 时解析为 Double，否则为 Single，并保持 source page | Android 使用相同 1024dp breakpoint 解析 Adaptive，并在宽度导致服务端 payload 改变时传递当前 source-page anchor | 800dp 横屏保持 Single；达到阈值后切 Double 也不会回卷首。 |
| M07 | P1 · ✅ 阶段 3 完成 | Page layout 变化后把当前 source page 映射到新 display page | Android 在 layout、direction、cover pairing 与旋转前捕获 source page + split offset，并在新服务端 payload 上映射到对应 display page | 本地与服务端重排都保持同一源页位置。 |
| M08 | P1 · ✅ 阶段 5 完成 | Scroll 为连续页栈：pageScale 默认 100%，图片宽 100%、高 auto，每页最小 60vh | Android 按服务端比例连续堆叠，应用 60%–160% pageScale，并为每页保留最小 60vh 显示高度 | 固定 88% 单屏卡片和不受控超宽几何已移除；Scroll 像素观感仍待 V04 扩展截图。 |
| M09 | P1 · ✅ 阶段 5 完成 | Page turn 页面可使用几乎完整 `100dvh`，手机横向 padding 0、桌面 24px | Android Page turn 使用完整 viewport，手机不加正文 padding，平板只保留水平 24dp | 隐藏 chrome 时图片不再为常驻顶/底控件预留 72dp。 |
| M10 | P1 · ✅ 阶段 3 完成 | Double 页由服务器按真实页语义合成，普通双页之间没有 Android 自加的 3dp 黑缝 | Android 将服务端合成后的 Double display page 作为单张 bitmap 呈现 | Android 不再给双页结果添加本地 child gap。 |
| M11 | P1 · ✅ 阶段 4 完成 | white / gray / black 背景都可选择并立即应用 | Android 设置和 reader surface 共享 white/gray/black 语义色并立即更新 | loading surface 的最终对比度仍待 V05 视觉 fixture。 |
| M12 | P1 · ✅ 阶段 4 完成 | pageScale 60%–160%，5% 步进，影响 Scroll 页栈宽度和 Page turn 图片最大高度 | Android 提供相同 60%–160%、5% 步进并作用于 Scroll 宽度和 Page turn image scale | pageScale 与 1×–4× 临时手势 zoom 保持独立。 |
| M13 | P2 · ✅ 阶段 4 完成 | Pair cover 只在 resolved Double 时显示并影响服务端组合 | Android 仅在 resolved Double 时显示 Pair cover，并只在 Double 请求传值 | Adaptive 使用共同 1024dp breakpoint 决定显隐。 |
| M14 | P2 · ✅ 阶段 4 完成 | Page-turn direction 只在 Page turn 模式显示 | Android 仅在 Page turn 显示 RTL/LTR，并把值传给服务端和交互层 | Scroll 不再显示无效方向控制。 |
| M15 | P2 · ✅ 阶段 4 完成 | 当前页以源页 offset 计算，跨布局和双页仍能表达真实页码 | Android 进度恢复使用 source page + split offset，底栏 slider 则使用当前服务端 display page 数 | 与 Web 一样，保存语义稳定于源页，当前阅读控件操作 display payload。 |
| M16 | P2 · ✅ 阶段 4 完成 | 页面 alt 使用当前卷标题和可见页序号 | Android 图片 content description 使用真实卷标题 + 当前 display page 序号 | 不再暴露 synthetic `Cover` / `Page N` 无障碍文案。 |
| M17 | P3 · ✅ 阶段 5 完成 · 静态推断 | Web Scroll 手机顶部 padding 80、底部 64，桌面顶部 40、水平 24 | Android Scroll 手机使用 top 80 / bottom 64，平板使用 top 40 / horizontal 24，并由浮动 chrome 覆盖而非挤压正文 | 第一页、最后一页和宽屏侧边留白已采用相同几何常量。 |

## 10. 漫画加载、翻页、缩放与图片动作

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| MI01 | P0 · 🟨 阶段 5 部分完成 | 页图片状态区分 queued/loading/loaded/error，错误页有 Retry | Android 每页已有 loading、真实传输 progress、loaded、error 和 Retry；预取窗口内待许可请求目前也显示为 loading | 用户可见成功/失败/进度已闭环，但 queued 尚未作为独立文案状态呈现。 |
| MI02 | P1 · ✅ Cache 设置同步完成 | 默认保持当前页、前方 6 页、后方 2 页，并限制并发与缓存预算；相邻卷也预热 | Android 从共同 Cache 设置读取前后页数量和图片 MB 预算，以 4 并发加载当前卷窗口；相邻卷预热使用同一前后数量，volume payload 继续保留 3 项边界 | 连续翻页与跨卷预取会跟随 Web 保存值变化；具体缓存设置 UI 按第 3 节排除。 |
| MI03 | P1 · ✅ 阶段 5 完成 | loading card 显示页码、百分比、字节/速度；150ms progress bar；失败按钮明确 | Android HTTP byte API 上报 received/total，loading card 显示页码、百分比、字节和平均速度；确定总量时 progress bar 以 150ms 更新，失败保留 Retry | 未知 content length 合理保留 spinner，不伪造百分比。 |
| MI04 | P1 · ✅ 手势回归修复 | Page turn 拖动时下一页跟手，松手后 360ms 方向感知 slide；侧边点击走同一轨道 | Android 同时渲染当前与相邻 surface；双指 detector 不再消费单指移动，拖动与侧边点击都进入 360ms 方向 slide | internal 实机场景已用单指 swipe 和侧边 tap 验证 `1/3 → 2/3 → 3/3`。 |
| MI05 | P1 · ✅ 阶段 5 完成 | 横向拖动启用阈值 8px；提交阈值 `clamp(14vw,36,80)` 或 50px/1.25× swipe | Android 共享 interaction model 使用相同 8px、viewport clamp、50px 和 1.25× 判定 | 慢拖、快速滑动、斜向冲突和取消回弹已使用共同阈值。 |
| MI06 | P2 · ✅ 阶段 5 完成 | 点击区是左 35% / 中 30% / 右 35% | Android 漫画与 EPUB 共用精确 35/30/35 tap-zone 计算 | 中央 UI 区和两侧翻页区不再按三等分近似。 |
| MI07 | P1 · ✅ 阶段 4 完成 | 到当前卷边界继续翻会显示 toast 或过渡到相邻卷 | Android 有相邻卷时直接加载前/后卷，无相邻卷时显示 2.4 秒边界 toast | 页内与跨卷均保持当前 layout/direction/cover 请求选项。 |
| MI08 | P1 · ✅ 手势回归修复 | pinch 以手指中心为锚点，平移受图片/viewport 边界约束，图片不能完全拖出屏幕 | Android 只在至少两指时消费 transform，并以 centroid 修正 scale offset；pinch 开始后持续独占该序列 | 单指保留给翻页，双指缩放仍按 viewport 尺寸 clamp x/y translation。 |
| MI09 | P2 · ✅ 阶段 5 完成 | zoom 连续变化；大于 1×时才显示底部百分比/16px RotateCcw 控件 | Android zoom 在 1×–4×连续变化，只在大于 1×时显示底部百分比与同路径 16dp RotateCcw，并在 chrome 显示时上移避让 | 不再固定 0.5× 步进、使用反向 Material RotateLeft，或在 100% 长期显示缩放 pill。 |
| MI10 | P2 · Android 产品规则 · ✅ 阶段 7 完成 | Web 可用 double click 切换 Fullscreen API；zoom reset 由明确控件完成 | Android 已完全移除中央 double tap 全屏；中央单击只切换 chrome/status bar，zoom 仍使用明确 Reset 控件 | 双击不再与单击、翻页或缩放序列竞争。 |
| MI11 | P1 · 合同 · M5 · ✅ ChatGPT App 兼容完成 | 右键或 450ms 长按图片打开产品 action sheet；移动端四个等宽 action tile 使用 20px 图标在上、11px 单行标签在下，标签不换行 | Android 长按图片打开产品 action sheet，使用相同的四列纵向 tile、16dp 圆角 muted surface、20dp Copy / ExternalLink / Bot / Languages 和单行居中标签；标签超宽时允许越过列宽，不再拆词。ChatGPT 图片分享入口会先复制配置 prompt，再定向发送图片 URI | 临时分享文件固定复用单一 cache 文件，避免图片动作导致无界积累；用户在 ChatGPT 输入框粘贴 prompt，“新标签页”与原生查看器的结果差异按第 3.4 节排除。 |
| MI12 | P1 · ✅ 阶段 5 完成 | 打开图片菜单时阻止翻页/缩放冲突，backdrop 160ms 淡入、sheet 200ms 上滑 | Android 自定义 Dialog 独占输入，backdrop 以 160ms fade、sheet 以 200ms ease-out 上滑，并在 dismiss 时反向播放 | 不再依赖 Material 默认时序。 |
| MI13 | P2 · ✅ 阶段 5 完成 | 翻页时 reset zoom；改变 pageScale/layout/direction 时也维护明确的 reset/restore 规则 | Android 在 spread、pageScale、layout 或 direction 变化时明确 reset 临时 zoom；source-page anchor 独立恢复阅读位置 | zoom 临时状态不会泄漏到新页或新布局，位置恢复仍保持源页。 |
| MI14 | P2 · ✅ 阶段 4 完成 | Scroll 模式也有可拖动页面进度条，显示当前/总页与百分比 | Android Scroll 显示可拖动 display-page slider、当前/总页和百分比，并滚动到选中页 | 与 Page turn 复用共同进度组件。 |
| MI15 | P3 · ✅ 阶段 1 完成 | 加载图片成功时自然替换 loading surface，不额外给正文加圆角/边框 | Android 已移除 cover radius、border 和内部漫画 panel，改用中性的 transfer surface | loading → image 不再发生“假漫画卡片”到无边框图片的构图突变。 |
| MI16 | P1 · ✅ 阶段 1 完成 | 浏览器通过异步图片加载/解码状态更新页面 | Android 使用 `produceState + Dispatchers.Default` 在后台解码，再回到 Compose 显示 | 高分辨率 bitmap 不再在 composition 主线程同步解码。 |
| MI17 | P1 · M4 · ✅ Cache 设置同步完成 | Web 当前会话图片 cache 有预算和淘汰规则 | Android `mangaPageImages` 按共同前后页窗口淘汰，并以共同 `imageCacheLimitMb` 约束原始 ByteArray；活动页即使单页超过预算仍保留，换卷/布局继续清理旧 payload | 不再使用固定 24 页上限；Web 修改预算和窗口后 Android 会在同步点立即重裁缓存。 |
| MI18 | P2 · ✅ 手势回归修复 | RTL/LTR 同时决定点击区、滑动方向、页面 slide 与 progress slider 方向 | Android tap、drag direction、相邻 track 位置、360ms slide、方向键和 progress slider 全部读取 RTL/LTR；tap 不再绕过动画 | 底栏已移除固定“左键 previous / 右键 next”结构。 |

## 11. 漫画设置 UI

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| MS01 | P0 · 合同 · M4/M5 · ✅ 阶段 4 完成 | This book override 持久化在本地，Current shelf / Global 持久化到服务器并可跨设备使用 | Android 单书设置按 profile/book 本地持久化，Shelf/Global 通过共同服务器 API 加载和更新 | 退出重开会选择实际生效的最具体 scope。 |
| MS02 | P1 · ✅ 阶段 7 完成 | 45vh、min 320、max 672 的产品 sheet，标题 `Manga Reading Settings`，Default 位于末尾 | Android 使用相同 surface、标题/X、section gap、底部 Default 和 dismiss motion | 尺寸和 motion 与 EPUB settings 共享。 |
| MS03 | P1 · ✅ 阶段 4 完成 | 包含 layout、条件 cover、mode、条件 direction、background、page scale、Default | Android 已包含全部设置；cover 仅 Double 显示，direction 仅 Page turn 显示，并支持 Default | 所有值都进入共享 appearance state 和正确持久化层。 |
| MS04 | P1 · ✅ 阶段 3 完成 | 设置值会发到正确的 server reader request，并保持 source page | Android 每次 layout/direction/cover 变化都会刷新对应服务端 payload，并将当前 source page + split offset 映射到新 display page | 设置不再只改本地 synthetic spread，图片语义与 Web 共用服务端实现。 |
| MS05 | P2 · ✅ 阶段 7 完成 · 静态推断 | segmented settings 为 2 列 card；颜色为 28px 圆点；数值以 5% 步进控件显示 | Android 使用同样的两列 12dp selected card、28dp 背景色点、32dp 圆形步进按钮和 48×24 product switch | 布局与控件层级已对齐；settings scene 尚未加入视觉合同，实际像素仍由 V04 跟踪。 |
| MS06 | P2 · ✅ 阶段 1 完成 | 不显示压力测试或手势说明作为主设置 | Android production sheet 已移除 500 页压力 publication 和固定 debug hint | 漫画设置只保留实际阅读选项。 |
| MS07 | P2 · ✅ 阶段 4 完成 | 修改作用域时若会清除 book/shelf override，先显示确认 | Android 在切到 Shelf/Global 会清除更具体设置时显示共同确认 dialog | 取消保持原 scope；确认后才清本地 override/服务端 shelf 设置。 |
| MS08 | P3 · ✅ 阶段 5 完成 | 背景点击有 0.20 overlay，sheet 以 spring 进入；有显式 X | Android 使用 0.20 overlay、等效 damping 25 / stiffness 200 的 spring 和显式 X，不显示 Material drag handle | backdrop 点击和返回键都会先播放 dismiss motion 再关闭。 |

## 12. 全局 Reading 与 Menu 设置

这里只比较会直接改变双方阅读器的共同偏好；Android 专属下载、离线和设备缓存设置继续排除。

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| G01 | P0 · 合同 · M4/M5 · ✅ 阶段 4 完成 | Settings 有 Reading tab，可编辑 Global 或指定 shelf 的 EPUB 与 Manga 完整偏好 | Android Settings 新增 Reading panel，可选择 Global 或任一 shelf，并打开完整 EPUB/Manga 编辑器 | 不暴露 This book 作用域，符合全局管理入口语义。 |
| G02 | P1 · ✅ 阶段 4 完成 | Reading tab 使用与 reader sheet 相同的 model、范围和持久化 API | Android Reading panel 与 reader sheet 复用 shared settings model、相同 controls 和同一 coordinator/API | 内外设置不会形成两套范围或映射。 |
| G03 | P1 · 合同 · M5 · ✅ 阶段 4 完成 | Settings 有 Menu tab，配置 ChatGPT prompt、动作启用状态和顺序 | Android Settings 新增 Menu panel，并读取/保存服务器 selection menu settings | EPUB 选择和漫画图片菜单立即消费相同配置。 |
| G04 | P1 · ✅ 阶段 4 完成 | 动作顺序可拖动或用按钮调整，最多显示配置的四个动作 | Android 用前移/后移按钮调整顺序、可启停动作；EPUB 菜单按配置最多取四项 | 保证至少保留一个启用动作。 |
| G05 | P1 · ✅ 阶段 4 完成 | 翻译配置按钮进入 Web 管理配置；reader 只消费可用状态 | Android 只读取服务端 provider/API key/base URL/model/target language 状态，据此隐藏或提示不可用 Translate | 密钥和 provider 表单继续仅由 Web 管理，符合第 3.5 节排除范围。 |
| G06 | UI 排除 · ✅ 配置同步完成 | Web 有 Reader Cache tab，可调文字/图片 cache 与预读数 | Android 不重复显示 Cache 表单，但读取同一服务端 8 项设置并直接驱动 EPUB/漫画缓存 | 设置入口保持 Web 独有；配置值、`-1` 语义和实际预读/淘汰结果已跨端同步。 |

## 13. 动画与时序逐项对比

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| A01 | P2 · 🟨 阶段 5 部分完成 | EPUB reader 整体 150ms opacity 入/出场 | Android EPUB destination 以 150ms fade 入场并声明对称 exit，但父级目的地切换会立即移除 composable | 入场已对齐；退出是否完整播放仍缺 V06 app-navigation 录屏验证。 |
| A02 | P1 · 🟨 阶段 5 部分完成 | Manga reader 从 `y:100% + opacity:0` 以 spring `damping 25 / stiffness 200` 入场，反向退出 | Android Manga destination 使用等效 spring 从底部加 fade 入场并声明反向 exit，但父级目的地切换会立即移除 composable | 最明显的打开动画已对齐；关闭动画仍缺 V06 app-navigation 录屏验证。 |
| A03 | P2 · ✅ 阶段 5 完成 | 手机 chrome 以 200ms 从顶部滑入/滑出 | Android mobile top bar 使用显式 200ms vertical slide，状态由共同 chrome timer 驱动 | 显隐状态和动画不再与控件生命周期分离。 |
| A04 | P3 · ✅ 阶段 5 完成 | 平板/桌面 rail 在 hidden/peek/full 间 300ms ease-out | Android 平板 56×56 action rail 使用 300ms horizontal slide + fade | 鼠标 hover/peek 本身按第 3.4 节排除，触控显隐结果已对齐。 |
| A05 | P2 · ✅ 阶段 7 完成 | EPUB/漫画设置 sheet 与右侧 TOC drawer 使用 spring `25/200` | Android 设置 sheet 使用 damping ratio 0.88 / stiffness 200，TOC/Volumes 右侧 drawer 使用 0.82 / 200 的近似等效 spring | 两类 surface 分别保留纵向与横向 motion，不再共用错误的 bottom-sheet 轨道。 |
| A06 | P1 · ✅ 手势回归修复 | EPUB/漫画 page turn settle 都为 360ms `cubic-bezier(0.22,1,0.36,1)` | EPUB page-turn 禁止系统接管 pointer 序列；漫画单指 drag 与侧边 tap 都进入 360ms、相同 cubic-bezier 的方向位移 | 双指 pinch 与单指 page turn 已分流，两类 reader 不再绕过产品动画。 |
| A07 | P2 · 🟨 阶段 5 部分完成 | 章节/卷切换沿阅读方向使用 360ms transition | 漫画跨卷保留方向出场，EPUB 章边界保留 edge-pull 方向，并在切换期间复用缓存；新 payload 仍以目的地内容替换进入 | 冲突输入和方向已明确，但相邻内容完整双 surface 入场轨道仍未闭环。 |
| A08 | P2 · ✅ 阶段 5 完成 | Scroll 边缘拉动取消为 160ms 回位 | Android EPUB Scroll edge pull 取消使用 160ms `cubic-bezier(0.22,1,0.36,1)` 回位 | 阈值反馈和取消动画已存在。 |
| A09 | P2 · ✅ 阶段 5 完成 | 文本选择 menu 100ms 线性淡入 | Android selection menu 使用显式 100ms linear fade，并按 range 选择上下锚点 | 菜单状态、位置和时序已对齐。 |
| A10 | P2 · ✅ 阶段 5 完成 | 漫画图片 menu：backdrop 160ms fade，sheet 200ms ease-out 上滑 | Android image action Dialog 使用明确的 160ms backdrop fade 和 200ms ease-out sheet slide | 入场、退出与底层输入阻断由同一 surface 负责。 |
| A11 | P3 · ✅ 阶段 5 完成 | 漫画加载进度条宽度 150ms 过渡 | Android 在 content length 已知时以 150ms 动画更新真实传输进度条 | content length 未知时使用 spinner，避免伪造进度。 |
| A12 | P3 · ✅ 阶段 5 完成 | 阅读器 UI 无活动计时固定 2,000ms；边界 toast 固定 2,400ms | Android 共享 chrome state 固定 2,000ms 自动隐藏，边界 toast 固定 2,400ms | 两个产品时序都已显式常量化。 |
| A13 | P3 · ✅ 阶段 5 完成 | Android design token 已有 Fast 200 / Component 250 / Page 300 / Cover 500 | Android reader 为 selection、progress、backdrop、chrome、rail、page slide 和 auto-hide 分别使用 100 / 150 / 160 / 200 / 300 / 360 / 2,000ms 显式规格，不再误用通用 200ms crossfade | Web 特有 reader 时序现在有明确用途和可测试合同。 |

## 14. 视觉合同与验证缺口

| ID | 等级 | 当前事实 | 影响 |
| --- | --- | --- | --- |
| V01 | P0 · 合同 · ✅ 阶段 6 完成 | `design/visual-test-contract.json` 的 `reader-overlay` 和 `manga-reader-overlay` 现在都能在 Web 与 Android 执行 | reader 已从声明范围变成可重复生成的跨端视觉合同。 |
| V02 | P0 · 合同 · ✅ 阶段 6 完成 | Android internal `VisualContractActivity` 读取共享 fixture，并渲染生产 `EpubReaderRoute` / `MangaReaderRoute` | reader ID 不再落入 auth fallback；截图使用真实 Compose/WebView reader 结构。 |
| V03 | P1 · 合同 · 🟨 阶段 6 部分完成 | Web 有独立 production build/capture harness；脚本为两端 8 对截图生成 changed-pixel、mean-channel、红色 diff 和并排 review | 已能发现几何回归，但尚无经批准且提交到仓库的 baseline，也没有可跨字体/系统栏可靠执行的自动通过阈值；当前指标只作为人工证据。 |
| V04 | P1 · 🟨 阶段 6 部分完成 | 真实 EPUB 与漫画 fixture 已覆盖 360×800、393×873、412×915 和 800×360；800×360 会进入 action rail 构图 | 不再只验证 synthetic risk fixture；仍缺 800×1280 等真正平板截图和各模式的逐一视觉场景。 |
| V05 | P1 · 🟨 阶段 6 部分完成 | 共享 fixture 已包含 heading、ruby、block image、真实漫画尺寸和 source-page mapping | 内部链接、空章、破损/慢速图片、失败重试、跨卷和横跨页尚未全部进入截图合同。 |
| V06 | P2 · 🟨 手势实机补证 | 物理键语义、进度 round-trip、模式保位和交互阈值有结构/单元测试；API 36 emulator 已通过 CDP touch sequence 验证横/竖排自绘长按、手柄和跨多页扩选 | TalkBack、非 100% 字体缩放、旋转前后截图，以及纳入仓库自动执行的长手势录屏矩阵仍缺失。 |
| V07 | P2 · ✅ 阶段 1 完成 | production reader 不应出现 risk/debug 文案 | EPUB timing/viewport、两类 risk controls、stress publication 和安全测试文案已从 production UI 移除 | 后续视觉基线不会再把实验室控件固化为产品构图。 |
| V08 | P1 · ✅ 阶段 6 完成 | Web 与 Android 从同一 `reader-visual-fixtures.json` 读取场景，图片资源也来自同一组 PNG/SVG | fixture ID 与视觉合同由边界解析测试固定；两端不会因手写两套样例而悄然漂移。 |

建议的最小视觉/行为矩阵：

| 场景 | 360×800 手机 | 800×1280 平板 | 横屏 | 必验状态 |
| --- | --- | --- | --- | --- |
| EPUB Horizontal Scroll | 是 | 是 | 是 | chrome 隐藏/显示、章首、中段、章末拉动 |
| EPUB Horizontal Page turn | 是 | 是 | 是 | 跟手、取消、提交、首末页、跨章 |
| EPUB Vertical Scroll | 是 | 是 | 是 | writing direction、边距、内部链接、选择 |
| EPUB Vertical Page turn | 是 | 是 | 是 | 页序、键盘方向、跨章 |
| EPUB settings/TOC | 是 | 是 | 可选 | 三作用域、确认、重排保位、spring |
| Manga Scroll | 是 | 是 | 是 | 原比例长页、pageScale、loading/error/retry |
| Manga Page turn | 是 | 是 | 是 | RTL/LTR、Single/Double/Original/Adaptive、cover |
| Manga zoom/image menu | 是 | 是 | 是 | pinch anchor、边界 clamp、长按动作 |
| Manga settings/volumes | 是 | 是 | 可选 | 条件项、作用域、跨卷、进度恢复 |

## 15. 推荐实施顺序

### 阶段 1：移除风险 fixture 对生产阅读的污染（✅ 已完成）

- 将 EPUB production document 与 layout lab HTML 分离；真实阅读只渲染真实章节。
- 漫画 unloaded/error 改为明确状态，禁止显示 synthetic manga artwork。
- 把压力 publication、跨页样例选择、blocked-link 测试移到 internal-only reader lab。
- 为初始 reader 请求和单页失败增加 Retry。

验收重点：任何服务器书籍都不会显示仓库自带的虚构正文或漫画。

### 阶段 2：建立共同 reader domain state（✅ 已完成）

- Android reader route 持有全部章节/卷、选中项、相邻项、真实页面元数据和 `contentRevision`。
- 按 revision 读取、保存、flush 并恢复 EPUB/漫画进度。
- 设置变化、旋转和布局变化通过 paragraph/source-page anchor 保位。
- 接上章/卷完成和书籍完成投影。

验收重点：退出重开、旋转、换模式和读到末尾都不丢位置。

### 阶段 3：修正内容语义和服务端请求（✅ 已完成）

- EPUB 接上认证资源、内部 chapter/fragment link、heading/empty/image 规则。
- 漫画用实际 layout/direction/cover 参数重新请求 payload，不在 Single 结果上二次猜测源页。
- 保留真实 source-page mapping、宽高与 selected volume metadata。

验收重点：横跨页漫画、LTR、Original、Double 和含图 EPUB 的内容结果与 Web 相同。

### 阶段 4：补齐阅读导航和设置（✅ 已完成）

- TOC/Volumes drawer、上一/下一章卷、页面 slider、边界 toast。
- EPUB 与漫画的 book/shelf/global 设置，共享全局 Reading panel。
- 选择 Menu 配置、文本动作、图片动作与翻译结果。
- Android 用固定沉浸式 reader 与 chrome/status-bar 联动实现 App 阅读状态。

验收重点：用户不退出 reader 即可完成 Web reader 的主要工作流。

### 阶段 5：对齐手势、响应式构图和动画（✅ 已完成）

- UI 2 秒自动隐藏、手机 top bar、平板侧边 controls。
- 统一 tap zones、drag threshold、direction-aware 360ms page slide 和章节/卷边界方向。
- 对齐 sheet/TOC、selection menu、image menu、loading progress 和 edge pull 时序。
- 校准 EPUB typography/margins 与 Manga scroll/page-turn geometry。

验收重点：阈值、方向、缓存、传输进度和时序由自动化测试固定；同一尺寸、内容和设置的截图 diff 与录屏并排比较进入阶段 6。

阶段 5 自动化证据：

- `./gradlew check lint` 通过。
- `ReaderInteractionModelsTest` 固定 35/30/35 tap zone、8px activation、viewport commit threshold、1.25×方向优势和 zoom anchor/clamp。
- `ReaderContentCoordinatorTest` 覆盖真实漫画传输 progress、EPUB 相邻章节缓存、漫画相邻卷 payload/图片缓存复用。
- `EpubBridgeProtocolTest` 覆盖 chrome、翻页、选择范围坐标和章节边界 bridge event。
- 本阶段只证明静态合同与行为单元；截图/录屏验收明确留在阶段 6，未据此把 R17、E18、ES10、MS05、A01、A02、A07 等项误标为完成。

### 阶段 6：建立自动化回归（✅ 已完成）

- Android internal visual contract 已实现两个 reader scene，并直接渲染生产 `EpubReaderRoute` / `MangaReaderRoute`。
- Web 独立 production harness 与 Android 共用 JSON、PNG/SVG fixture；无需启动 Vite dev server。
- `npm run visual:reader` 会构建两端、在四个合同视口各截取 EPUB/漫画共 16 张截图，再生成 8 组 diff、review 和 `comparison.json`。
- fixture 边界测试固定合同 ID、内容类型和枚举；Android 结构测试明确覆盖四种 EPUB 方向/模式组合，以及全部漫画 layout/direction/cover/orientation 组合不丢源页。
- 实际截图驱动修复了初始 chrome、章首误恢复、status-bar 避让、Scroll 纵向边距与进度 pill 高度。
- 视觉输出位于忽略提交的 `build/visual-contract/`；像素指标是人工审查证据，不作为系统栏、字体抗锯齿或平台字体度量的自动通过阈值。
- 自绘选择已补充 API 36 emulator 的横排/竖排真实 touch sequence 和截图检查；内部链接、失败重试、旋转、TalkBack 与完整连续手势矩阵仍沿用既有单元/结构验证或留在 V05/V06，不因本阶段完成而误标为自动视觉验收。

### 阶段 7：统一 App 阅读器 chrome、目录、进度与设置（✅ 源码和单元测试完成）

- Android reader 进入即隐藏 status/navigation bars；中央单击显示 chrome 时只恢复 status bar，header surface 覆盖 status-bar inset，退出 reader 恢复两条系统栏。
- 删除 mobile header、tablet rail、EPUB bridge、漫画 Page turn/Scroll 中的全屏按钮与 double-tap 行为；设置页也不再显示 Double-tap fullscreen。
- TOC/Volumes 从 bottom sheet 改为 Web 同构的右侧 320dp / 80vw drawer，支持 active group 默认展开、折叠和 active item surface。
- 进度控件改成自绘 8dp track / 16dp 圆形 thumb，补齐 subtle border、最近页取整与 RTL/竖排反转测试。
- EPUB/Manga settings 改用 12dp card、响应式 grid、dropdown、28dp color dot、32dp step button、48×24 switch，并把 Default 移到 sheet 底部。
- `:feature:reader:testDebugUnitTest`、`:app:testDebugUnitTest`、两模块 `lintDebug` 与 `:app:assembleInternal` 通过；API 36 模拟器已刷新 8 组共同 reader 截图，并在 393×873 手工复核 TOC、EPUB/Manga settings 与 status-bar/header 连续底色。
- TOC/settings 手工截图位于忽略提交的 `build/visual-contract/android/`，尚未成为有固定场景 ID 的正式 V04 矩阵，因此本文把源码/实图复核与可重复合同覆盖分开记录。

### 本轮：重做 EPUB 分页与页内翻页轨道（✅ 算法、构建与模拟器手势验证完成）

- Page turn 不再使用 CSS columns；`reader-pagination.js` 移植 Web 的节点测量、grapheme 拆分、ruby 原子范围、视觉行回退与图片稳定化，`reader-kinsoku.js` 单独维护日文禁则提示。
- `reader.js` 保存当前章节的独立 page node 列表；拖动、侧边点击和进度跳转都同时挂载当前页/目标页，并通过 360ms page-track transform 提交或回弹。
- API 36、393×873 模拟器已验证横排下一页从右侧进入、竖排下一页从左侧进入；真实单指拖动和侧边点击均正确提交，2,000 段 fixture 可完成横排/竖排分页。
- 无保存位置时以超长标题 fixture 验证仍停在 page 0，不会因随后的 layout config 把 paragraph 0 误当作恢复目标而跳过章标题。
- JS 语法检查、`git diff --check`、ESLint、`:feature:reader:testDebugUnitTest`、`:app:testDebugUnitTest`、`:feature:reader:lintDebug`、`:app:assembleInternal` 与 8 组 Android/Web 视觉合同比较均已通过。

## 16. 达成“几乎一致”的完成条件

以下条件同时满足后，才适合把阅读器 parity 标为完成：

1. ✅ Android 不再呈现任何风险验证 fixture 内容或 debug 控件。
2. 🟨 同一本 EPUB 的章节、heading、图片、内部链接和空态正确，四种模式均可用；E08/E09 的确定性分页、page surface 与前后章节 layout cache 已对齐，四模式完整视觉矩阵仍待完成。
3. ✅ 同一本漫画在 Adaptive/Original/Single/Double、RTL/LTR 和 cover pairing 下产生与 Web 相同的源页语义。
4. ✅ 两端从相同 revision 和 progress 打开时落在相同章节/卷及近似段落/源页。
5. ✅ 设置作用域、持久化、重置与冲突确认一致；平台专属设置仍保持独立。
6. 🟨 TOC、进度条、设置结构、章/卷边界、翻页、选择菜单、图片菜单、加载/失败/重试和沉浸式阅读结果已在源码层对齐；仍缺 V04–V06 所列的完整视觉/手势矩阵。
7. 🟨 手机 portrait/landscape 已有截图证据；真正平板视口、全部模式和状态尚未通过截图验收。
8. 🟨 产品动画的状态、方向、阈值、时长和 easing 有明确合同；退出与跨内容轨道以及并排录屏仍未完成。
9. ✅ Android reader 用户文案进入 resources，并与 Web message catalog 保持同一英文源文案。
10. ✅ `reader-overlay` 与 `manga-reader-overlay` 能在两端生成真实场景截图，而不是 fallback 场景。

## 17. 主要源码索引

### Web

- 路由状态：`src/app/router/useReaderRouteViewModel.ts`、`useMangaReaderRouteViewModel.ts`
- 阅读器外壳：`src/features/reader/components/ReaderOverlay.tsx`、`MangaReaderOverlay.tsx`
- EPUB 分页：`ReaderHorizontalPageTurn.tsx`、`ReaderVerticalPageTurn.tsx`、`readerPageDom.ts`、`readerPageHtml.ts`
- 翻页手势：`useReaderPageTurnInteraction.ts`、`useMangaReaderPageTurnInteraction.ts`、`useReaderPageSlide.ts`
- TOC/进度：`ReaderTocDrawer.tsx`、`ReaderPageProgress.tsx`
- 设置：`ReaderSettingsSheet.tsx`、`MangaReaderSettingsSheet.tsx`、`appearanceSettings.ts`、`mangaAppearanceSettings.ts`
- 选择与图片动作：`ReaderSelectionContextMenu.tsx`、`MangaImageContextMenu.tsx`
- 进度：`useReadingProgress.ts`、`readingProgressRestore.ts`
- 全局设置：`ReadingSettingsPanel.tsx`、`MenuSettingsPanel.tsx`
- 视觉 fixture 与 harness：`src/features/reader/models/readerVisualContractFixtures.ts`、`scripts/visualContract/`

### Android

- app 接线：`android/app/src/main/java/app/koyomi/android/KoyomiApp.kt`、`ReaderDestinations.kt`、`KoyomiAppViewModel.kt`
- reader 协调：`ReaderContentCoordinator.kt`、`ReaderPayloadCache.kt`、`ReaderPreferencesCoordinator.kt`、`ReaderActions.kt`
- 共同外壳、目录、进度、设置、图标与 motion：`ReaderChromeComponents.kt`、`ReaderNavigationComponents.kt`、`ReaderSettingsComponents.kt`、`ReaderIcons.kt`、`ReaderModalSurfaces.kt`
- 网络请求：`android/shared/src/commonMain/kotlin/app/koyomi/shared/network/KoyomiApiClient.kt`
- EPUB：`android/feature/reader/.../epub/EpubReaderScreen.kt`、`EpubReaderViewModel.kt`、`EpubSettingsSheet.kt`、`EpubTypographySettings.kt`、`RestrictedEpubWebView.kt`
- EPUB assets：`android/feature/reader/src/main/assets/reader/reader.html`、`reader.css`、`reader.js`、`reader-pagination.js`、`reader-kinsoku.js`
- Manga：`android/feature/reader/.../manga/MangaReaderScreen.kt`、`MangaPageTurnContent.kt`、`MangaScrollContent.kt`、`MangaReaderViewModel.kt`、`MangaPageArtwork.kt`
- Manga settings：`android/feature/reader/.../manga/MangaSettingsSheet.kt`
- Android 全局设置：`android/feature/settings/.../SettingsModels.kt`、`SettingsScreen.kt`、`ReaderSettingsPanels.kt`
- 视觉合同：`android/app/src/internal/.../VisualReaderFixtures.kt`、`VisualReaderScenarios.kt`、`VisualContractActivity.kt`

### 共享视觉证据

- 场景数据：`design/fixtures/reader-visual-fixtures.json`
- 图像资产：`design/fixtures/reader-epub-illustration.*`、`reader-manga-page.*`
- 合同：`design/visual-test-contract.json`
- 生成命令：`npm run visual:reader`
- 本地输出：`build/visual-contract/{web,android,diff,review}/` 与 `comparison.json`
