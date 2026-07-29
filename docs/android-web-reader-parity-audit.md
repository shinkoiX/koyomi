# Android / Web 阅读器一致性审计

- 审计日期：2026-07-29
- 比较基线：当前仓库中的 Web 阅读器与 Android Milestone 3 Connected Alpha
- 范围：从进入阅读器开始的 EPUB、漫画、共同阅读器设置、进度、选择菜单、加载反馈与动画
- 明确排除：阅读器以外的页面、文档明确不做的能力、Android 设备专属能力，以及本文第 3 节列出的浏览器/系统表现

## 1. 结论

截至阶段 4，Android 已移除生产阅读器中的风险验证内容，建立 revision-aware 阅读进度与章节/卷状态，并对齐 EPUB 的内容语义、完整排版设置、目录导航和选择动作，以及漫画的服务端布局、卷导航、图片动作与有界预取。Book / Shelf / Global 设置、全局 Reading / Menu 面板、流式翻译和沉浸式全屏也已接通；剩余差异主要集中在确定性 EPUB 分页、工具栏自动显隐、手势几何、响应式构图、方向感知动画和跨端视觉回归。

最优先的差异如下：

1. Android 顶栏、底栏和缩放控件仍长期显示；Web 阅读器默认隐藏或在 2 秒无活动后隐藏，手机与平板/桌面还有不同的控件构图。
2. Android EPUB 仍依赖 CSS columns，而 Web 使用确定性 DOM 分页；触摸跟手翻页、Scroll 边缘拉章和物理键行为仍未实现。
3. Android 漫画已有相邻页预取、卷导航、图片菜单和进度滑杆，但仍缺相邻卷 payload 预热、方向感知的 360ms 跟手翻页、受 viewport 边界约束的缩放平移，以及最终连续滚动几何。
4. 设置、目录、选择菜单和图片菜单的主要工作流已闭环，但 Material sheet、浮层位置、响应式密度与 Web 的 Koyomi motion/geometry 仍需阶段 5 校准。
5. `design/visual-test-contract.json` 已声明 `reader-overlay` 与 `manga-reader-overlay`，但 Android 的视觉合同 Activity 尚未实现这两个场景；当前也没有 Web 基线截图 diff，因此不能仅凭源码宣称视觉“几乎一致”。

若目标是“几乎一致”，应先修复正文/页面语义和状态模型，再校准外壳、交互与动画。直接微调当前风险验证 UI 的间距和颜色会固化错误结构。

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
- 系统状态栏、导航栏、窗口 inset、系统返回手势、系统分享面板和通知渠道的具体外观。

Web 的缓存字节预算、预读数量和 Android 的下载/离线设置不要求做成同一套界面；但用户可见的加载、失败、重试和相邻页切换体验仍在比较范围。

### 3.4 浏览器或系统独有表现

- 鼠标 hover、右边缘 peek、鼠标翻页指针、滚轮和 Ctrl+滚轮的逐项复制。
- “在新标签页打开”的字面动作；Android 只需提供合适的原生等价结果。
- 双击这个浏览器手势本身；共同目标是阅读时能进入/退出沉浸式全屏。
- Web Selection 与 Android 原生选择手柄、系统 ActionMode、惯性滚动、涟漪、键盘和系统底部抽屉的底层绘制。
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
| R04 | P0 · ✅ 阶段 4 完成 | EPUB 目录或漫画卷抽屉显示全部项、当前项和分组，并可直接跳转 | Android 目录/卷抽屉显示全部项、major title 分组、当前项、完成态和页数，并可直接跳章/卷 | 显式目标优先于旧进度恢复，抽屉跳转不会被已存位置覆盖。 |
| R05 | P0 · 🟨 阶段 4 部分完成 | 到边界可进入相邻章节/卷；滚动模式有显式按钮或拉动切换，分页模式直接过渡 | Android 的显式前后操作可跨章/卷，并在整本边界提示；Scroll 边缘拉动和方向感知过渡尚未实现 | 主要连续阅读结果已闭环；手势阈值、回弹和过渡由阶段 5 继续。 |
| R06 | P1 · M5 | 初次打开与无活动 2 秒后隐藏 UI；点正文中央切换；文字选择存在时 EPUB 不自动隐藏 | 顶栏、底栏、调试 chip 和漫画缩放 pill 始终可见 | Android 正文长期被 chrome 覆盖/压缩，阅读沉浸感明显不同。 |
| R07 | P1 · 合同 · 静态推断 | 手机显示顶部轻色栏；`md` 起改为右侧 56×56 操作 rail，正文获得更完整空间 | 手机和平板都使用同一个全宽顶部栏与底部 pill | 响应式信息层级未对齐；Android 平板没有 Web 的侧边控件构图。 |
| R08 | P1 · 🟨 阶段 4 部分完成 | 手机顶部居中显示“书名（12px 大写/字距）+ 当前章/卷名（14px 加粗）”，有目录与设置 | EPUB 和漫画都显示书名 + 当前章/卷名，并提供目录/卷与设置入口 | 信息内容已对齐；字重、字距、居中方式和平板构图仍在阶段 5 校准。 |
| R09 | P1 · 🟨 阶段 1 部分完成 | 加载和错误都在阅读器 surface 内；错误卡有 Retry | Android 初始请求失败已可原地 Retry 并保留返回动作 | 重试行为已闭环；错误卡的几何、颜色和 reader chrome 层级仍待视觉阶段。 |
| R10 | P1 · 🟨 阶段 1 部分完成 | 内容加载后，单页图片仍有独立 loading/progress/error/retry | Android 现在按页保存 loading/error，失败页直接显示错误和 Retry | 单页失败不再写入不可见的全局错误，也不再伪装成正文；逐请求传输 progress 仍由 MI03 追踪。 |
| R11 | P1 · 合同 · ✅ 阶段 4 完成 | 支持阅读器内进入/退出全屏，并在关闭 reader 时退出全屏 | 两类 Android reader 都有显式全屏按钮；启用对应偏好时中央双击/双点也可切换，并在离开 reader 时恢复 system bars | 使用 Android 沉浸式 system-bars controller 实现共同结果，系统栏具体绘制仍按第 3 节排除。 |
| R12 | P1 · M5 · 🟨 阶段 4 部分完成 | 预读相邻章节/卷，切换时使用缓存 payload 与图片 | 漫画现在预取当前 display page 前 2、后 6 页，并使用 24 项有界内存窗口；EPUB 章节和相邻卷 payload 尚未预热 | 连续漫画翻页的等待基础已改善；跨章/卷无等待切换仍待后续。 |
| R13 | P2 · ✅ 阶段 4 完成 | 分页模式显示当前/总页、百分比和可拖动进度 slider；RTL 时 slider 方向反转 | EPUB 与漫画底栏都显示当前/总页、百分比和可拖动 slider；竖排 EPUB 与 RTL 漫画反转 slider 方向 | slider 直接跳转 renderer page/display page；视觉几何由 R18 继续追踪。 |
| R14 | P2 · ✅ 阶段 4 完成 | 到第一/最后一页继续翻时显示 2.4 秒 toast | Android 在没有相邻章/卷时显示同样持续 2.4 秒的边界 toast | EPUB 与漫画共用 `ReaderBoundaryToast`。 |
| R15 | P2 · 合同 · M5 | 分页模式支持 PageUp/PageDown、Space 和方向相关箭头键 | Android reader 未处理物理键 | 带键盘的平板/折叠设备行为缺失；这是 ADR 0022 指定能力，不属于系统 UI 排除项。 |
| R16 | P2 · ✅ 阶段 4 完成 | 阅读器可见文案来自 `readerMessages.ts`，复数和替换文本集中管理 | Android reader、设置、动作、翻译、边界和无障碍操作文案均来自 feature string resources | 动态书名、章/卷名、页数和百分比保留为数据插值，不再散落产品英文文案。 |
| R17 | P3 · 静态推断 | 手机顶部栏为 `bg-surface/95`、1px border、shadow、blur，水平 24 / 垂直 16 | EPUB 为 0.96 白色、2dp elevation、水平 8 / 垂直 6；漫画为 0.72 黑色 overlay、无对应 border/blur | 即使都显示，透明度、留白、高度、边界和前景色也明显不同。 |
| R18 | P3 · 静态推断 | 底部进度 pill 最大宽 512、水平 16 / 垂直 8、底距 24，包含 slider | Android pill 内容宽自适应、底距 12，只含箭头和文本 | Android 控件更短、更靠底且操作结构不同。 |
| R19 | P2 · M5 | EPUB Scroll 向前滚动超过 20px 会立即隐藏 chrome；其余活动重置 2 秒计时 | Android滚动不改变 chrome 可见性 | 除定时器缺失外，滚动方向触发的显隐反馈也缺失。`handleReaderScroll` |

## 6. EPUB 正文与排版

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| E01 | P0 · ✅ 阶段 1 完成 | 只渲染服务器选中章节的标题与正文片段 | Android production HTML 现在只含章节标题、真实 `chapter-body` 和空态；Aiko/实验室正文、作者、结尾与测试外链均已删除 | 真实章节不再混入任何风险验证 fixture。 |
| E02 | P0 · ✅ 阶段 1 完成 | 空章节显示集中定义的 Empty chapter 文案 | Android 空片段列表现在显示 `This chapter is empty.`，不再回退到样例书 | 内容正确性已闭环；文案统一可在后续 i18n 阶段继续校准。 |
| E03 | P0 · ✅ 阶段 4 完成 | 章节列表、相邻章 ID 和当前章由 route view model 持有，可直接切换 | `EpubPublication` / ViewModel 持有全部章节，并通过目录或页边界直接加载明确 chapter/fragment | 直接切章与内部链接共用 typed content request；相邻章节预读仍由 R12 单独追踪。 |
| E04 | P1 · ✅ 阶段 3 完成 | 第一段若等于章节标题或带 heading marker，会避免重复标题；后续 heading 使用 section 样式 | Android 识别服务端 heading marker 与首段标题文本，将真实段落映射为 `p/h2` 并隐藏重复的固定章标题 | 章节标题去重与章节内 heading 层级已按同一内容规则处理。 |
| E05 | P1 · ✅ 阶段 2 完成 | 每个正文片段映射为带稳定 paragraph index 的 `<p>` 或 heading，进度和选择能定位到段落 | Android 每个真实 fragment 现在带稳定 `data-reader-paragraph-index`，bridge 上报索引与像素偏移 | 进度、重排和旋转都使用段落锚点；heading 元素语义仍由 E04 单独追踪。 |
| E06 | P1 · ✅ 阶段 3 完成 | 服务端重写 EPUB 内部资源与章节链接；正文图片有 inline/block 分类、尺寸约束和分页避让 | Android 通过受限 appassets origin 代理认证资源请求，并区分 inline/block image、约束尺寸和避免 illustration block 分页拆分 | 真实 EPUB 图片保持 WebView 网络隔离，同时通过已认证 API 客户端加载。 |
| E07 | P1 · ✅ 阶段 3 完成 | 同章/跨章内部链接会导航到目标 chapter + fragment 并恢复位置 | Android 同章链接定位 fragment，跨章链接通过 typed bridge 重新加载目标章并在 layout 后应用 fragment | 外部 URL 仍被阻止；合法 EPUB 目录、脚注和章内锚点已可用。 |
| E08 | P1 | 分页由 DOM 测量器确定；按 grapheme 安全拆分，处理 ruby、禁则、heading 与图片避让，并缓存 layout | Android 依赖 CSS columns 和 `ceil(scrollExtent / viewportExtent)` | 页数、断点、孤行/标题位置、ruby 和图片跨页结果都会与 Web 不同。字体渲染可不同，但算法级差异不在排除范围。 |
| E09 | P1 | 横向与竖向 page turn 都由受控 page surface 呈现，每页是可定位、可缓存的独立 DOM 结果 | Android把整章放在一个 `overflow:hidden` 的 CSS multi-column document 中，只从 `scrollWidth / viewportWidth` 推导页数 | Android没有同构的页面节点、分页完成状态或局部 page cache；只能通过底部箭头程序化滚动整份文档。 |
| E10 | P1 · ✅ 阶段 2 完成 | 改字体、间距、边距、方向或模式前先捕获位置，重排后恢复同一段落/源位置 | Android JS 在应用 direction/mode 前捕获当前段落，并在 layout 完成后恢复 | 现有设置变化不再把 `pageIndex` 清零；后续新增 typography/margin 设置复用同一路径。 |
| E11 | P1 · ✅ 阶段 2 完成 | viewport/appearance 改变后尽量保持可读锚点 | ResizeObserver 在尺寸变化前保存当前段落/偏移，ViewModel 也跨 WebView 重建保留位置 | 旋转、分屏或 renderer 重建会回到同一段落，而不是章首。 |
| E12 | P2 · ✅ 阶段 4 完成 | 默认 18px serif、line-height 1.75、letter-spacing 0、paragraph spacing 0、content width 42rem | Android 共享默认值与 CSS variable 已使用相同 18 / 1.75 / 0 / 0 / 42 数值 | 默认排版参数与服务器/Web 设置合同一致。 |
| E13 | P2 · 🟨 阶段 4 部分完成 | 默认横向边距 1.5rem、上下 4rem；四种模式有独立可调边距和锁定关系 | Android 已消费四种模式各自的可调边距与锁定值；CSS-columns 的 column width/gap 几何仍不同 | 设置值与作用语义已闭环，最终每页内容框留给阶段 5 截图校准。 |
| E14 | P2 · 🟨 阶段 4 部分完成 | 章节标题默认至少 26px、sans、700、居中、line-height 1.2 | Android 真实章标题为约 26.4px sans、700、居中，颜色跟随正文；line-height 仍为 1.25 | 信息组成和主要字号已对齐，剩余行高/间距是阶段 5 微调项。 |
| E15 | P2 · ✅ 阶段 4 完成 | Web 对 vertical writing 设置 mixed orientation，并为段距/标题距切换到左边距 | Android vertical reader 使用 `writing-mode: vertical-rl`、`text-orientation: mixed`，并把段距和标题距切到左边距 | 竖排设置也使用对应 vertical scroll/page-turn margins。 |
| E16 | P2 · ✅ 阶段 4 完成 | Web light/warm/dark 背景和 primary/secondary/tertiary/white 字色联动 | Android 动态应用三种背景、四种字色，heading 跟随正文色，dark surface 同步声明 dark color scheme | reader Compose surface 与 WebView document 使用同一 appearance state。 |
| E17 | P2 · ✅ 阶段 4 完成 | Web 支持 serif/sans/mono、12–28px 字号、1.3–2.2 行高、0–4rem 段距、0–0.12em 字距、30–56rem 行宽 | Android 设置面板提供相同枚举、范围和步进，并把值传给 WebView CSS variables | 修改前捕获锚点，重排后恢复到同一段落。 |
| E18 | P2 · 🟨 阶段 3 部分完成 | Web 正文选择色、链接、ruby、inline image 和 block image 都有产品级样式/行为 | Android 已显式设置链接、ruby/rt、inline image、block image、anchor target 与 illustration block 样式 | 语义与基础样式已补齐；精确颜色、间距和分页观感仍纳入阶段 5 截图校准。 |
| E19 | P3 | Web light reader surface 使用语义 token；正文 primary text 也来自 token | Android 已动态消费 appearance，但 WebView 的主题枚举仍在 Kotlin 映射为独立 hex | 行为已动态化；未来 token 变更仍可能让 WebView 色值漂移。 |
| E20 | P1 | Web Scroll 是连续阅读；没有固定的逐 viewport 翻页箭头，章边界使用章节导航/拉动 | Android在 Horizontal/Vertical Scroll 中仍常驻页码 pill，箭头每次平滑跳一个 viewport extent | Android把 Scroll 同时做成了离散分页控制，底部结构和滚动结果都与 Web 不同。 |

## 7. EPUB 翻页、章节切换与选择行为

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| EI01 | P1 · 合同 · M5 | 分页触摸左右 35% 为翻页区，中间 30% 为 UI 区；拖动超过 8px 后页面跟手 | Android EPUB 没有正文 tap-zone 或 Compose 翻页手势，只能滑 WebView 或点底部箭头 | 主要手机翻页行为缺失。 |
| EI02 | P1 | Web 拖动提交阈值为 `clamp(14vw, 36px, 80px)`；快速滑动为横向至少 50px 且方向优势 1.25× | Android EPUB 没有对应提交/回弹模型 | Web 的跟手、取消与提交手感无法出现。 |
| EI03 | P1 | 翻页 settle 为 360ms，`cubic-bezier(0.22, 1, 0.36, 1)`，方向与横排/竖排一致 | Android 调用 WebView `scrollTo(..., behavior: "smooth")`，时长和曲线由内核决定 | 无法与 Web 保持可预测的方向和节奏。 |
| EI04 | P1 · 🟨 阶段 4 部分完成 | 下一章/上一章分页过渡同样按方向滑动，并在过渡期间锁定冲突输入 | Android 已能在页边界加载相邻章，但目的地内容直接替换 | 跨章结果已实现；方向 slide 与过渡输入锁留给阶段 5。 |
| EI05 | P1 | Scroll 模式在边缘拉动 48px 触发相邻章，阻尼约 0.78；取消时 160ms 回位 | Android 只执行普通 WebView 滚动 | 没有拉动指示、触发阈值、阻尼、取消动画或切章。 |
| EI06 | P1 · 合同 · M5 · 🟨 阶段 4 部分完成 | 触摸长按与跨页拖动形成选择；浮动菜单最多显示配置的四个动作 | Android 使用 WebView 原生选择范围和完整跨页文本，并显示最多四个 Koyomi 产品动作 | 操作闭环已建立；菜单尚未按 range 上/下方锚定，原生手柄外观继续排除。 |
| EI07 | P1 · ✅ 阶段 4 完成 | Copy、Search、ChatGPT、Share、Translate 按全局配置顺序和 enabled 状态出现 | Android 读取同一服务器 Menu 配置，按顺序、enabled 和翻译能力显示 Copy/Search/ChatGPT/Share/Translate | Copy、系统浏览器搜索、ChatGPT app/web 与系统分享均消费完整选择文本。 |
| EI08 | P1 · ✅ 阶段 4 完成 | Translate 显示加载/流式结果、错误与可关闭 dialog；Search/ChatGPT 使用完整选择文本 | Android 不再截断选择文本；翻译 dialog 显示流式 delta、完成/错误、复制、关闭与 OpenAI model 切换重试 | SSE 事件与 Web 使用同一 `/api/reader/translate` 合同。 |
| EI09 | P2 · 🟨 阶段 4 部分完成 | 选择菜单根据 range 位置在上/下方浮动，100ms 线性淡入；选择存在时阻止误翻页和自动隐藏 | Android 已用产品 action surface 替代文本预览，但目前固定在底部附近 | 动作内容已对齐；range 锚点、100ms 动画和 chrome 输入协调留给阶段 5。 |
| EI10 | P2 · ✅ 阶段 1 完成 | 用户通过真实长按/拖动建立选择 | Android production 已移除 “Select sample across pages” 和 fixture range，只有真实 WebView 选择能触发菜单 | 样例选择仍只存在 internal reader lab。 |
| EI11 | P2 · ✅ 阶段 3 完成 | 内部链接点击与翻页/选择冲突由 reader click guard 处理 | Android document click listener 只接管 link；同章定位 fragment，跨章发出 typed navigation event，外链阻止 | 链接点击不再被当作普通正文点击，也不再统一丢弃合法内部导航。 |
| EI12 | P2 · 🟨 阶段 4 部分完成 | 横排与竖排使用对应方向的上一/下一键、动画和 slider 方向 | Android 已反转竖排 EPUB slider，但底部前后图标仍固定为水平左右箭头 | 快速跳页方向已正确；图标与动画方向留给阶段 5。 |

## 8. EPUB 设置 UI

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| ES01 | P0 · 合同 · ✅ 阶段 4 完成 | 设置具有 This book / Current shelf / Global 作用域；切高层作用域前可确认清除更具体 override | Android 单书 override 按 server profile + book 持久化在本地，Shelf/Global 使用同一服务器 API；切高层前显示确认 | 加载时自动选择实际生效的最具体作用域，单字段更新只改变对应 override key。 |
| ES02 | P1 · 🟨 阶段 4 部分完成 | 45vh、最小 320px、最大宽 672px 的产品设置 sheet，顶部有标题和关闭按钮 | Android 使用 45% 高、最小 320dp 的 `Reading Settings` sheet，并有 Default、作用域和显式关闭 | 主要结构与高度已对齐；最大宽、drag handle、scrim 和 motion 仍是阶段 5 视觉项。 |
| ES03 | P1 · ✅ 阶段 4 完成 | Typography & Colors、Spacing、Reading Direction、Reading Mode、Margins 分组 | Android 现在具有同样五组设置及共享标题层级 | reader 内与 Settings / Reading 入口复用同一 sheet。 |
| ES04 | P1 · ✅ 阶段 4 完成 | 可调字号、字体、字色、背景、行距、段距、字距、内容宽度 | Android 提供相同枚举、数值范围和步进，并实时驱动 WebView | 服务器设置可跨设备消费。 |
| ES05 | P1 · ✅ 阶段 4 完成 | 四种方向/模式组合分别维护相关边距，可锁定左右或上下联动 | Android 提供 horizontal/vertical × scroll/page-turn 对应边距，并支持水平/垂直锁定 | 只编辑当前组合的相关 margin record。 |
| ES06 | P1 · ✅ 阶段 4 完成 | `Default` 只重置当前作用域，并同步到正确存储 | Android Default 分别清单书 override、删除 shelf 设置或写回 global defaults | 重置结果由 effective settings 立即反映。 |
| ES07 | P2 · ✅ 阶段 4 完成 | 设置修改后在同一阅读锚点重排 | Android 在应用 direction/mode/typography/margin 前捕获段落锚点，重排后恢复 | 设置预览不再跳章首。 |
| ES08 | P2 | 浏览器非 standalone 时可显示“双击全屏”设置 | Android 不需要复制这个字面设置 | 本行按平台边界排除；Android 仍需用合适手势/按钮提供 R11 的沉浸式结果。 |
| ES09 | P2 · ✅ 阶段 1 完成 | 没有风险测试按钮和安全实现说明 | Android production sheet 已移除 2,000 段压力书、样例选择、外链测试和 security debug 文案 | 风险验证控件不再暴露给正式阅读用户。 |
| ES10 | P3 · 静态推断 | 设置项使用 2 列响应式 grid、12px panel radius、8px 加减按钮和 accent selected state | Android 使用横向 FilterChip，窄屏可能一行挤入全部 enum | 即使只比较现有 direction/mode，控件类型、密度和换行方式也不同。 |

## 9. 漫画页面语义与布局

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| M01 | P0 · ✅ 阶段 3 完成 | 每次 payload 请求带实际 resolved layout、page-turn direction 和 cover pairing | Android 将当前 Original/Single/Double、RTL/LTR 与有效 cover pairing 直接写入 reader API query | 请求参数不再固定为 Single/RTL/cover separate。 |
| M02 | P0 · ✅ 阶段 3 完成 | `Original` 保留源图；`Single` 按方向拆开横向跨页图；`Double` 保留跨页图并组合普通双页 | Android 将服务器每个最终 display page 作为唯一 spread，不再对 Single payload 本地二次拆分或配对 | Original、Single、Double 和 LTR 的源图处理全部由共同服务端布局实现决定。 |
| M03 | P0 · ✅ 阶段 3 完成 | 服务器 payload 具有真实页面顺序、源页 offset、卷 ID/标题和布局结果 | payload 与 Android model 现在传递真实 display index、`sourcePageIndexes`、最终像素宽高、卷 ID/标题和全部卷 | Android 直接使用最终显示图比例和真实 source-page mapping。 |
| M04 | P0 · ✅ 阶段 1 完成 | 失败或尚未加载的页显示加载/错误状态，不伪造正文 | Android 已删除 `GLASS HARBOR / CHAPTER 01 / SFX` 合成漫画；未加载、请求失败和解码失败分别显示明确状态 | 用户不会再把 fixture 当作真实页面。 |
| M05 | P0 · 🟨 阶段 4 部分完成 | reader 持有全部卷、当前卷标题与相邻卷 payload，可在 reader 内切换 | Android 卷抽屉、顶栏和边界操作已直接切换卷并保持请求选项；相邻卷 payload 尚未预热 | reader 内连续跨卷已实现；无等待跨卷基础仍由 R12 追踪。 |
| M06 | P1 · ✅ 阶段 3 完成 | Adaptive 在 viewport 至少 1024px 时解析为 Double，否则为 Single，并保持 source page | Android 使用相同 1024dp breakpoint 解析 Adaptive，并在宽度导致服务端 payload 改变时传递当前 source-page anchor | 800dp 横屏保持 Single；达到阈值后切 Double 也不会回卷首。 |
| M07 | P1 · ✅ 阶段 3 完成 | Page layout 变化后把当前 source page 映射到新 display page | Android 在 layout、direction、cover pairing 与旋转前捕获 source page + split offset，并在新服务端 payload 上映射到对应 display page | 本地与服务端重排都保持同一源页位置。 |
| M08 | P1 · 🟨 阶段 4 部分完成 | Scroll 为连续页栈：pageScale 默认 100%，图片宽 100%、高 auto，每页最小 60vh | Android Scroll 现按服务端图片比例连续堆叠，并以 60%–160% pageScale 改变宽度；最小高度和超宽页裁切仍需实机校准 | 已移除固定 88% 单屏卡片几何，最终尺寸留给阶段 5 截图。 |
| M09 | P1 | Page turn 页面可使用几乎完整 `100dvh`，手机横向 padding 0、桌面 24px | Android 始终在内容外加水平 14dp、垂直 72dp | 图片长期避让始终可见的 chrome，显示面积明显更小。 |
| M10 | P1 · ✅ 阶段 3 完成 | Double 页由服务器按真实页语义合成，普通双页之间没有 Android 自加的 3dp 黑缝 | Android 将服务端合成后的 Double display page 作为单张 bitmap 呈现 | Android 不再给双页结果添加本地 child gap。 |
| M11 | P1 · ✅ 阶段 4 完成 | white / gray / black 背景都可选择并立即应用 | Android 设置和 reader surface 共享 white/gray/black 语义色并立即更新 | loading surface 的最终对比度仍可在阶段 5 视觉校准。 |
| M12 | P1 · ✅ 阶段 4 完成 | pageScale 60%–160%，5% 步进，影响 Scroll 页栈宽度和 Page turn 图片最大高度 | Android 提供相同 60%–160%、5% 步进并作用于 Scroll 宽度和 Page turn image scale | pageScale 与 1×–4× 临时手势 zoom 保持独立。 |
| M13 | P2 · ✅ 阶段 4 完成 | Pair cover 只在 resolved Double 时显示并影响服务端组合 | Android 仅在 resolved Double 时显示 Pair cover，并只在 Double 请求传值 | Adaptive 使用共同 1024dp breakpoint 决定显隐。 |
| M14 | P2 · ✅ 阶段 4 完成 | Page-turn direction 只在 Page turn 模式显示 | Android 仅在 Page turn 显示 RTL/LTR，并把值传给服务端和交互层 | Scroll 不再显示无效方向控制。 |
| M15 | P2 · ✅ 阶段 4 完成 | 当前页以源页 offset 计算，跨布局和双页仍能表达真实页码 | Android 进度恢复使用 source page + split offset，底栏 slider 则使用当前服务端 display page 数 | 与 Web 一样，保存语义稳定于源页，当前阅读控件操作 display payload。 |
| M16 | P2 · ✅ 阶段 4 完成 | 页面 alt 使用当前卷标题和可见页序号 | Android 图片 content description 使用真实卷标题 + 当前 display page 序号 | 不再暴露 synthetic `Cover` / `Page N` 无障碍文案。 |
| M17 | P3 · 静态推断 | Web Scroll 手机顶部 padding 80、底部 64，桌面顶部 40、水平 24 | Android列表从窗口顶端开始，内容被 0.72 黑色顶部栏覆盖 | 第一页顶部和最后一页底部的留白/遮挡关系不同。 |

## 10. 漫画加载、翻页、缩放与图片动作

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| MI01 | P0 · 🟨 阶段 1 部分完成 | 页图片状态区分 queued/loading/loaded/error，错误页有 Retry | Android active spread 的页面现在有独立 loading/error state，错误页可 Retry 并在成功后替换为真实图片 | loading/error/retry 已闭环；queued 与传输 progress 的细分状态仍待图片调度层。 |
| MI02 | P1 · 🟨 阶段 4 部分完成 | 默认保持当前页、前方 6 页、后方 2 页，并限制并发与缓存预算；相邻卷也预热 | Android 请求当前 display page 前 2、后 6 页，并用 24 页有界内存窗口；尚未预热相邻卷 payload | 同卷连续翻页已具备预取，跨卷预热仍缺。具体缓存设置 UI 按第 3 节排除。 |
| MI03 | P1 · 🟨 阶段 1 部分完成 | loading card 显示页码、百分比、字节/速度；150ms progress bar；失败按钮明确 | Android 已显示页码 loading、明确错误和 Retry，但当前 HTTP byte API 尚不提供传输进度 | 已消除虚构正文；百分比、字节/速度和 150ms progress bar 仍待后续网络加载层。 |
| MI04 | P1 | Page turn 拖动时下一页跟手，松手后 360ms 方向感知 slide | Android页面不跟手，提交后只做 200ms crossfade | 翻页的空间方向和手势反馈完全不同。 |
| MI05 | P1 | 横向拖动启用阈值 8px；提交阈值 `clamp(14vw,36,80)` 或 50px/1.25× swipe | Android累计水平拖动超过 72dp 后提交 | 不同屏宽、慢拖和斜向拖动的结果不同；Android也没有取消回弹视觉。 |
| MI06 | P2 | 点击区是左 35% / 中 30% / 右 35% | Android是精确三等分 | 细小但可感知：Android 中央 UI 区约多 3.3%，两侧翻页区各少约 1.7%。 |
| MI07 | P1 · ✅ 阶段 4 完成 | 到当前卷边界继续翻会显示 toast 或过渡到相邻卷 | Android 有相邻卷时直接加载前/后卷，无相邻卷时显示 2.4 秒边界 toast | 页内与跨卷均保持当前 layout/direction/cover 请求选项。 |
| MI08 | P1 | pinch 以手指中心为锚点，平移受图片/viewport 边界约束，图片不能完全拖出屏幕 | Android把 `panChange` 直接累加到 translation，不做边界 clamp | 放大后可把页面拖丢，只能双击或减到 1×复位。 |
| MI09 | P2 | zoom 连续变化；大于 1×时才显示底部百分比/Reset 控件 | Android固定 0.5× 步进，100% 时也始终显示右上 `− / % / +` pill | 控件可见性、位置、精度和操作模型不同。 |
| MI10 | P2 · ✅ 阶段 4 完成 | double click 用于全屏；zoom reset 由明确控件完成 | Android 启用对应偏好时中央 double tap 切换沉浸式全屏；zoom 使用明确 `− / % / +` 控件复位到 100% | 不再用 double tap 隐式重置 zoom，避免与全屏冲突。 |
| MI11 | P1 · 合同 · M5 · ✅ 阶段 4 完成 | 右键或 450ms 长按图片打开产品 action sheet；Copy、ChatGPT、Translate 等按配置出现 | Android 长按图片打开产品 action sheet，提供 Copy、原生 Open、按配置出现的 ChatGPT 和 Translate | 临时分享文件固定复用单一 cache 文件，避免图片动作导致无界积累。 |
| MI12 | P1 · 🟨 阶段 4 部分完成 | 打开图片菜单时阻止翻页/缩放冲突，backdrop 160ms 淡入、sheet 200ms 上滑 | Android 以 `ModalBottomSheet` 独占输入并阻止底层翻页/缩放 | 状态冲突已解决；backdrop/sheet 的精确 160/200ms 节奏留给阶段 5。 |
| MI13 | P2 · 🟨 阶段 4 部分完成 | 翻页时 reset zoom；改变 pageScale/layout/direction 时也维护明确的 reset/restore 规则 | Android 在 display page 变化时 reset 临时 zoom，layout/direction/rotation/pageScale 使用 source page 恢复与独立 appearance state | 回卷首问题已消除；同页修改 pageScale 时的完整 zoom reset 规则留给阶段 5。 |
| MI14 | P2 · ✅ 阶段 4 完成 | Scroll 模式也有可拖动页面进度条，显示当前/总页与百分比 | Android Scroll 显示可拖动 display-page slider、当前/总页和百分比，并滚动到选中页 | 与 Page turn 复用共同进度组件。 |
| MI15 | P3 · ✅ 阶段 1 完成 | 加载图片成功时自然替换 loading surface，不额外给正文加圆角/边框 | Android 已移除 cover radius、border 和内部漫画 panel，改用中性的 transfer surface | loading → image 不再发生“假漫画卡片”到无边框图片的构图突变。 |
| MI16 | P1 · ✅ 阶段 1 完成 | 浏览器通过异步图片加载/解码状态更新页面 | Android 使用 `produceState + Dispatchers.Default` 在后台解码，再回到 Compose 显示 | 高分辨率 bitmap 不再在 composition 主线程同步解码。 |
| MI17 | P1 · M4 · ✅ 阶段 4 完成 | Web 当前会话图片 cache 有预算和淘汰规则 | Android `mangaPageImages` 最多保留距最近请求页最近的 24 项；换卷/布局请求会清空旧 payload | 长卷阅读的原始 ByteArray 不再无界增长；具体设备预算按第 3 节排除。 |
| MI18 | P2 · 🟨 阶段 4 部分完成 | RTL/LTR 同时决定点击区、滑动方向、页面 slide 与 progress slider 方向 | Android正文 tap/swipe 与 slider 已随 RTL/LTR 反转，但底栏仍固定“左键=previous、右键=next” | 主要触摸方向已一致；按钮图标与 360ms slide 留给阶段 5。 |

## 11. 漫画设置 UI

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| MS01 | P0 · 合同 · M4/M5 · ✅ 阶段 4 完成 | This book override 持久化在本地，Current shelf / Global 持久化到服务器并可跨设备使用 | Android 单书设置按 profile/book 本地持久化，Shelf/Global 通过共同服务器 API 加载和更新 | 退出重开会选择实际生效的最具体 scope。 |
| MS02 | P1 · 🟨 阶段 4 部分完成 | 45vh、min 320、max 672 的产品 sheet，标题 `Manga Reading Settings` | Android 使用 45% 高、最小 320dp 的 `Manga Reading Settings` sheet，有 Default 和显式关闭 | 标题与主要尺寸已修复；最大宽与 motion 仍由阶段 5 校准。 |
| MS03 | P1 · ✅ 阶段 4 完成 | 包含 layout、条件 cover、mode、条件 direction、background、page scale、Default | Android 已包含全部设置；cover 仅 Double 显示，direction 仅 Page turn 显示，并支持 Default | 所有值都进入共享 appearance state 和正确持久化层。 |
| MS04 | P1 · ✅ 阶段 3 完成 | 设置值会发到正确的 server reader request，并保持 source page | Android 每次 layout/direction/cover 变化都会刷新对应服务端 payload，并将当前 source page + split offset 映射到新 display page | 设置不再只改本地 synthetic spread，图片语义与 Web 共用服务端实现。 |
| MS05 | P2 | segmented settings 为 2 列 card；颜色为 28px 圆点；数值以 5% 步进控件显示 | Android全部使用横排 FilterChip 与 Material Switch | 组件形态、密度、选中态和窄屏换行不同。 |
| MS06 | P2 · ✅ 阶段 1 完成 | 不显示压力测试或手势说明作为主设置 | Android production sheet 已移除 500 页压力 publication 和固定 debug hint | 漫画设置只保留实际阅读选项。 |
| MS07 | P2 · ✅ 阶段 4 完成 | 修改作用域时若会清除 book/shelf override，先显示确认 | Android 在切到 Shelf/Global 会清除更具体设置时显示共同确认 dialog | 取消保持原 scope；确认后才清本地 override/服务端 shelf 设置。 |
| MS08 | P3 | 背景点击有 0.20 overlay，sheet 以 spring 进入；有显式 X | Android沿用 Material 默认 scrim、drag handle 和 dismiss | 允许保留原生手势，但尺寸、层级与入场节奏仍需视觉校准。 |

## 12. 全局 Reading 与 Menu 设置

这里只比较会直接改变双方阅读器的共同偏好；Android 专属下载、离线和设备缓存设置继续排除。

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| G01 | P0 · 合同 · M4/M5 · ✅ 阶段 4 完成 | Settings 有 Reading tab，可编辑 Global 或指定 shelf 的 EPUB 与 Manga 完整偏好 | Android Settings 新增 Reading panel，可选择 Global 或任一 shelf，并打开完整 EPUB/Manga 编辑器 | 不暴露 This book 作用域，符合全局管理入口语义。 |
| G02 | P1 · ✅ 阶段 4 完成 | Reading tab 使用与 reader sheet 相同的 model、范围和持久化 API | Android Reading panel 与 reader sheet 复用 shared settings model、相同 controls 和同一 coordinator/API | 内外设置不会形成两套范围或映射。 |
| G03 | P1 · 合同 · M5 · ✅ 阶段 4 完成 | Settings 有 Menu tab，配置 ChatGPT prompt、动作启用状态和顺序 | Android Settings 新增 Menu panel，并读取/保存服务器 selection menu settings | EPUB 选择和漫画图片菜单立即消费相同配置。 |
| G04 | P1 · ✅ 阶段 4 完成 | 动作顺序可拖动或用按钮调整，最多显示配置的四个动作 | Android 用前移/后移按钮调整顺序、可启停动作；EPUB 菜单按配置最多取四项 | 保证至少保留一个启用动作。 |
| G05 | P1 · ✅ 阶段 4 完成 | 翻译配置按钮进入 Web 管理配置；reader 只消费可用状态 | Android 只读取服务端 provider/API key/base URL/model/target language 状态，据此隐藏或提示不可用 Translate | 密钥和 provider 表单继续仅由 Web 管理，符合第 3.5 节排除范围。 |
| G06 | 排除 | Web 有 Reader Cache tab，可调文字/图片 cache 与预读数 | Android应拥有设备自己的缓存/下载策略 | 不要求两个设置页逐项一致；仅要求 MI01–MI03、R12 的用户可见结果达标。 |

## 13. 动画与时序逐项对比

| ID | 等级 | Web | Android | 差异 |
| --- | --- | --- | --- | --- |
| A01 | P2 | EPUB reader 整体 150ms opacity 入/出场 | 目的地直接替换，无 reader 专属转场 | 打开/关闭 EPUB 观感更突兀。 |
| A02 | P1 | Manga reader 从 `y:100% + opacity:0` 以 spring `damping 25 / stiffness 200` 入场，反向退出 | 目的地直接替换 | 漫画缺少 Web 最明显的整页上推动画。 |
| A03 | P2 | 手机 chrome 以 200ms 从顶部滑入/滑出 | Android chrome 常驻 | 不仅缺动画，也缺对应显示状态。 |
| A04 | P3 | 平板/桌面 rail 在 hidden/peek/full 间 300ms ease-out | Android无 rail | 鼠标 hover/peek 本身排除，但平板触控可见的侧边控件仍需要原生等价方案。 |
| A05 | P2 · 🟨 阶段 4 部分完成 | EPUB/漫画设置 sheet 和 TOC 使用 spring `25/200` | Android 的设置、目录和卷 surface 已存在，但使用 Material 默认 sheet motion | 状态已具备；实际时长和回弹仍未纳入 Koyomi reader motion contract。 |
| A06 | P1 | EPUB/漫画 page turn settle 都为 360ms `cubic-bezier(0.22,1,0.36,1)` | EPUB用 WebView unspecified smooth scroll；漫画用 200ms fade | 方向、位移、时长和 easing 全部不同。 |
| A07 | P2 · 🟨 阶段 4 部分完成 | 章节/卷切换沿阅读方向使用 360ms transition | Android 已支持章节/卷切换，但内容直接替换 | 只缺沿阅读方向的 360ms transition 与冲突输入锁。 |
| A08 | P2 | Scroll 边缘拉动取消为 160ms 回位 | Android没有 edge pull | 缺少阈值反馈与取消动画。 |
| A09 | P2 · 🟨 阶段 4 部分完成 | 文本选择 menu 100ms 线性淡入 | Android 已显示产品动作 surface，但没有显式 100ms linear motion | 菜单状态已实现，动画与 range 锚点仍不同。 |
| A10 | P2 · 🟨 阶段 4 部分完成 | 漫画图片 menu：backdrop 160ms fade，sheet 200ms ease-out 上滑 | Android 图片 action sheet 使用 Material 默认 backdrop/sheet motion | 工作流已实现，时长和 easing 尚未对齐。 |
| A11 | P3 | 漫画加载进度条宽度 150ms 过渡 | Android无加载进度 UI | 缺失。 |
| A12 | P3 · 🟨 阶段 4 部分完成 | 阅读器 UI 无活动计时固定 2,000ms；边界 toast 固定 2,400ms | Android 已实现固定 2,400ms 边界 toast，但 reader chrome 仍不自动隐藏 | toast 时序已对齐；2,000ms 活动计时留给阶段 5。 |
| A13 | P3 | Android design token 已有 Fast 200 / Component 250 / Page 300 / Cover 500 | 当前漫画只复用 Fast 200 做 crossfade，EPUB未使用产品 reader 动画 | 现有 token 不能直接产生 Web 360ms reader page slide；需为 reader 定义明确 motion contract。 |

## 14. 视觉合同与验证缺口

| ID | 等级 | 当前事实 | 影响 |
| --- | --- | --- | --- |
| V01 | P0 · 合同 | `design/visual-test-contract.json` 已列出 `reader-overlay` 和 `manga-reader-overlay` | 说明 reader 本来就是跨端视觉合同范围，不应只靠手感验收。 |
| V02 | P0 · 合同 | Android `VisualContractActivity` 只实现六个非阅读器 case；reader ID 会落入默认 auth case | 当前无法生成正确的 Android reader 合同截图。 |
| V03 | P1 · 合同 | 仓库没有 Web reader 基线自动截图 harness，也没有像素/结构 diff | 不能宣称达到“几乎一致”；只能做源码静态推断。 |
| V04 | P1 | M2 验证覆盖 API 36 phone/landscape/tablet 与 synthetic stress fixture | 它验证了 WebView/Compose 技术风险，不验证真实 EPUB、真实漫画或 Web parity。 |
| V05 | P1 | 没有真实 EPUB 图片/内部链接/空章节、漫画横跨页/破损页/慢网、跨卷等合同 fixture | E06–E09 与 M01–M05 很容易在普通样例中漏测。 |
| V06 | P2 | 没有 reader 的 TalkBack、字体缩放、物理键、旋转保位和长手势录屏矩阵 | 系统绘制虽排除，但共同操作结果仍未验证。 |
| V07 | P2 · ✅ 阶段 1 完成 | production reader 不应出现 risk/debug 文案 | EPUB timing/viewport、两类 risk controls、stress publication 和安全测试文案已从 production UI 移除 | 后续视觉基线不会再把实验室控件固化为产品构图。 |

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
- Android 用原生入口实现沉浸式全屏。

验收重点：用户不退出 reader 即可完成 Web reader 的主要工作流。

### 阶段 5：对齐手势、响应式构图和动画

- UI 2 秒自动隐藏、手机 top bar、平板侧边 controls。
- 统一 tap zones、drag threshold、direction-aware 360ms page slide 和章节/卷 transition。
- 对齐 sheet/TOC、selection menu、image menu、loading progress 和 edge pull 时序。
- 校准 EPUB typography/margins 与 Manga scroll/page-turn geometry。

验收重点：同一尺寸、同一内容和同一设置下进行截图 diff 与录屏并排比较。

### 阶段 6：建立自动化回归

- 实现两个 Android visual-contract reader scene。
- 增加等价 Web fixture 与固定 font/content。
- 覆盖四种 EPUB 模式和漫画 layout/direction 组合的结构测试。
- 加入真实图片、内部链接、失败重试、选择、旋转保位、键盘与进度 round-trip 测试。

## 16. 达成“几乎一致”的完成条件

以下条件同时满足后，才适合把阅读器 parity 标为完成：

1. Android 不再呈现任何风险验证 fixture 内容或 debug 控件。
2. 同一本 EPUB 的章节、heading、图片、内部链接和空态正确；四种模式均可用。
3. 同一本漫画在 Adaptive/Original/Single/Double、RTL/LTR 和 cover pairing 下产生与 Web 相同的源页语义。
4. 两端从相同 revision 和 progress 打开时落在相同章节/卷及近似段落/源页。
5. 设置作用域、持久化、重置与冲突确认一致；平台专属设置仍保持独立。
6. TOC、章/卷边界、翻页、选择菜单、图片菜单、加载/失败/重试和沉浸式阅读结果一致。
7. 手机、平板、portrait、landscape 的控件层级与内容占用空间通过截图验收。
8. 产品动画的状态、方向、阈值、时长和 easing 有明确合同，并通过并排录屏验收。
9. Android reader 用户文案进入 resources，并与 Web message catalog 保持同一英文源文案。
10. `reader-overlay` 与 `manga-reader-overlay` 能在两端生成真实场景截图，而不是 fallback 场景。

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

### Android

- app 接线：`android/app/src/main/java/app/koyomi/android/KoyomiApp.kt`、`ReaderDestinations.kt`、`KoyomiAppViewModel.kt`
- reader 协调：`ReaderContentCoordinator.kt`、`ReaderPreferencesCoordinator.kt`、`ReaderActions.kt`
- 网络请求：`android/shared/src/commonMain/kotlin/app/koyomi/shared/network/KoyomiApiClient.kt`
- EPUB：`android/feature/reader/.../epub/EpubReaderScreen.kt`、`EpubReaderViewModel.kt`、`RestrictedEpubWebView.kt`
- EPUB assets：`android/feature/reader/src/main/assets/reader/reader.html`、`reader.css`、`reader.js`
- Manga：`android/feature/reader/.../manga/MangaReaderScreen.kt`、`MangaPageTurnContent.kt`、`MangaScrollContent.kt`、`MangaReaderViewModel.kt`、`MangaPageArtwork.kt`
- Manga settings：`android/feature/reader/.../manga/MangaSettingsSheet.kt`
- Android 全局设置：`android/feature/settings/.../SettingsModels.kt`、`SettingsScreen.kt`、`ReaderSettingsPanels.kt`
