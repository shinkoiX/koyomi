# Android / Web 非阅读器一致性审计

- 审计日期：2026-07-28
- 比较基线：当前仓库中的 Web 实现与 Android Connected Alpha 实现
- 范围：登录后的应用外壳、登录、首页、书库、收藏、合集、搜索、书籍详情、共同设置与通用反馈
- 明确排除：阅读器页面、阅读器交互、阅读器设置，以及本文“排除范围”中列出的 Web 管理能力和 Android 平台能力

## 1. 结论

Android 已经复用了 Web 的设计 token，也建立了对应的 Home、Library、Favorite、Search、Book Detail 和 Settings 页面。七个实施阶段均已完成：阶段 1–6 完成数据、层级、搜索、详情、外壳、认证、共同设置和轻量通知；阶段 7 完成共同动效、fallback 封面、Android message resources 与合同尺寸视觉回归。

1. 真实封面、完成状态和独立书籍投影已经进入 Android UI；首页、目录、收藏与详情的收藏/完成 mutation 已统一为乐观更新、pending 锁定和失败回滚。
2. 书架列表、书架详情与合集详情可用并保留返回位置；合集卡使用单封面信息构图，书架使用服务端平衡候选封面，二者均按 12 秒周期和 1.4 秒淡入轮换。
3. Android 书籍详情使用真实章节/卷 API，具备加载、失败、重试、空态、EPUB 分组折叠和漫画 2–5 列封面/列表视图；Hero 与目录几何已在合同尺寸复核。
4. 离线搜索覆盖书名、作者、简介、主题、ISBN、连载 URL、书架与合集，并对齐排名、最短长度、延迟和数量限制。
5. 响应式断点、2 / 3 / 5 列网格、页面留白与首页卡宽已按 Web 合同编码、单元测试覆盖，并在 360/393/412/800 及 767/768/1023/1024 边界实机渲染复核。
6. 浮动导航、首批网格 stagger、封面轮播、动作菜单和选择状态均使用与 Web 对应的阈值、周期、位移和 duration。
7. Theme、Profile 与通知已进入和 Web 同层级的独立 panel；登录身份、Sign Out、通知列表、未读徽标、前台 SSE 失效提示和恢复刷新均已接通，Android 专属设置位于单独的 `This device` 分组。

仍需外部条件才能闭环的项目保留黄色状态：真实服务端封面清晰度与 mutation 联调、软键盘/长列表手势录屏，以及仓库尚未提供的 Web 基线自动截图 diff。它们不会被误记为已完成。

## 2. 判定方法

### 2.1 参考来源

- 产品边界以 [`android-app-plan.md`](android-app-plan.md)、[ADR 0001](adr/0001-android-reading-client-complements-web-management.md)、[ADR 0012](adr/0012-preserve-koyomi-design-with-native-platform-behavior.md)、[ADR 0030](adr/0030-separate-reader-device-and-server-settings.md) 和 [ADR 0032](adr/0032-index-library-metadata-for-offline-search.md) 为准。
- 视觉合同以 [`design/README.md`](../design/README.md)、[`design/tokens.json`](../design/tokens.json) 和 [`design/visual-test-contract.json`](../design/visual-test-contract.json) 为准。
- 页面事实以当前源码为准，不以 Preview 中的示例数据或早期文档截图代替实际实现。
- 本轮同时完成源码、状态流、布局合同和 Android API 36 渲染审计。`VisualContractActivity` 仅进入 internal 构建，用相同场景名生成合同截图；仓库仍没有 Web 基线自动截图 harness，因此无法宣称完成跨端像素 diff。

### 2.2 优先级

| 等级 | 含义 |
| --- | --- |
| P0 | 阻止共同功能或页面结构对齐，后续视觉工作依赖它 |
| P1 | 用户一眼可见或会明显改变主要操作结果 |
| P2 | 可见的布局、文案、状态或次要交互差异 |
| P3 | 细节润色；不阻断主流程，但会影响“几乎一致” |

附加标记：

- `合同`：直接影响设计合同要求的几何、换行、列数、封面比例或指定场景。
- `M4` / `M5`：产品计划已将实现安排到 Milestone 4 或 5；它是当前差异，但不是遗漏的产品决策。
- `静态推断`：根据 Compose/CSS 布局规则可以确定，仍应由截图测试复核。

### 2.3 “已延期”不等于“明确不做”

当前 Android 是文档中的 Milestone 3 Connected Alpha。Milestone 4 的离线写入、完整同步和下载，以及 Milestone 5 的轻量通知与原生润色，是尚未完成的目标，不是永久排除项。本文会记录其中影响非阅读器一致性的部分，并用 `M4` 或 `M5` 标记。

### 2.4 实施状态

本文同时作为分阶段实施台账。每个差异的状态写在“等级”列中：

- 未显示状态：`⬜ 待处理`。
- `🟨 部分完成`：已有可验证进展，但该行描述的全部行为尚未闭环。
- `🟨 已实现，待视觉验收`：代码与自动化检查已完成，仍需在目标设备截图或录屏验收。
- `✅ 阶段 N 完成`：该项已有自动化或源码证据证明完成。
- `✅ 阶段 7 完成并复核`：除代码与自动化外，已在合同尺寸实际渲染检查。
- `排除`：按产品或平台边界不实施。

每阶段必须先更新相关状态并通过该阶段验证，再创建独立 Git 提交。

## 3. 排除范围

以下内容不计为 Android 相对 Web 的缺失，也不应为了视觉一致而强行复制。

### 3.1 Web 管理端职责

- 创建、编辑、删除和扫描书架。
- 上传、替换、下载到浏览器或删除源文件。
- 元数据搜索、抓取、匹配、编辑和维护。
- 插件配置、追踪配置、翻译服务配置和服务端密钥管理。
- 服务端扫描/上传任务管理和通知管理操作。
- 批量删除等管理型操作。

说明：Web 多选中的“收藏/完成”属于共同的个人状态，仍可作为一致性目标；其中的“删除”动作不计入。

### 3.2 文档明确不进入首发范围的能力

- Android 完整替代 Web 管理端。
- 多配置文件/多账号切换 UI。
- 临时本地 EPUB 导入或本地书库。
- 局域网自动发现服务器。
- EPUB 正文全文搜索与漫画 OCR。
- 第三方分析或自动远程崩溃上报。
- 离线执行书架管理、元数据、插件或追踪配置变更。

### 3.3 Android 平台专属能力

- 首次连接时的服务器地址、自签名证书确认和明确的信任提示。
- 系统浏览器 OIDC 回调、App Link/Deep Link、Android Keystore。
- 系统返回键、状态栏、导航栏、窗口 inset、键盘、触摸涟漪和系统无障碍渲染。
- App 私有存储、缓存清理、Wi-Fi 下载、保留离线副本、后台 WorkManager 和系统通知渠道。
- Android 的文件交互和存储配额表现。

Android 专属设置可以保留；本文只比较它们是否挤压或破坏共同的 Theme/Profile 页面结构，不要求 Web 复制这些设置。

### 3.4 本轮阅读器排除

- EPUB 与漫画阅读页面的版式、手势、分页/滚动、工具栏、菜单和动画。
- 阅读器缓存、字体、行高、栏宽、主题、方向、预读、保持亮屏等阅读设置。
- 从详情页进入阅读器之后发生的所有行为。

书籍详情上的真实目录、开始/继续按钮文字、完成状态和卷列表仍属于详情页，因此保留在本轮比较中。

### 3.5 不要求逐像素一致的浏览器/系统表现

- 字体栅格化、抗锯齿和系统控件的底层绘制。
- 仅鼠标存在时才成立的 hover、鼠标指针和桌面悬停箭头。
- 浏览器 URL、历史栈实现与 Android 系统返回栈的内部差异。
- Android 原生惯性滚动、涟漪和系统转场本身。

共同的信息层级、组件尺寸、断点、状态、操作结果和产品动画仍应一致。

## 4. 已经一致或接近一致的基础

这些部分不应在修复差异时被无意破坏：

| 项目 | 当前情况 | 证据 |
| --- | --- | --- |
| 语义颜色 | Android 生成 token 与 Web `design/tokens.json` 同源，浅色主题主要色值一致 | `android/core/designsystem/.../GeneratedDesignTokens.kt`；`src/theme/generatedTokens.ts` |
| 页面最大宽度 | 两端主内容最大宽度均为 1024 | `KoyomiSizes.PageMaxWidth`；Web `--koyomi-size-page-max` |
| 页面基础留白 | 两端通常使用水平 24、顶部 48 | `KoyomiSpacing.PageHorizontal/PageVertical`；Web page token |
| Header 基础留白 | 两端均以水平 24、垂直 16 为基线 | `KoyomiAppShell.kt`；`AppHeader.tsx` |
| 封面基准 | 普通书籍封面都以 2:3 和约 8 的封面圆角为设计基线 | `KoyomiBookCover.kt`；`CoverImage.tsx` |
| 手机书库列数 | 360、393、412 宽度下两端通常都是 2 列 | `CatalogGridScreen.kt`；`LibraryView.tsx` |
| 顶级共同页面 | Home、Library、Favorite(s) 均有对应入口 | `AppDestination.kt`；`AppRoutes.tsx` |
| 登录方式 | 密码登录与 OIDC 都有对应流程 | `ConnectionScreen.kt`；`AuthView.tsx` |
| 当前实际主题 | 两端当前都只真正渲染浅色主题 | `KoyomiTheme.kt`；`src/index.css` |

## 5. 跨页面数据、状态与架构差异

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| X01 | P0 · 合同 · 🟨 已实现，待视觉验收 | 真实封面优先，缺失或加载失败时才显示默认封面 | UI model 保留原图与缩略图 URL；共同封面组件通过当前认证客户端加载、缓存并淡入，失败时保留默认封面 | 阶段 1 已覆盖 Home、Library、Favorites、Search、Detail 和拼贴封面；仍需真机截图确认裁切与清晰度。`KoyomiCoverImageLoader.kt`、`ConnectedCoverImageLoader.kt`、`KoyomiBookCover.kt` |
| X02 | P1 · 合同 · ✅ 阶段 7 完成并复核 | 默认封面根据书名的 Unicode code point 稳定哈希选色；标题竖排靠右，有右侧渐变书脊和左下装饰线 | Android 使用相同无符号 32 位哈希、标点拆分、英文大写、竖排构图、18% 渐变书脊和装饰线 | emoji、标点与长标题由纯函数测试覆盖；fallback 在 Home、Library 和 Detail 合同截图复核。`DefaultBookCoverPresentation.kt`、`KoyomiBookCover.kt` |
| X03 | P0 · 🟨 已实现，待视觉验收 | Web model、卡片、详情和卷列表都呈现完成状态并允许切换 | Android 网格、首页、详情封面和真实漫画卷均呈现并允许切换；书籍和卷 mutation 都有乐观 pending 与失败回滚 | 阶段 4 闭环卷状态，阶段 5 闭环跨页面书籍状态；仍需真机和真实服务端联调。`KoyomiCompletionBadge.kt`、`MangaVolumeContent.kt`、`BookMutationCoordinatorTest.kt`、`BookContentCoordinatorTest.kt` |
| X04 | P0 · ✅ 阶段 1 完成 | Library 顶层由“合集 + 不属于合集的独立书籍”组成 | Android 同步并持久化 `shelfStandaloneBooksByShelfId`，Library 只渲染 `libraryBooks`，Favorites/Search 仍使用完整目录 | 已由 repository 与 mapper 测试验证合集成员不会再次出现在 Library 顶层。`CatalogRepository.kt`、`CatalogModels.kt`、`KoyomiApp.kt`、`CatalogRepositoryTest.kt` |
| X05 | P0 · ✅ 阶段 2 完成 | 书架、合集、书籍详情都有明确路由 | Android 已增加书架列表、书架详情、合集详情和堆栈式返回目的地 | Home、Library 与合集入口均进入稳定的目标页面，路由链有独立单元测试。`AppDestination.kt`、`AppNavigationState.kt`、`KoyomiApp.kt` |
| X06 | P1 · ✅ 阶段 1 完成 | 合集路由携带 `shelfId`，可区分不同书架中相同的合集 ID | Android UI `CatalogCollection` 已保留 `shelfId`，并同时持久化 `sourceType` | 阶段 2 已使用稳定的 `(shelfId, collectionId)` 构造路由。`CatalogModels.kt`、`AppModelMappersTest.kt` |
| X07 | P1 · M4 · ✅ 阶段 5 完成 | Web 的收藏/完成切换先乐观更新，失败时回滚并显示错误 | Android 通过共同 coordinator 立即更新 Catalog、Home、Search 和详情快照，按书锁定重复操作，失败回滚；批量操作保留已成功项并回滚失败/未尝试项 | coordinator 与跨投影状态均有单元测试。`BookMutationCoordinator.kt`、`AppBookState.kt`、`BookMutationCoordinatorTest.kt`、`AppBookStateTest.kt` |
| X08 | P1 · M4 · 🟨 已实现，待视觉验收 | 页面或全局加载失败有可见错误与 Retry | Android 目录同步失败现在显示全局 notice 与 `Retry`，mutation 失败显示可关闭错误；书籍目录继续提供页内 Retry | 已消除登录后静默失败；通知层的入场/退出与目标尺寸留待截图验收。`AppStatusNotice.kt`、`KoyomiAppViewModel.kt`、`BookContentSection.kt` |
| X09 | P2 · ✅ 阶段 5 完成 | Web 区分全局加载、加载失败和真正空目录 | Android 在连接阶段保留全局加载态，同步失败显示 retryable notice，只有成功/本地离线投影为空时才显示页面空态 | 加载、失败和空目录不再共用同一个无数据表现。`ConnectionScreen.kt`、`AppStatusNotice.kt`、`CatalogGridScreen.kt` |
| X10 | P2 · M4 · 🟨 部分完成 | Web 可通过页面数据刷新与已有请求机制较快反映目录变化 | Android 在启动、连接、mutation 后同步，并在应用回到前台时静默刷新；失败 notice 提供手动 Retry | 已补齐前台恢复和手动重试，尚无 SSE 失效订阅。`KoyomiApp.kt`、`KoyomiAppViewModel.kt` |
| X11 | P2 · 🟨 已实现，待视觉验收 | Web 使用 `useRouteScrollRestoration` 保存路由滚动位置 | Android 通过按书架、合集和书籍身份分区的 `SaveableStateHolder` 保留各目的地 Lazy 状态 | 代码已覆盖详情往返，仍需长列表真机操作确认。`KoyomiApp.kt` |
| X12 | P2 · ✅ 阶段 7 完成 | Web 文案集中在 message catalog，可统一大小写和翻译 | Android 的非阅读器稳定 UI 文案按 app/design-system/feature 所有权进入 `strings.xml` 与 plurals；业务错误仍保留服务端原文优先 | 大小写、复数、placeholder 和无障碍说明已有统一资源入口；fixture 与动画调试 label 不作为用户文案。`android/**/src/main/res/values/strings.xml` |
| X13 | P2 · 合同 · ✅ 阶段 7 完成并复核 | Web 控件大多显式使用 Koyomi 尺寸、圆角和字体 token | Android Login 输入框、Theme 卡、动作菜单和主要几何使用 Koyomi token；平台专属 Switch 保留 Material 状态层 | 合同截图发现并修复了 Typography 覆盖按钮 content color 导致深色按钮文字不可见的问题；系统控件状态层按 3.5 保留。`LoginForm.kt`、`BookDetailHero.kt`、`CommonSettingsPanels.kt` |
| X14 | P3 · 🟨 部分完成 | 不存在的书籍路由有独立加载/错误/未找到表现 | Android 会保留已打开书籍的详情快照和目录错误，不再因同步删除立即跳回 Library；从未成功解析的不存在目标仍无独立 not-found 页面 | 阶段 4 已消除当前详情身份丢失，直接无效目标留待路由错误 surface。`AppUiState.kt`、`KoyomiApp.kt` |

## 6. 应用外壳与响应式布局

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| S01 | P0 · 合同 · ✅ 阶段 5 完成 | 顶部文字导航只在 `lg`（1024）出现；768 起只增加内联搜索 | Android 现在只按宽度在 1024dp 起显示文字导航，横屏高度不再改变模式 | `800 × 360` 保留移动浮动导航，768 起仍只增强为内联搜索。`KoyomiAppShell.kt` |
| S02 | P0 · 合同 · ✅ 阶段 5 完成 | Library 固定为 2 / 3 / 5 列（小于 768 / 768 起 / 1024 起） | Android 使用相同断点的固定列数函数 | 767/768/1023/1024 边界已由单元测试覆盖。`CatalogModels.kt`、`CatalogModelsTest.kt` |
| S03 | P1 · 合同 · ✅ 阶段 5 完成 | 网格水平、垂直间距都为 24 | Android 行列间距均使用 `KoyomiSpacing.CatalogGrid`（24dp） | Library、Favorite、书架与合集详情共享同一网格实现。`CatalogGridScreen.kt`、`CatalogShelfGridScreen.kt` |
| S04 | P2 · ✅ 阶段 5 完成 | Header 品牌为 `Koyomi` | Android Header 也使用 `Koyomi` | 品牌大小写已一致。`KoyomiAppShell.kt` |
| S05 | P3 · 合同 · ✅ 阶段 5 完成 | Header 下边框 1px | Android 使用 1dp | 按合同 1:1 比较时边界厚度一致。`KoyomiAppShell.kt` |
| S06 | P3 · ✅ 阶段 5 完成 | Logo 到导航约 32，导航项间距 24 | Android 分别使用 32dp 和 24dp | 桌面 Header 横向节奏已按 Web 数值对齐。`KoyomiAppShell.kt` |
| S07 | P2 · 合同 · ✅ 阶段 7 完成并复核 | 内联搜索宽 256，768 起可见 | Android 在 768dp 起渲染 256dp 的真实内联搜索 | 767/768 与 1023/1024 边界截图确认 Header 剩余空间、搜索和桌面导航分别在正确阈值出现。`KoyomiAppShell.kt`、`CatalogSearchScreen.kt` |
| S08 | P3 · ✅ 阶段 5 完成 | 导航文案为单数 `Favorite` | Android 顶部、浮动导航和页面标题均使用单数 `Favorite` | 可见文案已一致；内部 enum 名不影响 UI。`KoyomiAppShell.kt`、`KoyomiApp.kt` |
| S09 | P1 · 🟨 已实现，待视觉验收 | 浮动导航向下滚动超过 8px 隐藏，向上超过 4px 或接近顶部显示，使用 300ms 位移/透明度动画 | Android 现在通过 nested scroll 累积相同方向阈值，并以 300ms 位移/透明度显示隐藏；选择模式会隐藏导航 | 源码行为已闭环，仍需长列表录屏确认不同滚动容器和接近顶部场景。`KoyomiAppShell.kt` |
| S10 | P3 · 🟨 部分完成 | 浮动导航有半透明背景、backdrop blur 和 Web 阴影 | Android 已对齐约 0.95 的半透明层并保留 12dp 原生阴影，但没有等价 backdrop blur | Android 原生层没有直接的同构 backdrop filter；透明层已接近，最终轮廓待截图校准。`KoyomiAppShell.kt` |
| S11 | P1 · 合同 · ✅ 阶段 5 完成 | 页面通常使用 48 上下留白；浮动导航由 fixed 层覆盖 | Android Home、目录、详情和 Settings 均使用 `PageVertical` 的 48dp 底部留白 | 不再为了浮动导航无条件预留 132dp。`HomeScreen.kt`、`CatalogGridScreen.kt`、`CatalogShelfGridScreen.kt`、`BookDetailScreen.kt`、`SettingsScreen.kt` |
| S12 | P2 · ✅ 阶段 3 完成 | 搜索是当前页面之上的 transient surface，底层导航仍保持选中 | Android 搜索已改为覆盖当前目的地的 transient state，不再进入独立 destination | 关闭或打开结果后保留正确的来源页面与返回栈。`CatalogSearchCoordinator.kt`、`KoyomiApp.kt` |
| S13 | P1 · ✅ 阶段 6 完成 | Header 的齿轮进入 Theme；头像进入 User | Android 使用同一 Settings destination 的独立可保存 panel，齿轮进入 Theme，头像进入 User | 已避免重复压入返回栈；导航状态测试覆盖从 Theme 切到 User。`KoyomiApp.kt`、`AppNavigationStateTest.kt` |
| S14 | P3 · ✅ 阶段 5 完成 | Web Header icon button 约 40×40 | Android Header action 使用 40×40dp | 点击区域已按合同数值对齐。`KoyomiAppShell.kt` |
| S15 | P3 · ✅ 阶段 7 完成并复核 | Web brand 使用 20px Bold 和 `tracking-tighter` | Android 使用约 20sp Bold 和 -1sp 字距 | 四个合同尺寸与四个断点边界截图已确认层级和占位；字体抗锯齿继续按 3.5 不作像素失败。`KoyomiAppShell.kt` |

## 7. 登录与共同认证界面

服务器地址、自签名证书和系统浏览器回调属于 Android 平台连接流程，不在此比较。以下只比较双方共同的 Password/OIDC 登录阶段。

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| A01 | P2 · 合同 · ✅ 阶段 7 完成并复核 | 登录表单最大宽度 384 | Android 仅对共同 Login 阶段使用 384dp；平台专属服务器连接仍保持 480dp | 360/393/412/800 合同截图确认约束和横屏布局。`ConnectionScreen.kt` |
| A02 | P2 · ✅ 阶段 7 完成并复核 | 品牌字约 48px，下面直接进入表单 | Android Login 使用 48sp Bold、无服务器副标题，并保留约 48dp 品牌到表单间距 | 四个合同尺寸确认共同首屏结构和字体基线。`ConnectionScreen.kt` |
| A03 | P1 · 合同 · ✅ 阶段 7 完成并复核 | 灰底、约 48 高、12 圆角、上方独立 label | Android 使用自定义 `BasicTextField`，具有相同层级、最小高度、圆角、背景和焦点边框 | Material 浮动 label 已移除，合同截图确认默认状态；焦点/键盘状态仍由 Q04 类真机交互项追踪。`LoginForm.kt` |
| A04 | P2 · ✅ 阶段 6 完成 | 用户名和密码字段分别有 user/lock 图标 | Android 使用对应的 20dp 前置图标 | 文本起点与信息层级已对齐。`LoginForm.kt` |
| A05 | P1 · ✅ 阶段 6 完成 | 密码字段有显示/隐藏按钮 | Android 已增加带无障碍说明的显示/隐藏动作 | 状态保存在 Login surface 内。`LoginForm.kt` |
| A06 | P2 · ✅ 阶段 6 完成 | 字段提供 username/password placeholder | Android 使用相同 placeholder | 聚焦后仍保留上方独立 label。`LoginForm.kt` |
| A07 | P2 · ✅ 阶段 6 完成 | 字段间距约 24，按钮前约 20 | Android 使用 24dp 字段间距和 20dp 表单反馈/按钮间距 | 纵向节奏已按源码数值对齐。`LoginForm.kt` |
| A08 | P1 · ✅ 阶段 6 完成 | 空值也可提交；提交后在相应字段显示 `required` 错误 | Android 按钮仅在请求中禁用；空提交后产生相同字段错误 | 验证函数单元测试覆盖空白用户名与空密码。`LoginInputValidationTest.kt` |
| A09 | P1 · ✅ 阶段 6 完成 | 用户名与密码错误可以分别显示在字段附近 | Android required 错误附着于对应字段，服务端错误保留为表单级反馈 | 输入变化会清除对应字段错误。`ConnectionUiState.kt`、`LoginForm.kt` |
| A10 | P2 · ✅ 阶段 6 完成 | 提交前 trim 用户名 | Android 验证和请求均使用 trim 后的用户名语义，密码保持原值 | 单元测试覆盖带前后空格的用户名。`AppConnectionCoordinator.kt`、`LoginInputValidationTest.kt` |
| A11 | P2 · ✅ 阶段 6 完成 | HTML form 支持 Enter 提交 | Android Username 使用 Next，Password 使用 Done 并提交 | Done 同时清除键盘焦点。`LoginForm.kt` |
| A12 | P2 · ✅ 阶段 6 完成 | 设置 `autocomplete=username/current-password` | Android 分别声明 `ContentType.Username` / `ContentType.Password` | 可由系统密码管理器识别共同凭据字段。`LoginForm.kt` |
| A13 | P2 · ✅ 阶段 6 完成 | OIDC 按钮带 Shield 图标，文案为 `Continue to unified sign-in` | Android 使用相同图标语义和文案 | OIDC 仍按平台要求在系统浏览器完成。`LoginForm.kt` |
| A14 | P3 · ✅ 阶段 6 完成 | 加载文案使用三个句点 `Signing in...` | Android 使用同样的三个 ASCII 句点 | `LoginForm.kt` |
| A15 | P2 · ✅ 阶段 6 完成 | 初始化阶段显示 `Checking session...` | Android 使用相同文案和轻量居中状态，不再显示不同 spinner/副标题 | 系统连接检查内部实现仍按平台保留。`ConnectionScreen.kt` |

## 8. 首页

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| H01 | P3 · 合同 · ✅ 阶段 5 完成 | 三个 section 的纵向间距为 80 | Android 使用 80dp | 累积纵向节奏已一致。`HomeScreen.kt` |
| H02 | P3 · ✅ 阶段 5 完成 | `Bookshelf Collections`、`View All`、`Books`、`Currently Reading`、`Recently Added` | Android 使用相同 Title Case 文案 | 本项可见大小写已一致。`HomeSections.kt` |
| H03 | P1 · ✅ 阶段 5 完成 | 没有书架时显示带虚线边框的说明卡 | Android 显示同类虚线说明卡，并使用客户端语境指引到 Web 创建后同步 | Web 管理动作按排除范围不复制。`HomeSections.kt` |
| H04 | P2 · ✅ 阶段 5 完成 | 没有正在阅读书籍时整个 `Currently Reading` section 不渲染 | Android 也仅在阅读列表非空时渲染该 section | 不再出现空白标题。`HomeScreen.kt` |
| H05 | P1 · 合同 · ✅ 阶段 5 完成 | 书架卡宽 128 / 160 / 192（默认 / 768 / 1024） | Android 按扣除页面横向 padding 后的等价断点使用 128 / 160 / 192dp | 719/720/976 内容宽边界有单元测试。`HomeModels.kt`、`HomeFixturesTest.kt` |
| H06 | P2 · 🟨 已实现，待视觉验收 | 横向列表使用 mandatory snap，并保留底部 16 padding | Android `LazyRow` 使用 item snap fling，并保留底部 16dp padding | 源码行为已一致，原生减速手感按平台允许不同，仍需录屏确认停靠位置。`HomeSections.kt` |
| H07 | P0 · 🟨 已实现，待视觉验收 | 书架拼贴使用真实封面 | Android 书架 model 和 2×2 拼贴已使用认证加载的真实缩略图 | 轮播仍属于 H08；本项只等待截图确认。 |
| H08 | P1 · ✅ 阶段 7 完成 | 书架封面拼贴按候选封面轮换，每 12 秒换组并以 1.4 秒淡入 | Android 使用两轮 2×2 候选、12 秒周期和 1.4 秒 Crossfade；页面不在 STARTED 生命周期时暂停 | 候选去重、短轮补齐与 fallback 由单元测试覆盖。`KoyomiRotatingCovers.kt`、`KoyomiRotatingCoversTest.kt` |
| H09 | P2 · ✅ 阶段 5 完成 | 服务端为书架挑选平衡的候选封面，并可提供轮换集合 | 目录快照协议 v3 的 `/api/catalog` 同时返回 Web 的 `shelfCards` 候选；Android 持久化完整候选 URL 并直接映射到书架卡 | 初始封面内容不再由 Android 取前四本；轮换时序仍由 H08 单独追踪。`libraryCatalogService.ts`、`CatalogRepository.kt`、`5.sqm`、`ApiContractFixtureTest.kt` |
| H10 | P0 · ✅ 阶段 2 完成 | `View All` 进入书架列表，书架卡进入具体书架 | Android 已分别进入 `Shelves` 与带 `shelfId` 的 `ShelfDetail` | 返回链会恢复来源页面和其列表位置。`KoyomiApp.kt`、`KoyomiAppViewModel.kt` |
| H11 | P2 · 合同 · ✅ 阶段 5 完成 | 阅读卡宽 144 / 160 / 176 / 192（默认 / 640 / 768 / 1280） | Android 按扣除页面横向 padding 后的等价断点使用 144 / 160 / 176 / 192dp | 四个内容宽边界均有单元测试。`HomeModels.kt`、`HomeFixturesTest.kt` |
| H12 | P1 · ✅ 阶段 5 完成 | 点击封面直接继续阅读；点击书名进入详情 | Android 封面继续阅读，标题信息块进入详情 | 已对齐入口分区；进入阅读器后的行为不在本轮范围。`HomeSections.kt`、`KoyomiAppViewModel.kt` |
| H13 | P1 · 🟨 已实现，待视觉验收 | 阅读卡保留完成徽标和动作菜单 | Android 阅读卡显示完成徽标，并复用 Library 的详情/完成/收藏菜单；长按封面也打开菜单 | action、pending 与失败回滚已闭环，菜单定位待截图验收。`KoyomiBookActionMenu.kt`、`HomeSections.kt` |
| H14 | P2 · 🟨 已实现，待视觉验收 | 阅读进度遮罩最大透明度约 0.70，内容内边距和底部位置按 Web 设计 | Android 使用 0.70 底部渐变及 Web 对应的 12/32/48/12dp padding | 静态数值已对齐，渐变采样仍需截图确认。`HomeSections.kt` |
| H15 | P3 · ✅ 阶段 5 完成 | 章节约 11px、百分比约 10px | Android 分别使用 11sp 和 10sp | 遮罩文字标称尺寸已一致。`HomeSections.kt` |
| H16 | P2 · 🟨 已实现，待视觉验收 | Recently Added 行纵向 padding 16，封面 48×72、圆角约 4 | Android 使用 16dp、48×72dp 和 4dp 封面圆角 | 几何已对齐，真实字体基线与裁切留待截图确认。`HomeSections.kt`、`KoyomiBookCover.kt` |
| H17 | P3 | 最近添加行在桌面 hover 才出现底色 | Android 使用原生触摸反馈 | 该 hover 差异属于浏览器专属，不要求复制；但默认状态、尺寸和分隔线仍应按 H16 对齐。 |
| H18 | P2 · 🟨 已实现，待视觉验收 | 阅读卡和最近添加都显示真实封面 | 两种卡型都已使用缩略图 URL，失败时回退默认封面 | 默认封面构图仍由 X02 单独追踪。 |
| H19 | P2 · ✅ 阶段 5 完成 | 首页 section 的书籍卡拥有与 Library 一致的详情/状态入口 | Android 阅读卡复用共同动作菜单；Recently Added 与 Web 一样保持整行进入详情 | 同一本阅读中书籍可在 Home 与 Library 执行相同的详情/收藏/完成动作。`KoyomiBookActionMenu.kt`、`HomeSections.kt` |

## 9. Library、Favorites、书架与合集

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| L01 | P0 · ✅ 阶段 1 完成 | Library 只平铺合集和独立书籍 | Android Library 已只传入持久化的独立书籍投影 | 与 X04 同一修复和测试证据。 |
| L02 | P1 · 合同 · ✅ 阶段 7 完成并复核 | 合集卡是一张完整比例封面，底部渐变内显示标题，顶部有数量 pill/文件夹图标 | Android 使用完整 2:3 封面、底部渐变内标题、顶部数量 pill 与文件夹图标 | 四个合同尺寸与断点截图确认构图层级、渐变和图标位置。`CatalogCards.kt` |
| L03 | P1 · ✅ 阶段 7 完成 | 合集封面使用真实封面轮播，每 12 秒轮换并淡入 | Android 使用 12 秒周期、1.4 秒 Crossfade、200ms/8-slot 初始错峰，并在页面不可见时暂停 | 与 Web 的时序常量和候选去重规则一致。`KoyomiRotatingCovers.kt`、`CatalogCards.kt` |
| L04 | P0 · ✅ 阶段 2 完成 | 点击合集进入合集详情 | Android 使用 `(shelfId, collectionId)` 打开对应合集 | 同名或同 ID 合集不会跨书架串页。`CatalogGridScreen.kt`、`KoyomiAppViewModel.kt` |
| L05 | P0 · ✅ 阶段 2 完成 | Web 有书架列表、书架详情和合集详情 | Android 已增加三个对应 destination/screen，并从离线目录投影真实内容 | 合集成员关系随目录快照协议 v2 同步和持久化。`CatalogShelfGridScreen.kt`、`CatalogRepository.kt`、`3.sqm` |
| L06 | P1 · ✅ 阶段 2 完成 | 空 Library 显示说明卡和管理入口 | Android 显示客户端语境的空态说明卡 | Web 管理入口按排除范围不复制；Android 指示用户在 Web 同步书架。`CatalogGridScreen.kt`、`KoyomiApp.kt` |
| L07 | P1 · ✅ 阶段 2 完成 | 空 Favorites 显示说明卡和返回 Library 动作 | Android 显示说明卡和 `Browse Library` 动作 | 空态行为已经闭环。`CatalogGridScreen.kt`、`KoyomiApp.kt` |
| L08 | P0 · 合同 · ✅ 阶段 5 完成 | 2 / 3 / 5 固定列 | Android 使用相同固定列数 | 与 S02 同一实现和断点测试。 |
| L09 | P1 · 合同 · ✅ 阶段 5 完成 | 行列间距均 24 | Android 行列间距均为 24dp | 与 S03 同一实现。 |
| L10 | P2 · ✅ 阶段 5 完成 | 书名 14px、单行省略；网格卡默认不显示作者 | Android 使用 14sp 单行省略，并移除网格作者行 | 卡片文本高度和信息密度已一致。`CatalogCards.kt` |
| L11 | P2 · ✅ 阶段 5 完成 | Library 卡不显示阅读进度条 | Android 网格卡也不再显示进度条或百分比 | 同一行卡底不会因 progress 状态错位。`CatalogCards.kt` |
| L12 | P1 · 🟨 已实现，待视觉验收 | 卡片右下有省略号动作入口；触屏长按也可打开动作菜单 | Android 右下使用 36dp 省略号菜单；点按可详情/完成/收藏/选择，长按封面打开同一菜单 | 行为已闭环，菜单 anchor 和触摸手势待真机验收。`CatalogCards.kt`、`CatalogBookActionMenu.kt`、`KoyomiBookActionMenu.kt` |
| L13 | P1 · ✅ 阶段 5 完成 | 收藏与完成状态可乐观切换，完成有封面徽标 | Android 网格/首页/详情共享乐观状态，pending 禁用重复动作，失败回滚并显示 notice | 单本和部分成功批量回滚均有单元测试。`BookMutationCoordinator.kt`、`BookMutationCoordinatorTest.kt` |
| L14 | P2 · 🟨 已实现，待视觉验收 | Web 有选择模式和批量操作栏 | Android 从卡片菜单进入选择模式，支持当前页全选/取消、批量收藏和批量完成，并隐藏移动导航 | Web 的批量删除按排除范围不复制；选择栏几何与交互待真机验收。`CatalogSelectionBar.kt`、`CatalogGridScreen.kt` |
| L15 | P2 · ✅ 阶段 7 完成 | 第一批最多 12 张卡使用 220ms 进入动画和 18ms stagger | Android 对合集和书籍使用相同的 opacity 0 + y10、220ms ease-out 与 18ms stagger | 第 0、11、12 项的 delay 边界由单元测试覆盖。`CatalogGridEntrance.kt`、`CatalogModelsTest.kt` |
| L16 | P1 · ✅ 阶段 2 完成 | Favorites 按书名自然排序 | Android Favorites 也按不区分大小写的数字感知书名顺序排序 | 已覆盖 `Book 2` 先于 `Book 10` 的单元测试。`CatalogSorting.kt`、`CatalogModelsTest.kt` |
| L17 | P2 · ✅ 阶段 2 完成 | Library 合集按 source type、名称排序 | Android 保留 `sourceType`，并按 source type、名称自然排序 | 排序规则已由单元测试覆盖。`CatalogSorting.kt`、`CatalogModelsTest.kt` |
| L18 | P0 · 🟨 已实现，待视觉验收 | 卡片使用真实封面，失败时才 fallback | Android Library/Favorites 卡片已优先加载缩略图并在失败时保留 fallback | 与 X01 同一实现。 |
| L19 | P1 · ✅ 阶段 7 完成并复核 | fallback 构图与书名哈希固定 | Android 使用相同 Unicode 稳定哈希和竖排构图 | 与 X02 同一修复和截图证据。 |
| L20 | P1 · M4 · ✅ 阶段 5 完成 | Favorites 页面取消收藏后立即移出，失败回滚 | Android 乐观更新 Catalog 投影，因此取消收藏后立即移出；请求失败时恢复并显示 notice | 行为由共同 mutation coordinator 覆盖。`AppBookState.kt`、`BookMutationCoordinator.kt` |
| L21 | 排除（Android 离线架构） | Web Library/合集详情通过服务端请求分页 | Android 使用同步后的本地完整目录投影，不需要“加载更多” | 这是 ADR 0032 所要求的离线查询路径；不复制一个不会发生的分页等待状态。首次/刷新同步状态由 X08/X09 负责。 |
| L22 | P3 · ✅ 阶段 5 完成 | Web 页面标题使用 `Favorite` | Android 页面标题也使用 `Favorite` | 与 S08 同一文案修复。 |

## 10. 搜索

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| Q01 | P1 · 🟨 已实现，待视觉验收 | 桌面/平板是 Header 内联搜索和浮层结果 | Android 已在 768dp 起使用 Header 内联输入与结果菜单 | 结构与断点已对齐，等待截图确认浮层锚点和阴影。`KoyomiAppShell.kt`、`CatalogSearchScreen.kt` |
| Q02 | P1 · 🟨 已实现，待视觉验收 | 手机使用覆盖当前页面的全屏搜索层 | Android 小于 768dp 时也覆盖底层页面且不重建其目的地 | 状态和层级已对齐，等待手机截图。`CatalogMobileSearchOverlay` |
| Q03 | P1 · ✅ 阶段 3 完成 | 手机覆盖层有明确关闭 X | Android 已有 44dp 关闭按钮，系统返回也优先关闭搜索 | 两条离开路径都会清空 transient 搜索状态。`KoyomiApp.kt`、`CatalogSearchScreen.kt` |
| Q04 | P1 · 🟨 已实现，待视觉验收 | 打开移动搜索后自动聚焦并弹出键盘 | Android 使用 `FocusRequester` 在覆盖层出现后请求焦点 | 代码已完成，软键盘弹出仍需真机确认。`CatalogSearchScreen.kt` |
| Q05 | P2 · ✅ 阶段 3 完成 | 关闭搜索会清空 query/results | Android 关闭、清除桌面搜索或打开结果时都重置搜索 state | 重开搜索从空 query 开始。`CatalogSearchCoordinator.kt` |
| Q06 | P1 · ✅ 阶段 3 完成 | 少于 2 个字符时不发起搜索，也不列出全部书 | Android 少于 2 个字符时保持空结果且不查询数据库 | coordinator 与 repository 两层测试覆盖门槛。`CatalogSearchCoordinatorTest.kt`、`CatalogRepositoryTest.kt` |
| Q07 | P2 · ✅ 阶段 3 完成 | 输入 250ms 后才搜索 | Android 也使用 250ms debounce，并取消/隔离过期请求 | 单元测试覆盖快速连续输入只执行最后一次查询。`CatalogSearchCoordinatorTest.kt` |
| Q08 | P1 · ✅ 阶段 3 完成 | 默认只显示最多 8 项 | Android 本地 SQL 默认限制 8 项，边界上限为 20 | repository 测试覆盖 10 个匹配项只返回 8 项。`CatalogRepository.kt`、`CatalogRepositoryTest.kt` |
| Q09 | P0 · ✅ 阶段 3 完成 | Web 索引/匹配标题、作者、简介、主题、ISBN、连载 URL 等元数据 | Android 已同步、持久化并查询同类字段 | 主题与 ISBN 查询已由契约/repository 测试覆盖。`ApiDtos.kt`、`Catalog.sq`、`4.sqm` |
| Q10 | P0 · ✅ 阶段 3 完成 | 产品计划要求书籍、作者、书架、合集和元数据离线一致搜索 | Android 将书架名和每本书所属合集名加入本地索引 | 搜索书架/合集名会返回其书籍；EPUB 正文和 OCR 仍按排除范围不实现。`CatalogRepository.kt`、ADR 0032 |
| Q11 | P1 · ✅ 阶段 3 完成 | Web 根据标题前缀、标题命中、作者和其他字段排序 | Android SQL 使用同一优先级，再按小写标题和 ID 排序 | 单元测试覆盖标题前缀、标题包含和作者命中的前三顺序。`Catalog.sq`、`CatalogRepositoryTest.kt` |
| Q12 | P1 · 🟨 已实现，待视觉验收 | Web 有 loading、empty、error 状态 | Android 手机覆盖层和桌面浮层均呈现 loading、empty、error | 状态流已完成，等待视觉确认。`CatalogSearchCoordinator.kt`、`CatalogSearchScreen.kt` |
| Q13 | P2 · 合同 · 🟨 已实现，待视觉验收 | 桌面结果封面约 40×56，移动结果约 56×80 | Android 已分别使用 40×56 与 56×80 | 等待截图确认边框和圆角。`CatalogSearchScreen.kt` |
| Q14 | P2 · ✅ 阶段 3 完成 | Web 结果主要显示书名和作者 | Android 已移除章节/类型 subtitle，只显示书名和作者 | 结果行信息密度已对齐。`CatalogSearchScreen.kt` |
| Q15 | P2 · ✅ 阶段 3 完成 | Web 对书名/作者做 1–2 行截断 | Android 桌面书名 1 行、手机 2 行，作者 1 行，均使用 ellipsis | 长标题不会继续撑高结果行。`CatalogSearchScreen.kt` |
| Q16 | P2 · ✅ 阶段 3 完成 | placeholder 为 `Search novels...` | Android 内联与移动输入均使用同一文案 | 文案已对齐。`CatalogSearchScreen.kt` |
| Q17 | P2 · ✅ 阶段 3 完成 | Web 浮层没有独立 `Search` 页面大标题和结果计数 | Android 已移除 Search destination、大标题和结果计数 | 搜索现在只呈现在 Header 浮层或手机覆盖层。`AppDestination.kt`、`KoyomiApp.kt` |
| Q18 | P1 · 🟨 已实现，待视觉验收 | 结果使用真实封面 | Android 搜索结果已优先加载缩略图 | 与 X01 同一实现。 |
| Q19 | P2 · ✅ 阶段 3 完成 | 关闭移动搜索恢复此前页面和选中导航 | Android 搜索不再改变目的地，关闭后直接露出原页面和原导航选中态 | 与 S12 同一修复。 |
| Q20 | P3 · 🟨 已实现，待视觉验收 | Web 输入框是自定义灰底圆角搜索样式 | Android 已改为自定义 `BasicTextField` pill、搜索图标、清除按钮和 accent 焦点边框 | 结构已对齐，等待截图微调内距与焦点环。`CatalogSearchScreen.kt` |

## 11. 书籍详情（不含阅读器）

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| B01 | P2 · 合同 · ✅ 阶段 7 完成并复核 | 返回行从页面 48dp 顶部开始，图标约 16 | Android 使用 48dp 页面顶部和 16dp 返回图标 | 四个合同尺寸确认文字基线和点击行位置。`BookDetailScreen.kt` |
| B02 | P1 · 合同 · ✅ 阶段 7 完成并复核 | 手机封面宽 160，`md` 起 224；手机左对齐，宽屏横向排列 | Android 使用手机 160dp、768dp 起 224dp；手机左对齐、宽屏横排 | 360/393/412 与 800×360 合同截图确认断点和几何。`BookDetailHero.kt` |
| B03 | P0 · 🟨 已实现，待视觉验收 | 使用真实大封面 | Android 详情使用原始封面 URL，列表场景继续使用缩略图 | 与 X01 同一实现，等待真机清晰度与裁切验收。 |
| B04 | P2 · ✅ 阶段 4 完成 | Hero 没有 EPUB/Manga 类型 chip | Android 已移除类型 pill | 标题上方不再多出 Web 没有的信息行。`BookDetailHero.kt` |
| B05 | P2 · ✅ 阶段 7 完成并复核 | 标题手机约 30、`md` 起约 36 | Android 按窄屏 30sp、宽屏 36sp 呈现 | 合同截图确认字体层级和窄屏换行。`BookDetailHero.kt` |
| B06 | P2 · ✅ 阶段 7 完成并复核 | 作者约 18，并使用 accent 色 | Android 使用 18sp medium 和 accent token | 合同截图已确认。`BookDetailHero.kt` |
| B07 | P1 · ✅ 阶段 7 完成并复核 | 显示进度、最后阅读章节/时间、章节数等 metadata 行 | Android 显示阅读进度、最后阅读与真实章节/卷数量；加载中显示对应 loading 文案 | 393 窄屏和 800 横屏截图确认 `FlowRow` 换行。`BookDetailHero.kt` |
| B08 | P0 · 🟨 已实现，待视觉验收 | 封面上显示完成状态并允许切换 | Android详情封面已有 28dp 完成徽标，并调用真实 completion API；已完成漫画按 Web 约束只显示状态 | 自动化已覆盖状态映射，仍需截图和服务端联调确认。 |
| B09 | P1 · 🟨 已实现，待视觉验收 | 长简介默认收起到约 4 行，可 `Show more/less` | Android 已按 4 行截断，只有溢出时显示 `Show more/less`，书籍或简介变化时重置 | 行为代码已对齐，等待长简介、旋转和宽屏截图。`BookDetailHero.kt` |
| B10 | P3 · ✅ 阶段 4 完成 | 缺失简介文案为 `No description available.` | Android 已使用相同文案 | mapper 单元测试覆盖空简介。`AppModelMappersTest.kt` |
| B11 | P2 · ✅ 阶段 7 完成并复核 | 主要按钮为 Koyomi pill 和 Title Case | Android 使用圆形 pill、32×12 内距、semibold 与 `Start Reading` / `Continue Reading` | 截图发现并修复主按钮文字颜色后，高度、字重与对比度复核通过。`BookDetailHero.kt` |
| B12 | P1 · ✅ 阶段 7 完成并复核 | Favorite 是带图标和文字的动作按钮 | Android 显示 add/remove 图标及 `Add to Favorite` / `Remove from Favorite` | 视觉结构已复核；真实 API 行为由 X03 的联调状态继续追踪。`BookDetailHero.kt` |
| B13 | P1 · ✅ 阶段 4 完成 | `progress > 0` 才显示 Continue，否则 Start | Android 已使用相同判断，`null` 和 `0` 均为未开始 | model 单元测试覆盖 null、0 和 1。`CatalogModelsTest.kt` |
| B14 | P0 · ✅ 阶段 4 完成 | 目录从真实 API 加载 | Android 调用 `/api/books/:bookId/chapters`，DTO 与 UI model 保留分组、封面、页数和完成状态 | contract fixture、mapper 与 coordinator 测试已覆盖真实 payload。`KoyomiApiClient.kt`、`ApiContractFixtureTest.kt` |
| B15 | P0 · ✅ 阶段 4 完成 | 点击真实章节/卷进入相应内容 | Android 目录和封面均把真实 ID 传入 EPUB `chapter` 或 Manga `volume` 请求 | 详情页到指定内容的路由已接通；进入阅读器后的呈现仍按范围排除。`KoyomiAppViewModel.kt`、`KoyomiApiClient.kt` |
| B16 | P1 · ✅ 阶段 4 完成 | 目录有 loading、error、retry 和 unavailable 状态 | Android 已提供对应状态和 Retry，并丢弃过期请求结果 | coordinator 自动化覆盖加载、错误与恢复。`BookContentCoordinator.kt`、`BookContentCoordinatorTest.kt` |
| B17 | P2 · 🟨 已实现，待视觉验收 | 标题为 `All Chapters` / `All Volumes`，约 18 bold | Android 已使用相同文案与 18sp bold | 等待标题与右侧视图切换/Retry 同行布局截图。`BookContentSection.kt` |
| B18 | P2 · 🟨 已实现，待视觉验收 | 目录区顶部有边界线和约 32 padding | Android 已使用 subtle divider 与 32dp 顶部内距 | 等待目标设备边界线和纵向节奏验收。`BookContentSection.kt` |
| B19 | P1 · 🟨 已实现，待视觉验收 | EPUB 目录可分组/折叠，`md` 起可两列，并显示真实标题和页数 | Android 已按相邻 `majorTitle` 分组、默认折叠、768dp 起两列，并呈现真实标题/页数 | 分组算法有单元测试，列宽、折叠面板和长标题等待截图。`CatalogChapterGroups.kt`、`BookContentSection.kt` |
| B20 | P1 · 合同 · 🟨 已实现，待视觉验收 | 漫画卷默认是 2 / 3 / 4 / 5 列真实封面网格，并可切换列表 | Android 已以真实缩略图默认显示 2/3/4/5 列，并提供 cover/list pill toggle | 断点和列数代码已对齐，等待合同尺寸截图。`MangaVolumeContent.kt`、`BookContentSection.kt` |
| B21 | P1 · 🟨 已实现，待视觉验收 | 漫画卷有完成徽标和状态动作 | Android 已显示完成徽标和动作菜单，支持单卷及“当前和之前卷”读完/未读；请求中锁定、失败回滚 | mapper/coordinator 测试通过，等待真实服务端联调和菜单视觉验收。`MangaVolumeContent.kt`、`BookContentCoordinatorTest.kt` |
| B22 | P2 · ✅ 阶段 4 完成 | Web 目录与页面错误状态仍保留当前详情身份 | Android 保存已打开书籍快照；同步暂时移除该书时仍保留 Hero 与目录错误/重试状态 | 不再静默切回 Library。`AppUiState.kt`、`KoyomiApp.kt` |
| B23 | 排除 | Web Delete/下载到浏览器文件；Android Keep offline | 二者分别属于 Web 管理/文件操作与 Android 离线能力 | 不作为一致性缺陷，也不要求按钮互相复制。 |

## 12. Settings、Profile 与轻量通知

只比较共同职责：Theme、当前登录身份、退出登录和只读轻量通知。Android 的连接、设备存储、Wi-Fi 下载和阅读设置本身排除。

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| T01 | P1 · 合同 · ✅ 阶段 7 完成并复核 | Settings 使用左侧约 256 的分类导航和右侧 panel；手机按分类呈现 | Android 在 768dp 起使用 256dp sidebar + 64dp 间距，窄屏纵向呈现分类和当前 panel | 四个合同尺寸及 767/768/1023/1024 边界的 `settings-theme` 截图确认结构与最大宽度。`SettingsScreen.kt` |
| T02 | P1 · ✅ 阶段 6 完成 | Header 齿轮直接打开 Theme panel | Android 齿轮直接选择 Theme panel | 重复点击或从 User 切换不会重复压栈。`KoyomiApp.kt`、`AppNavigationState.kt` |
| T03 | P2 · ✅ 阶段 7 完成并复核 | Web sidebar 标题和 panel 标题约 24 | Android 两级共同标题均使用 24sp | 手机与宽屏截图确认字号、字重和基线层级。`SettingsSidebar.kt`、`CommonSettingsPanels.kt` |
| T04 | P1 · ✅ 阶段 7 完成并复核 | Theme 显示 Light、Dark、System 三张外观卡 | Android 使用相同三卡、2dp 选中边框、accent soft 背景，并在 640dp 起横排 | 393、767/768 与 1024 截图确认卡宽、排列和内距。`CommonSettingsPanels.kt` |
| T05 | P1 · ✅ 阶段 6 完成 | 当前 Web 明确显示 Light 被选中 | Android 同样显示 Light 选中 | 两端仍只真正渲染浅色主题。`SettingsModels.kt` |
| T06 | P2 · ✅ 阶段 6 一致 | Web 三张卡当前没有接入实际切换 | Android 保持相同的展示行为，点击后仍由 Light 视觉基线主导 | 真实多主题不属于单端补丁；后续应由共同主题合同同时引入。 |
| T07 | P1 · ✅ 阶段 6 完成 | Profile icon 打开独立 User panel | Android Profile icon 直接打开 User panel | 与 S13 同一修复。 |
| T08 | P1 · 🟨 已实现，待视觉验收 | User panel 显示头像、display name 和 email/身份信息 | Android 显示同构头像、Change Avatar、真实 session display name 和 Email Address 字段 | session DTO/状态已接通，等待长 display name 截图。`CommonSettingsPanels.kt`、`AppConnectionCoordinator.kt` |
| T09 | P0 · ✅ 阶段 6 完成 | Web 有 Sign Out，失败时仍清除本地会话；OIDC 可进入上游退出 URL | Android 撤销服务端 Bearer、清除 Keystore token 并返回登录；请求失败仍本地退出，OIDC 安全校验 http(s) 后打开上游退出 URL | 共同会话结果已闭环。`KoyomiApiClient.kt`、`KoyomiAppViewModel.kt` |
| T10 | P1 · M5 · 🟨 已实现，待视觉验收 | Web 有 Notifications 分类、内容与未读数 | Android 已增加只读轻量收件箱、loading/empty/error、严重度/类型图标和本地化时间 | DTO fixture 与 coordinator 测试覆盖数据、失败保留和重置，等待真实通知截图。`NotificationsPanel.kt`、`NotificationCoordinatorTest.kt` |
| T11 | P2 · M5 · ✅ 阶段 6 完成 | Web Settings 导航可显示 unread badge | Android Settings sidebar 的 Notifications 项显示相同未读徽标 | 登录、打开页面、回到前台、手动刷新和前台 SSE 事件都会更新计数。`SettingsSidebar.kt`、`NotificationCoordinator.kt` |
| T12 | P2 · ✅ 阶段 6 完成 | Web Theme panel 底部显示应用版本 | Android 从安装包读取真实 `versionName` 并显示在 Theme panel 底部 | 不再在 feature UI 硬编码实际运行版本。`KoyomiAppViewModel.kt`、`CommonSettingsPanels.kt` |
| T13 | P2 · ✅ 阶段 6 完成 | Web 各分类在独立 panel 中保持较短页面 | Android 的 Theme、User、Notifications 为共同分类；连接与设备偏好明确位于 `This device` 分组 | Android 专属项不再挤入共同对比 surface。`SettingsSidebar.kt`、`DeviceSettingsPanels.kt` |
| T14 | 排除 | Web 可标记已读、全部已读和清理已读通知 | Android 只实现计划中的轻量只读 inbox | 通知管理操作属于 3.1 明确排除的 Web 管理职责，不为视觉一致复制。 |

## 13. 动画与状态过渡

Android 已在共同封面淡入、移动浮动导航、目录网格、书架/合集封面、动作菜单和选择 surface 中使用对应的 duration、位移、周期与 stagger。

| ID | 等级 | Web | Android | 差异与证据 |
| --- | --- | --- | --- | --- |
| M01 | P1 · ✅ 阶段 7 完成 | Library/Favorites 第一批最多 12 项从 `opacity 0 + y 10` 进入，220ms ease-out，间隔 18ms | Android 对前 12 个合集/书籍使用相同进入参数，之后直接显示 | delay 边界由单元测试覆盖。`CatalogGridEntrance.kt` |
| M02 | P1 · 🟨 已实现，待视觉验收 | 移动浮动导航滚动隐藏/显示，300ms 位移和淡入淡出 | Android 已按相同方向阈值用 300ms 位移和淡入淡出显示/隐藏 | 与 S09 同一实现，等待长列表录屏。`KoyomiAppShell.kt` |
| M03 | P1 · ✅ 阶段 7 完成 | Home 书架拼贴每 12 秒换封面组，图片约 1.4 秒淡入 | Android 使用相同 12 秒轮次和 1.4 秒 Crossfade，并按 lifecycle 暂停 | 候选不足四张时确定性补齐。`KoyomiRotatingCovers.kt` |
| M04 | P1 · ✅ 阶段 7 完成 | Library 合集封面每 12 秒轮换，约 1.4 秒交叉淡入 | Android 使用相同周期、淡入和 200ms/8-slot 初始错峰 | fallback 也保留合集标题构图。`KoyomiRotatingCovers.kt` |
| M05 | P2 · 🟨 已实现，待视觉验收 | 真实封面 decode 后以约 200ms 淡入，避免突然跳变 | Android共同封面组件使用 `KoyomiDurations.Fast` 的 fade-in | 代码和构建已验证，等待录屏确认只发生一次且无闪烁。`KoyomiBookCover.kt` |
| M06 | P2 · ✅ 阶段 7 完成 | 书籍动作菜单以约 120ms 的 opacity/scale/y 过渡打开和关闭 | Android 菜单显式使用 120ms alpha、0.96→1 scale 和 y4→0，同时保留 Material Popup 的 dismiss 语义 | `KoyomiBookActionMenu.kt` |
| M07 | P2 · ✅ 阶段 7 完成 | 选择状态约 200ms 过渡，批量操作栏约 180ms 进入/退出 | Android 选择圆点以 200ms 同步颜色、缩放和 check alpha；批量栏以 180ms fade/slide 进出 | 退出期间保留最后一组选择数据，避免内容先消失。`KoyomiBookActionMenu.kt`、`CatalogGridScreen.kt` |
| M08 | 已一致 | 两端都没有通用页面 push/pop 动画合同 | Android无需为了“像 Web”新增任意页面转场 | 系统返回或原生系统动画仍按平台处理。 |
| M09 | 排除 | Web hover lift、标题变色和鼠标箭头 | Android触摸涟漪/按压层 | 这些是各自平台行为，不要求逐项复制。 |

## 14. 细节级文字、几何与反馈清单

下列项目优先级较低，但在前述结构性问题修复后仍会影响截图和手感：

| ID | 等级 | 差异 |
| --- | --- | --- |
| D01 | P3 · ✅ 阶段 5 完成 | 两端 Header 品牌均为 `Koyomi`。 |
| D02 | P3 · ✅ 阶段 5 完成 | 两端可见导航与页面标题均使用 `Favorite`。 |
| D03 | P3 · ✅ 阶段 5 完成 | Home 对应英文 section 均使用 Web 的 Title Case。 |
| D04 | P3 · ✅ 阶段 6 完成 | 两端 `Signing in...` 均使用三个 ASCII 句点。 |
| D05 | P3 · ✅ 阶段 4 完成 | 两端无简介文案均为 `No description available.`。 |
| D06 | P3 · ✅ 阶段 4 完成 | 两端均使用 `Continue Reading` / `Start Reading`，并按大于 0 的进度判断。 |
| D07 | P3 · ✅ 阶段 4 完成 | 两端详情目录均为 `All Chapters` / `All Volumes`。 |
| D08 | P3 · ✅ 阶段 4 完成 | Android 已移除 Web 不存在的 EPUB/Manga pill。 |
| D09 | P3 · ✅ 阶段 3 完成 | 两端 Header 搜索宽度均为 256。 |
| D10 | P3 · ✅ 阶段 5 完成 | 两端 Header 边框标称均为 1。 |
| D11 | P3 · ✅ 阶段 5 完成 | 两端 Header icon target 标称均约 40。 |
| D12 | P3 · ✅ 阶段 5 完成 | 两端桌面 Header Logo→nav 间距均约 32，nav item gap 均为 24。 |
| D13 | P3 · ✅ 阶段 5 完成 | 两端 Home section gap 均为 80。 |
| D14 | P3 · ✅ 阶段 5 完成 | 两端 Library row gap 均为 24。 |
| D15 | P3 · ✅ 阶段 5 完成 | 两端 Library 书名均为 14/单行，且默认不显示作者。 |
| D16 | P3 · ✅ 阶段 7 完成并复核 | 两端 Home 阅读遮罩标称最大透明度均为 0.70。 |
| D17 | P3 · ✅ 阶段 7 完成并复核 | 两端 Recently Added 封面标称圆角均约 4。 |
| D18 | P3 · ✅ 阶段 3 完成 | 两端搜索 placeholder 均为 `Search novels...`。 |
| D19 | P3 · ✅ 阶段 3 完成 | 两端搜索结果封面均按桌面 40×56、移动 56×80 呈现。 |
| D20 | P3 · ✅ 阶段 7 完成并复核 | 两端详情返回 icon 均约 16，页面顶部均约 48。 |
| D21 | P3 · ✅ 阶段 7 完成并复核 | 两端详情手机封面均为 160，768 起均为 224。 |
| D22 | P3 · ✅ 阶段 7 完成并复核 | 两端详情作者均使用 accent 和约 18 字号。 |
| D23 | P3 · ✅ 阶段 7 完成并复核 | 两端 Settings 共同 sidebar/panel 标题标称均为 24。 |
| D24 | P3 · ✅ 阶段 7 完成并复核 | Login 输入框和 Theme 卡使用 Koyomi 自定义几何；共同主按钮文字颜色已修复，Android 专属 Switch 的系统状态层按 3.5 保留。 |

## 15. 分阶段实施计划

每个阶段都必须完成代码、自动化验证、本文状态更新和独立 Git 提交。

### 阶段 1：共同数据与封面基础（代码完成，待视觉验收）

1. UI model 保留原始封面、缩略图、完成状态、独立书籍标记和合集身份。
2. 通过当前认证 Ktor client 加载并缓存真实封面；外部绝对 URL 不携带 Koyomi bearer token。
3. 列表使用缩略图、详情使用原图，加载失败保留 fallback，并使用 200ms 淡入。
4. Library 改为“合集 + 独立书籍”投影。
5. 网格与首页显示完成徽标，详情支持服务端完成状态切换。

### 阶段 2：书架与合集层级（代码完成，待视觉验收）

1. 增加书架列表、书架详情和合集详情 destination/state/screen。
2. 修复 Home `View All`、书架卡和 Library 合集卡入口。
3. 目录快照协议升级为 v2，同步并持久化每个书架内的合集成员关系。
4. 对齐合集/书架的真实内容、自然排序和空态；Favorites 空态可返回 Library。
5. 使用堆栈式返回和按实体分区的可保存状态保留页面层级与列表位置。

### 阶段 3：搜索（代码完成，待视觉验收）

1. 同步完整可搜索元数据，并加入书架/合集索引。
2. 对齐最短长度、debounce、结果上限与排名。
3. 对齐桌面内联/移动覆盖层、焦点、关闭、加载、空态和错误。

### 阶段 4：真实书籍详情（代码完成，待视觉验收）

1. 用真实目录/卷 API 和本地 model 替换硬编码内容。
2. 补 loading/error/retry/empty、EPUB 分组目录与漫画卷网格。
3. 对齐 Hero、长简介、metadata、按钮和完成状态行为。

### 阶段 5：应用外壳与目录页面（代码完成，待视觉验收）

1. 对齐 1024 顶部导航断点和 768 搜索增强。
2. 固定 2 / 3 / 5 网格列数，统一间距、卡片文本、底部 padding 和空态。
3. 对齐 Home 卡宽、点击区、阅读进度和 Recently Added。
4. 补收藏/完成 mutation 的 pending、乐观更新、失败回滚和共同动作菜单。
5. 将目录快照协议升级为 v3，增加目录选择/批量操作、同步错误 notice/Retry、前台恢复刷新，并持久化服务端平衡书架封面候选。

### 阶段 6：登录、共同设置与通知（代码完成，待视觉验收）

1. 对齐 Password/OIDC 登录表单、验证、键盘和 autofill。
2. 增加登录身份与 Sign Out；把 Profile 与 Theme 分成独立共同 surface。
3. 让 Android 专属设置进入独立分类，不改变 Theme/Profile 对比结构。
4. 按 Milestone 5 增加轻量通知入口、列表、未读徽标、前台 SSE 失效提示与恢复刷新；通知管理操作按排除范围不复制。

### 阶段 7：动画、文案与视觉回归（完成）

1. 实现网格 stagger、书架/合集轮播、菜单和选择动画，并视觉复核已完成的浮动导航滚动隐藏。
2. 统一 fallback 封面、英文文案和 Android message resources。
3. internal-only `VisualContractActivity` 覆盖六个合同场景；API 36 模拟器完成四个合同尺寸和 767/768/1023/1024 边界截图。
4. 截图复核发现并修复深色主按钮文字不可见问题；未发现列数、Header 断点或封面比例错误。

## 16. 验收与截图矩阵

### 16.1 阶段 7 已执行结果

- 环境：Android API 36、`en-US`、Light、font scale 1、animation scale 0、density 160。
- 核心场景：`auth-default`、`home-populated`、`library-populated`、`library-empty`、`book-detail`、`settings-theme`。
- 合同尺寸：`360 × 800`、`393 × 873`、`412 × 915`、`800 × 360`，共 24 张。
- 断点补充：Library 与 Settings 的 `767 × 900`、`768 × 900`、`1023 × 900`、`1024 × 900`，共 8 张。
- 结果：2 / 3 / 5 列、768 内联搜索、1024 桌面导航、2:3 封面、登录宽度、详情 Hero 与 Settings 分栏均通过人工几何复核。
- 限制：截图作为本次本地产物未提交；Web fixture payload 与自动截图 harness 仍未进入仓库，因此没有生成跨端像素差异百分比。真实网络封面、软键盘和长列表滚动项目继续按对应黄色行验收。

现有合同只覆盖 `auth-default`、`home-populated`、`library-populated`、`library-empty`、`book-detail` 和 `settings-theme`。建议非阅读器阶段至少扩展为：

| 页面 | 必测状态 |
| --- | --- |
| Auth | 密码默认、字段错误、提交中、OIDC、服务端错误 |
| Home | 完整数据、无书架、无正在阅读、长标题、真实封面失败 |
| Library | 完整数据、空态、仅合集、仅独立书、混合、选择模式 |
| Favorites | 完整数据、空态、取消收藏 pending/失败 |
| Shelf/Collection | 空、单本、多本、长标题、返回位置恢复 |
| Search | 空 query、1 字符、2 字符、无结果、8+ 结果、错误、长标题 |
| Book Detail | EPUB、Manga、长简介、无简介、目录加载/失败/空、完成状态 |
| Theme | Light 卡选中、窄屏、横屏；Android 专属分类不得挤入同一对比 surface |
| Profile | 已登录身份、退出确认/处理中/失败 |
| Notifications | 无通知、有未读、全部已读、加载失败 |

每个核心场景至少使用现有合同中的：

- `360 × 800`
- `393 × 873`
- `412 × 915`
- `800 × 360`

并为网格和 Header 增加：

- `767 × 900`
- `768 × 900`
- `1023 × 900`
- `1024 × 900`

验收时应自动比较：

- 网格列数、卡片边界、封面 2:3 比例。
- Header、页面标题和第一行内容的 Y 坐标。
- 文本换行行数与省略位置。
- 共同按钮的尺寸、顺序、可用/等待/错误状态。
- 列表返回后的滚动位置。

动画应单独用行为测试或录屏检查：

- 首批网格项的 duration、位移与 stagger。
- 浮动导航的滚动阈值、隐藏距离和 duration。
- 书架/合集轮播周期、淡入 duration 和页面不可见时是否暂停。
- 图片加载成功/失败时是否只发生一次平滑过渡。

字体抗锯齿、系统阴影边缘和原生滚动物理只做人工合理性检查，不纳入 1dp 几何失败。

## 17. 源码入口索引

### Web

- `src/components/shared/AppHeader.tsx`
- `src/components/shared/MobileFloatingNav.tsx`
- `src/components/shared/DesktopBookSearch.tsx`
- `src/components/shared/MobileBookSearchOverlay.tsx`
- `src/components/shared/BookSearchResults.tsx`
- `src/components/shared/CoverImage.tsx`
- `src/components/shared/DefaultBookCover.tsx`
- `src/components/shared/CoverCollage.tsx`
- `src/components/shared/CoverSlideshow.tsx`
- `src/features/auth/pages/AuthView.tsx`
- `src/features/auth/hooks/useAuthViewModel.ts`
- `src/features/library/pages/HomeView.tsx`
- `src/features/library/pages/LibraryView.tsx`
- `src/features/library/pages/FavoriteView.tsx`
- `src/features/library/pages/BookDetailView.tsx`
- `src/features/library/components/LibraryBookCard.tsx`
- `src/features/library/components/BookSelectionBar.tsx`
- `src/features/library/components/HomeShelfSection.tsx`
- `src/features/library/components/HomeReadingSection.tsx`
- `src/features/library/components/HomeRecentlyAddedSection.tsx`
- `src/features/library/components/BookDetailHero.tsx`
- `src/features/library/components/BookContentSection.tsx`
- `src/features/settings/pages/SettingsView.tsx`
- `src/features/settings/components/ThemeSettingsPanel.tsx`
- `src/features/settings/components/UserSettingsPanel.tsx`
- `src/features/settings/components/NotificationsPanel.tsx`
- `server/catalog/libraryCatalogService.ts`
- `server/catalog/shelfCoverSelection.ts`
- `server/books/catalogBookRepository.ts`

### Android

- `android/app/src/main/java/app/koyomi/android/KoyomiApp.kt`
- `android/app/src/main/java/app/koyomi/android/KoyomiAppViewModel.kt`
- `android/app/src/main/java/app/koyomi/android/AppNavigationState.kt`
- `android/app/src/main/java/app/koyomi/android/AppConnectionCoordinator.kt`
- `android/app/src/main/java/app/koyomi/android/NotificationCoordinator.kt`
- `android/app/src/main/java/app/koyomi/android/LoginForm.kt`
- `android/app/src/main/java/app/koyomi/android/CatalogSearchCoordinator.kt`
- `android/app/src/main/java/app/koyomi/android/BookContentCoordinator.kt`
- `android/app/src/main/java/app/koyomi/android/AppModelMappers.kt`
- `android/app/src/main/java/app/koyomi/android/ConnectionScreen.kt`
- `android/app/src/internal/java/app/koyomi/android/VisualContractActivity.kt`
- `android/core/designsystem/src/main/kotlin/app/koyomi/core/designsystem/KoyomiAppShell.kt`
- `android/core/designsystem/src/main/kotlin/app/koyomi/core/designsystem/KoyomiBookCover.kt`
- `android/core/designsystem/src/main/kotlin/app/koyomi/core/designsystem/DefaultBookCoverPresentation.kt`
- `android/core/designsystem/src/main/kotlin/app/koyomi/core/designsystem/KoyomiRotatingCovers.kt`
- `android/core/designsystem/src/main/kotlin/app/koyomi/core/designsystem/KoyomiTheme.kt`
- `android/feature/home/src/main/kotlin/app/koyomi/feature/home/HomeScreen.kt`
- `android/feature/home/src/main/kotlin/app/koyomi/feature/home/HomeSections.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/CatalogGridScreen.kt`
- `android/feature/settings/src/main/kotlin/app/koyomi/feature/settings/SettingsScreen.kt`
- `android/feature/settings/src/main/kotlin/app/koyomi/feature/settings/NotificationsPanel.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/CatalogShelfGridScreen.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/CatalogCards.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/CatalogSorting.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/CatalogSearchScreen.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/BookDetailScreen.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/BookDetailHero.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/BookContentSection.kt`
- `android/feature/catalog/src/main/kotlin/app/koyomi/feature/catalog/MangaVolumeContent.kt`
- `android/feature/settings/src/main/kotlin/app/koyomi/feature/settings/SettingsScreen.kt`
- `android/shared/src/commonMain/kotlin/app/koyomi/shared/catalog/CatalogRepository.kt`
- `android/shared/src/commonMain/kotlin/app/koyomi/shared/catalog/CatalogModels.kt`
- `android/shared/src/commonMain/sqldelight/app/koyomi/shared/database/Catalog.sq`
