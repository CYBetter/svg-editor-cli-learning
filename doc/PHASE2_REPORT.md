# Lab1 Phase 2 讨论课与架构分析文档（协作草稿）

> **提交截止时间**：12 月 18 日上午。讨论课以问答为主，重点关注**设计与架构分析**，而非仅展示 AI 生成的功能。请各模块负责人于 12 月 16 日晚前完成各自章节填充，最终合并至 `doc/README.md`。

---

## 一、VSCode 插件的设计模式与扩展方法（负责：VSCode 同学）

### 1.1 功能与演示
- A.1 `.svg` 文件 `[]` 标记截图与说明
- A.2 原生 Outline 大纲嵌套、源码定位、编辑更新及不完整 XML 容错截图与测试说明
- 安装/启动步骤与示例 SVG 路径

### 1.2 职责边界与注册回调流程
- VSCode 宿主与插件各自的职责划分
- 插件向 VSCode 注册扩展能力及由 VSCode 回调的时序流程

### 1.3 设计模式分析
- 结合接口、对象组合及调用关系，分析文件装饰与经典 **Decorator（装饰器）**、**Adapter（适配器）** 模式的对应关系与差异

### 1.4 Phase 1 代码复用评估
- 评估 Phase 1 的解析、模型和遍历代码在 VSCode 扩展中的复用可能性（可复用模块或无法复用的原因）

---

## 二、SVG 编辑器（CLI 插件式重构）架构与设计分析（核心重点）

### 2.1 模块划分与依赖关系（负责：@船长）

#### 三层职责划分
- **内核层（`packages/core/` + `src/domain/` + `src/application/` + `src/cli/` + `src/infrastructure/`）**：维护 SVG 组合模型、命令会话与历史栈（`EditorSession`）、XML 读写，以及四个扩展点接口与只读视图 `ExtensionRegistryView`。内核**只依赖接口**，绝不引用任何具体插件或加载器实现。
- **宿主与装配层（`packages/host/` + `src/Main.ts`）**：组合根与动态加载器，负责维护 `PluginRegistry`（实现 `ExtensionRegistryView`）、解析 `plugins.config.json`、校验插件 `package.json` 的 `contributes` 清单并向内核注入注册表。
- **插件层（`packages/plugins/*`）**：独立可测的扩展包，仅依赖 `packages/core/` 公开抽象与接口，严禁依赖 `packages/host/` 或 `src/` 内部实现（由 `scripts/check-isolation.js` 在 CI 自动拦截）。

#### 重构前后模块依赖图（PlantUML）

```plantuml
@startuml
title Phase 1 (重构前) vs Phase 2 (插件化微内核重构后)

package "Phase 1: 单体内核 (tag: final)" {
  [CommandDispatcher] --> [19 内置命令]
  [ShapeFactory] --> [6 内置图形类]
  [SetCommand] --> [Shape 白名单]
  [TreeCommand] --> [SvgDocument.tree]
}

package "Phase 2: 微内核 + 插件架构 (target: p2)" {
  package "packages/core (稳定接口层)" {
    interface ExtensionRegistryView
    interface ShapeProvider
    interface Command
    interface TreeDecorator
    interface AttributeHandler
    interface SvgNode
  }

  package "src (内核实现)" {
    [CommandDispatcher (P2)] --> ExtensionRegistryView
    [ShapeFactory (P2)] --> ExtensionRegistryView
    [SetCommand (P2)] --> ExtensionRegistryView
    [TreeCommand / SvgDocument] --> ExtensionRegistryView
    [EditorSession] --> ExtensionRegistryView
  }

  package "packages/host (装配与加载层)" {
    [PluginRegistry] ..|> ExtensionRegistryView
    [loader.ts (方式B)] --> [PluginRegistry]
    [bootstrap.ts (方式A)] --> [PluginRegistry]
    [Main.ts] --> [bootstrap.ts (方式A)]
    [Main.ts] --> [loader.ts (方式B)]
  }

  package "packages/plugins (独立插件层)" {
    [plugin-shapes (box)] ..|> ShapeProvider
    [plugin-commands (stats/dir)] ..|> Command
    [plugin-attr-tree] ..|> AttributeHandler
    [plugin-attr-tree] ..|> TreeDecorator
  }
}
@enduml
```

#### 扩展点清单（逐项对应代码位置与契约）

| 接口名 | 职责 | 内核调用位置（文件名与函数名） | 已有实现 | 禁用可选扩展时行为 | 违约报错 / 保护机制 |
|---|---|---|---|---|---|
| `ShapeProvider` | 定义新图形类型的创建、复合结构物化、`data-kind` 识别与 `ungroup` 保护 | `src/domain/ShapeFactory.ts` → `ShapeFactory.create()`；`src/domain/SvgDocument.ts` → `SvgDocument.ungroup()` | 内置 6 种图形（默认注册）；`box`（插件接入） | 仅启用 Phase 1 内置 6 种图形，`create box` 报 `unknown shape type: box (is the plugin loaded?)` | 未知 `tagName` 抛 `unknown shape type`；全局 id 冲突由 `SvgDocument.add()` 整棵子树拦截；`allowUngroup() === false` 抛 `cannot ungroup composite shape: <id>` |
| `Command` | 注册新的 CLI 命令（名称、用法、帮助文案、只读/编辑语义） | `src/cli/CommandDispatcher.ts` → `CommandDispatcher.parse()`；`src/application/commands/HelpCommand.ts` → `HelpCommand.execute()` | `stats-stub`（桩）；`stats`、`dir`（插件接入） | `help` 输出与 Phase 1 逐字节一致；执行未加载命令报 `error: unknown command: <name>` | 重复命令名在注册阶段抛 `error: duplicate registration: commands/<name>` 并回滚该插件 |
| `TreeDecorator` | 为 `tree` 结构树每行（含根 `svg` 行）行尾追加标签，并监听文档事件维护实例状态 | `src/domain/SvgDocument.ts` → `SvgDocument.tree()` / `decorateLine()`；`src/application/EditorSession.ts` → `emitDocumentEvent()` | `modified-star`、`(box)`（插件接入） | `decorators` 为空时 `tree` 输出与 Phase 1 基线逐字节一致 | 重复装饰器名在注册阶段抛 `error: duplicate registration: decorators/<name>` 并回滚 |
| `AttributeHandler` | 定义属性在特定图形上的领域语义（如 `box` 的 `fill`/`label`），按优先级裁决并受事务保护 | `src/application/commands/SetCommand.ts` → `SetCommand.apply()`（运行于 `EditorSession.edit()` 的 `before.clone()` 事务快照中） | `box` 的 `fill`、`label`（插件接入） | 无处理器命中时自动走 Phase 1 默认属性白名单，未知属性报 `error: unknown attribute: <attr>` | 同最高优先级多个处理器同时命中抛 `ambiguous attribute handlers`；处理器部分修改后抛错时，由 `EditorSession.edit()` 丢弃克隆副本完整回滚，绝不转入默认处理 |

### 2.2 双装配方式与加载器设计（负责：@船长）
- **统一注册路径**：方式 A（`packages/host/bootstrap.ts` → `bootstrapWithPlugins`）与方式 B（`packages/host/loader.ts` → `loadPluginsFromConfig`）均通过 `PluginRegistry.createStagingContext()` 进行暂存注册与提交，保证同一插件集合在两种方式下产出完全一致的 `ExtensionRegistryView`（已在 `tests/microkernel-integration.test.ts` 验证双装配同一会话输出逐字节相同）。
- **配置文件格式（`plugins.config.json`）**：支持 `plugins` 数组按声明顺序加载，每项包含 `module`（相对路径以配置文件目录为基准，包名按 Node 模块解析）、可选 `options` 对象及 `enabled: false` 跳过开关。
- **4 类加载错误、重复注册与回滚**：
  - 模块找不到：`error: plugin not found: <module>`
  - 无默认导出（含 `module.exports = null`）：`error: plugin has no default export: <module>`
  - 清单声明与实际注册不一致：`error: plugin manifest mismatch: <name> (declared: …, registered: …)`（在 `commit()` 前直接 `rollback()`）
  - 激活抛错或模块求值失败：`error: plugin failed to activate: <name> (<reason>)`（回滚该插件暂存注册并继续加载后续插件）
  - 同类注册名重复：`error: duplicate registration: <category>/<name>`（回滚当前冲突插件，保留已成功插件）
  - 配置文件语法/结构不合法：`error: invalid plugin config`（以默认内置能力启动，主程序不退出）

### 2.3 设计模式与效果分析（负责：CLI 各插件同学）
- **命令模式**（`stats`、`dir` 独立插件包接入）
- **适配器模式**（`dir` 目录访问抽象接口、真实文件系统适配器与测试替身角色对应；以及内核侧 `ShapeNodeAdapter` / `DocumentViewAdapter` 将内部领域模型适配为 `packages/core` 公开抽象）
- **装饰器模式**（`TreeDecorator` 多标签共存、状态封装在实例字段）
- **组合模式与开闭原则（OCP）**（`box` 复合图形接入内核零改动）

#### 2.3.1 命令模式：`stats` 与 `dir` 作为独立命令插件（负责：@嘘月）

- 每个命令是一个类，实现内核公开接口 `packages/core/extension-points/command.ts` 的 `Command`：
  `name` / `usage` / `description`（help 文案由插件自己提供）/ `mutatesDocument` / `execute(args, ctx)`。
- 插件包通过 `PluginContext.registerCommand` 把命令实例交给统一注册表，内核与宿主都不认识 `stats`、`dir` 两个具体类；
  启用或禁用由装配决定（`plugins.config.json` 增删一项即可），未加载时执行相应命令由宿主报告 `error: unknown command: <name>`。
- 两个命令各是一个独立插件包，互不依赖、可单独启用禁用：
  `packages/plugins/plugin-command-stats`（`contributes.commands: ["stats"]`）与
  `packages/plugins/plugin-command-dir`（`contributes.commands: ["dir"]`），注册名与 `contributes` 声明一致（由 `packages/host/loader.ts` 校验）。
- 两个命令的 `mutatesDocument` 都是 `false`：`stats` 只读遍历 `SvgDocumentView`，不进入 undo 栈；
  `dir` 不读取也不改变文档、dirty 状态与 undo/redo 历史。
- 插件只依赖 `packages/core`，不依赖 `packages/host/` 与 `src/` 内部实现（`npm run check:isolation` 校验）；
  测试用 `CommandContext` 替身 `tests/support/RecordingCommandContext.ts`（以及 `FakeSvgNode` / `FakeSvgDocumentView` /
  `FakeDirectoryReader`）驱动，每个插件可独立运行测试。
- `stats` 统计规则：从画布根的子节点按当前顺序深度优先遍历；根 `<svg>` 不计入；`g` 与 `box` 只计入 containers，
  `box` 内部叶子照常计数；叶子按 `SvgNode.tagName` 计数，类型顺序按首次出现顺序（`Map` 插入序）；
  空文档输出 `(total 0, containers 0)`；输出形如 `rect: 3  text: 2  circle: 2  (total 7, containers 2)`。
- `dir` 的输入来源是 `CommandContext.cwd`（CLI 进程当前工作目录），与当前 SVG 文档无关。
- 内核调用位置（框架接入后实测）：`src/cli/CommandDispatcher.ts` 的 `CommandDispatcher.parse()` 先查内置命令表，
  未命中时用 `registry.getCommand(name)` 取插件命令，由 `PluginCommandAdapter` 执行并把
  `ctx.cwd = process.cwd()`、`ctx.document = session.documentView` 传入；`print` 的输出行拼成返回值，
  `printError` 的消息被转成 `error: <message>` 一行由 CLI 输出。`src/application/commands/HelpCommand.ts` 的
  `execute()` 只在注册了插件命令时追加 `插件命令：` 段，因此未加载插件时 `help` 与 Phase 1 逐字节一致。

#### 2.3.2 适配器模式：`dir` 的目录访问接口（负责：@嘘月）

| 适配器模式角色 | 本实现 | 职责 |
|---|---|---|
| Target（目标接口） | `packages/plugins/plugin-command-dir/DirectoryReader.ts` 的 `DirectoryReader` | `read(path): readonly DirectoryEntry[]`，命令唯一依赖的目录访问抽象 |
| Adaptee（被适配者） | Node `fs.readdirSync` / `fs.statSync` | 真实文件系统能力，接口与目标不兼容（返回 `Dirent`、失败抛 fs 错误） |
| Adapter（适配器） | `packages/plugins/plugin-command-dir/NodeFileSystemDirectoryReader.ts` | 调用 fs、过滤 `.`/`..`，把 `Dirent` 适配为值对象 `DirectoryEntry(name, kind)` |
| Client（使用者） | `packages/plugins/plugin-command-dir/DirCommand.ts` | 只依赖 `DirectoryReader`，不 `import fs`；读取 `ctx.cwd` 并格式化输出 |
| 测试替身 | `tests/support/FakeDirectoryReader.ts` | 同一接口的内存实现，覆盖混合项、空目录、隐藏项、读取失败、稳定排序 |

约定与取舍：

- 排序：目录在前、文件在后；组内按名称升序，用 UTF-16 码位比较（`a < b`，不用 `localeCompare`），
  使同一目录在任何机器、任一装配方式下输出逐字节一致。
- 行格式：`[DIR]  name` / `[FILE]  name`（标记后两个空格）；包含 `.` 开头的隐藏项，不含 `.` 与 `..`。
- 异常：空目录输出 `(empty directory)`；读取失败调用 `ctx.printError('cannot read directory: <path>')` 后正常返回，
  不抛异常、不影响后续命令。插件只传消息本身，`error: ` 前缀由宿主 `PluginCommandAdapter` 统一添加
  （实测输出为 `error: cannot read directory: <path>`）。
- 不依赖文档：命令不读 `ctx.document`，未 `init`/`read` 时也可用。
- 符号链接等特殊项：`dirent` 不是目录也不是普通文件时，用 `statSync` 跟随目标分类为 `[DIR]`/`[FILE]`，
  `stat` 失败按 `[FILE]` 显示，不遍历目标目录。
- 测试证据（插件级）：`tests/plugin-command-dir.test.ts` 覆盖测试替身（混合项、空目录、隐藏项、读取失败、
  稳定排序、无文档可用、参数校验）与真实文件系统适配器（固定临时目录、空目录、不存在目录、符号链接分类），
  以及方式 A（代码装配）/ 方式 B（配置装配）输出逐字节一致；`tests/plugin-command-stats.test.ts` 覆盖统计规则、
  空文档、无文档、参数校验、只读性与两种装配注册。
- 测试证据（CLI 级，框架接入后）：`tests/plugin-command-stats-cli.test.ts` 与 `tests/plugin-command-dir-cli.test.ts`
  用真实 `CommandDispatcher` + `EditorSession` + 注册表验证：`stats` 统计会话文档、`dir` 在 `init`/`read` 之前
  可用（`cwd` 取自进程）、两命令只在加载后出现在 `help`、未加载时报 `error: unknown command: <name>`、
  执行后不改文档 / dirty 状态 / undo 历史（一次 `undo` 撤销的是上一条 `create`）、
  方式 A 与方式 B 的同一会话输出逐字节一致。

### 2.4 架构决策记录（ADR ≥ 3 条）
- **ADR-01：属性扩展点契约、多处理器协作与事务回滚**（负责：属性+树标签同学；框架侧已采用“高优先级胜出 + 同最高优先级冲突显式报错 + 依托 `EditorSession.edit()` 克隆快照实现单 undo 单元与抛错回滚”）
- **ADR-02：`box` 读回降级策略与子部件不变量保护**（负责：图形插件同学）
- **ADR-03：dirty 语义判定、祖先传播与多标签拼接顺序**（负责：属性+树标签同学）
- **ADR-04：配置清单校验时机与加载失败回滚策略**（负责：@船长）
  - **背景**：方式 B 加载插件时，可能出现插件在 `activate()` 中注册了一半扩展后抛错，或实际注册集合与 `package.json` 的 `contributes` 不一致。
  - **决策**：采用**暂存事务（Staging Context）+ 提交前清单比对**。插件 `activate(ctx)` 写入临时 `staged*` Map，激活成功后再通过 `getSnapshot()` 与 `contributes` 比对集合；仅当全部通过才调用 `commit()` 写入全局注册表，任意环节失败则立即 `rollback()` 并打印标准错误继续启动。
  - **权衡与效果**：避免了“半残插件污染全局注册表”的状态泄漏，确保坏插件不影响主程序启动与其他健康插件的运行（已由 `tests/loader.test.ts` 与 `tests/registry.test.ts` 完整覆盖）。

### 2.5 代码度量对比（`docs/metrics/`）
- 从 `final` 到 `p2` 的内核 / 装配处 / 插件代码行数与圈复杂度增量分析

---

## 三、deepseek harness（dsh）插件需求说明与演示（负责：@黑大帅）

- 插件选题背景与解决的智能体使用痛点
- 功能需求说明与核心设计思路
- 仓库链接、安装方式与演示流程（附截图/录屏兜底）

---

## 四、与智能体协作的经验总结（全员汇总）

> 请每位成员至少贡献 1–2 个“AI 原建议存在架构/边界缺陷 → 人工检查发现 → 最终修正”的真实案例：

| 成员 | 场景 | AI 原方案的问题 | 人工检查方式 | 修正方案与启示 |
|---|---|---|---|---|
| @船长 | 方式 B 加载器与 `dist/` 路径 | 初始插件桩 `main` 指向源码 `index.js` 且清单校验在 `commit()` 之后 | 审查编译产物路径与回滚时机并编写端到端单测 | 改为 `main` 指向 `dist/` 产物并在 `commit()` 前通过 `getSnapshot()` 校验回滚 |
| @嘘月 | 命令插件 `stats` 的"空文档"与"无文档"边界 | 初版把两者混为一谈：测试替身把"没有文档"（`ctx.document` 为 `undefined`）也当成空文档断言 `(total 0, containers 0)`，掩盖了 `no document` 报错分支 | 逐条对照 `phase_cli_2` §2.1 判据重写用例：区分"文档存在但根节点为空"与"未 `init`/`read`"两种情形，跑出 `actual: []` 的失败后定位到是替身构造问题而非命令逻辑问题 | `runStats` 始终构造 `FakeSvgDocumentView`（`root` 可为空），另设无文档用例断言 `no document` 报错；接口 `printError(message)` 只传消息、`error: ` 前缀归宿主，契约写进测试替身注释与 PR |
| @嘘月 | 测试命令在 Node 24 本机报错 | 仓库脚本 `node --test dist/tests` 在本机 Node 24 报 `Cannot find module .../dist/tests`（把目录参数当模块加载），初看像构建或代码失败 | 读报错原文并用 `node --test dist/tests/*.test.js` 验证全部用例通过，确认是 Node 版本对目录参数处理的差异（CI 固定 Node 18，不受影响） | 本地验证改用显式文件参数，PR 中说明该差异并建议 CI 保持 Node 18；不改 `package.json` 脚本（属框架负责人目录） |
