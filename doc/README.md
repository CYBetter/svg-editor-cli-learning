# Lab1 Phase 2 讨论课与架构分析文档（协作草稿）

> **提交截止时间**：12 月 18 日上午。讨论课以问答为主，重点关注**设计与架构分析**，而非仅展示 AI 生成的功能。请各模块负责人于 12 月 16 日晚前完成各自章节填充，最终合并至 `doc/README.md`。

---

## 一、VSCode 插件的设计模式与扩展方法（负责：VSCode 同学）

### 1.1 功能与演示

[SVG Lens](../vscode-extension/) 独立运行于 VS Code 扩展宿主中，提供资源管理器文件标记和原生大纲导航。扩展使用自己的依赖和构建配置，不需要启动 CLI。

#### 安装与启动

| 工具 | 版本要求 |
|---|---|
| Node.js | 22 或更高版本（仅扩展构建和测试） |
| VS Code 桌面版 | 1.96.0 及以上的 1.x 版本 |

克隆小组仓库后，在仓库根目录依次执行以下命令。

```sh
cd vscode-extension
npm ci
npm run compile
npm run package
```

打包完成后，在 VS Code 的“扩展”视图中点击右上角的“…”菜单，选择“从 VSIX 安装…”，选中生成的 `vscode-extension/svg-lens-0.1.0.vsix`。安装完成后，打开 [vscode-extension/examples](../vscode-extension/examples/) 文件夹，扩展自动激活。

#### A.1 SVG 文件标记

资源管理器在 `flow.svg` 右侧显示 `[]`，同级的普通文件 `notes.txt` 和目录 `folder.svg` 均无标记。文件名和内容保持不变。

![SVG 文件标记与目录、普通文件对照](images/vscode/explorer.png)

#### A.2 SVG 大纲

用文本编辑器打开 [flow.svg](../vscode-extension/examples/flow.svg)。若默认显示图形预览，右键单击编辑器标签，选择“重新打开编辑器方式 → 文本编辑器”。在资源管理器下方展开“大纲”，按位置排序，即可看到与源码顺序一致的 8 个节点。

```text
svg
└── g#flow
    ├── rect#start
    ├── g#caption
    │   └── text
    ├── path
    ├── rect#end
    └── text
```

**大纲与定位。** 点击 `g#caption` 后，编辑器定位到第 4 行。分组内的文本元素没有 ID，因此只显示 `text`。点击同名的 `rect#start` 和 `rect#end` 则分别定位到第 3 行和第 8 行。

![大纲中选中的分组与第 4 行源码对应](images/vscode/outline.png)

**编辑时更新。** 将第 8 行的属性名 `id` 暂时改为 `i` 后，元素失去了 ID。文件尚未保存，大纲中的 `rect#end` 已更新为 `rect`。

![未保存编辑后矩形节点名称发生变化](images/vscode/editing.png)

**XML 不完整时的恢复。** 将根元素结束标签截断为 `</s` 后，大纲暂时清空。补全结束标签后，扩展重新解析当前文档并恢复大纲，无需重启。

![结束标签不完整时大纲暂时清空](images/vscode/incomplete.png)

**测试。** 在 `vscode-extension/` 下执行 `npm test`。单元测试覆盖嵌套分组、无 ID 元素、源码范围和不完整输入。宿主测试在临时文件中验证未保存改名、插入空行、闭合标签缺失及修复，并用内容相同的 `.svg` 和 `.xml` 核对大纲的作用范围。

### 1.2 职责边界与注册回调流程

#### 1. 各自的职责

**VS Code 负责管理插件和用户界面。** 作为宿主，VS Code 提供资源管理器、文本编辑器和大纲视图。它负责加载插件，在需要显示文件标记或更新大纲时调用插件，并根据返回的结果绘制界面、处理点击和跳转。

**插件负责判断哪些文件需要标记，以及如何把 SVG 源码组织成大纲。** 插件通过两个对象分别完成这两项工作。

| 插件对象 | 负责的工作 | 返回给 VS Code 的结果 |
|---|---|---|
| `SvgDecorationProvider` | 判断路径指向的是否为本地 SVG 文件，排除普通文件和目录 | 为 SVG 文件返回 `[]` 标记，其他情况返回 `undefined` |
| `SvgSymbolProvider` | 解析当前文档，提取元素名称、嵌套关系和源码位置 | 返回由 `DocumentSymbol` 组成的树，每个节点都带有对应的跳转范围 |

#### 2. 插件注册与 VS Code 调用的过程

**第一步，VS Code 激活插件。** SVG Lens 在 `package.json` 中声明了激活事件 `onStartupFinished`。VS Code 启动完成后，加载扩展入口 `out/extension.js`，调用插件导出的 `activate(context)` 函数。此时用户还不需要打开 SVG 文件。

**第二步，插件向 VS Code 注册功能。** 在 [`src/extension.ts`](../vscode-extension/src/extension.ts) 的 `activate` 函数中，插件创建两个提供器，并调用 VS Code 的注册接口。

```ts
export function activate(context: ExtensionContext): void {
  context.subscriptions.push(
    window.registerFileDecorationProvider(new SvgDecorationProvider()),
    languages.registerDocumentSymbolProvider(
      { scheme: 'file', pattern: '**/*.svg' },
      new SvgSymbolProvider()
    )
  );
}
```

`window.registerFileDecorationProvider` 告诉 VS Code 向哪个对象请求文件标记。`languages.registerDocumentSymbolProvider` 告诉 VS Code 向哪个对象请求大纲，并用 `file` 和 `**/*.svg` 将其作用范围限定为本地 SVG 文件。两个注册接口返回的对象都放入 `context.subscriptions`，插件停用时由 VS Code 统一注销。

**第三步，VS Code 按需调用已注册的提供器。** 注册完成后，两项功能各自独立触发。

- **显示文件标记时**，资源管理器请求显示 `flow.svg`，VS Code 调用 `provideFileDecoration(uri, token)`。插件检查文件后缀，再通过 `workspace.fs.stat(uri)` 确认它是文件，返回带有 `badge: '[]'` 的装饰信息。VS Code 将 `[]` 显示在文件名右侧。对于同样以 `.svg` 结尾的目录 `folder.svg`，插件返回 `undefined`，因此目录旁没有标记。
- **生成或更新大纲时**，用户用文本编辑器打开或修改 `flow.svg`，VS Code 调用 `provideDocumentSymbols(document, token)`。插件通过 `document.getText()` 读取当前文本，用 `SvgParser.parse()` 生成元素树，再由 `toSymbol()` 递归转换为文档符号树。VS Code 根据 `children` 展示层级，点击节点时根据 `selectionRange` 定位源码。由于插件读取的是编辑器中的当前文本，未保存的修改也能反映在大纲中。

### 1.3 文件装饰与 Decorator、Adaptor 模式

#### 1. 文件装饰与 Decorator

**文件装饰与 Decorator 的共同点是保留原有功能，同时增加新的显示效果。** 例如，启用 SVG Lens 后，资源管理器会在 `flow.svg` 右侧显示 `[]`。文件名和文件内容保持不变，用户仍然可以照常打开、移动或重命名文件。

**两者的区别在于如何将新增功能与原有功能组合起来。** 经典装饰器将原组件包装在自己内部。调用方通过装饰器使用原组件的功能，装饰器可以在调用前后增加处理逻辑。VS Code 则由资源管理器负责显示文件项，插件通过单独的接口提供标记、颜色和提示文字。

| 比较角度 | 经典 Decorator | VS Code 文件装饰 |
|---|---|---|
| 接口 | 装饰器和原组件实现同一接口，调用方可以用装饰器替代原组件 | 提供器实现 `FileDecorationProvider` 接口，只负责提供装饰信息，无法替代文件项 |
| 对象组合 | 装饰器持有原组件的引用，也可以包装另一个装饰器 | VS Code 统一管理已注册的提供器，将它们返回的装饰信息与文件项组合显示 |
| 调用关系 | 调用方先调用装饰器，装饰器再将同一操作转发给原组件 | VS Code 调用 `provideFileDecoration()` 获取装饰信息，提供器无需调用文件项的绘制方法 |

#### 2. 文件装饰与 Adaptor

**Adaptor 用于衔接调用方和已有对象之间不同的接口。** 在 VS Code 中，工作台负责显示文件项，扩展宿主负责运行插件。工作台内部的文件装饰服务和插件使用的公开接口，对获取装饰信息的方法及返回结果有不同的约定。

| 比较内容 | 工作台内部接口 | 插件实现的公开接口 |
|---|---|---|
| 请求装饰信息的方法 | `provideDecorations()` | `provideFileDecoration()` |
| 描述装饰信息的类型 | `IDecorationData` | `FileDecoration` |
| 表示文件标记的字段 | `letter` | `badge` |
| 表示装饰是否向父目录传播的字段 | `bubble` | `propagate` |

**VS Code 负责在这两套接口之间转发请求并转换结果。** 以资源管理器显示 `flow.svg` 右侧的 `[]` 为例，整个过程分为三步。

- **注册时**，插件调用 `window.registerFileDecorationProvider()` 注册提供器。[扩展宿主](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/api/common/extHostDecorations.ts)保存提供器实例，为它分配一个标识，并将标识传给工作台。
- **请求标记时**，工作台的文件装饰服务调用内部提供器的 `provideDecorations()`。请求传到扩展宿主后，扩展宿主根据标识找到对应的插件对象，调用它的 `provideFileDecoration(uri, token)` 方法。
- **返回结果时**，插件返回的 `FileDecoration` 中，`badge` 为 `'[]'`，`propagate` 为 `false`。[工作台](https://github.com/microsoft/vscode/blob/main/src/vs/workbench/api/browser/mainThreadDecorations.ts)收到结果后，将这两个值分别填入 `letter` 和 `bubble` 字段。资源管理器据此在文件名旁显示 `[]`，父目录不显示该标记。

**与经典对象适配器相比，VS Code 将适配工作分配给了工作台和扩展宿主。** 经典对象适配器通常持有被适配对象的引用，直接调用它的方法并转换结果。VS Code 的工作台和扩展宿主可以运行在不同进程，因此由扩展宿主持有插件对象，工作台通过注册标识和通信代理向它发起请求。两者都使调用方能够沿用自己的接口，区别在于对象由谁持有、请求如何传递。

### 1.4 Phase 1 代码复用评估

Phase 1 的命令行编辑器需要根据 ID 选中和修改图形，SVG Lens 则需要保留源码中实际存在的元素，并在用户点击大纲时定位到对应标签。以下以小组仓库的 [`final` 版本](https://github.com/CYBetter/svg-editor-cli-learning/tree/ba691535e6765a0bbc5f3bc67287af0df97b9b5f/src) 为基准。扩展没有直接引入 CLI 运行模块。

| 评估对象 | Phase 1 中的相关代码 | 复用结论 |
|---|---|---|
| XML 解析 | `SvgReader.parse()`、`SaxesParser` | 可抽取事件驱动的建树逻辑，需要增加源码范围并分离编辑器专用的校验 |
| 元素模型 | `XmlElement`、`ShapeFactory`、`SvgDocument` | 可沿用有序父子结构，直接使用图形模型会引入图形种类、属性和 ID 限制 |
| 遍历与展示 | `XmlElement.walk()`、`SvgDocument.appendTreeRows()` | 可沿用先父后子的遍历顺序，需保留节点的层级和跳转范围 |

#### 1. 解析代码的复用

**Phase 1 能够识别大纲所需的元素层级。** `src/infrastructure/SvgReader.ts` 使用 `saxes` 解析 XML。收到开始标签事件时，解析器将新建的 `XmlElement` 加入父节点并压栈，遇到结束标签再出栈。对同一份 `flow.svg`，该步骤和 SVG Lens 都能读取全部 8 个元素。两者也都支持单引号属性。

**支持源码跳转还需要记录每个元素的位置。** `XmlElement` 保存标签名、命名空间、属性、文本和子节点，没有保存源码偏移。SVG Lens 在 `SvgParser.readElement()` 中同步记录完整元素和开始标签名称的范围，分别用于生成 `range` 与 `selectionRange`，以区分第 3 行和第 8 行的两个矩形。

#### 2. 模型代码的复用

**XML 树和可编辑图形模型的约束不同。** 对比小组 `final` 的 `SvgReader.read()` 与扩展的 `SvgParser.parse()`，可以观察到以下差异。

- **图形和属性限制。** 导入原始 `flow.svg` 时，Phase 1 在处理第一个矩形的 `rx` 属性时报告 `unknown attribute: rx`。另用仅含 `path` 的最小画布验证，`ShapeFactory` 会拒绝该图形类型。大纲只需识别标签、ID 和位置，可以完整显示这些元素。
- **自动分配 ID。** 对可导入的无 ID 文本元素，Phase 1 会分配 `text1` 等 ID，便于命令引用。大纲保留原始 ID，未命名的元素只显示 `text`，避免用户在源码中查找并不存在的属性。

因此，SVG Lens 借鉴 `XmlElement` 的有序子节点结构，用 `SvgNode` 保存标签名、可选 ID、子节点和源码位置，无需引入几何计算、编辑命令和全局 ID 索引。

#### 3. 遍历代码的复用

**两者访问节点的顺序相同。** `XmlElement.walk()` 利用栈按先父后子的顺序遍历元素。`TreeCommand.execute()` 调用 `SvgDocument.tree()`，后者通过 `appendTreeRows()` 递归访问图形并生成终端文本。

**两者生成的结果不同。** 终端使用缩进和连接线表达层级，VS Code 需要带有源码范围的 `DocumentSymbol` 树。SVG Lens 通过 `SvgSymbolProvider.toSymbol()` 递归转换子节点，将 `text` 放入 `g#caption` 的 `children` 中，由 VS Code 负责展开、折叠和跳转。

两个项目最适合共享的是带源码范围的 XML 节点树。命令行编辑器可在导入时校验图形并补齐 ID，扩展则直接从原始节点生成大纲。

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
以下数据由 `scripts/generate-metrics.js` 基于 TypeScript AST 从 Git 历史自动生成（完整文件明细见 [docs/metrics/metrics-report.md](../docs/metrics/metrics-report.md) 与 [docs/metrics/metrics.json](../docs/metrics/metrics.json)）：

| 分类 | 基线文件数 (`final`) | 当前文件数 | 基线行数 | 当前行数 | 行数增量 | 基线圈复杂度 | 当前圈复杂度 | 圈复杂度增量 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 内核 (`packages/core/` + `src/` 除 `Main.ts`) | 45 | 53 | 1925 | 2483 | +558 | 515 | 651 | +136 |
| 装配处 (`packages/host/` + `src/Main.ts`) | 1 | 4 | 18 | 365 | +347 | 3 | 85 | +82 |
| 插件 (`packages/plugins/`) | 0 | 17 | 0 | 578 | +578 | 0 | 111 | +111 |
| **CLI 合计** | 46 | 74 | 1943 | 3426 | +1483 | 518 | 847 | +329 |

- VSCode 扩展独立统计（不混入 CLI 重构增量）：`vscode-extension/` 共 15 个 `.ts` 文件、893 行、圈复杂度 148。
- ADR 完整文件索引：[attr-tree-001](adr/attr-tree-001-box-type-label.md)、[attr-tree-002](adr/attr-tree-002-attribute-contract.md)、[attr-tree-003](adr/attr-tree-003-modified-star.md) 及本文 2.4 节 ADR-04。

---

## 三、deepseek harness（dsh）插件需求说明与演示（负责：@黑大帅）

- 开源仓库地址：https://github.com/fdhdd/LeanProof
- 说明：dsh 插件作为独立仓库维护与发布，详细需求说明与演示见该仓库及讨论课提交文档。

---

## 四、与智能体协作的经验总结（全员汇总）

> 请每位成员至少贡献 1–2 个“AI 原建议存在架构/边界缺陷 → 人工检查发现 → 最终修正”的真实案例：

| 成员 | 场景 | AI 原方案的问题 | 人工检查方式 | 修正方案与启示 |
|---|---|---|---|---|
| @船长 | 方式 B 加载器与 `dist/` 路径 | 初始插件桩 `main` 指向源码 `index.js` 且清单校验在 `commit()` 之后 | 审查编译产物路径与回滚时机并编写端到端单测 | 改为 `main` 指向 `dist/` 产物并在 `commit()` 前通过 `getSnapshot()` 校验回滚 |
| @嘘月 | 命令插件 `stats` 的"空文档"与"无文档"边界 | 初版把两者混为一谈：测试替身把"没有文档"（`ctx.document` 为 `undefined`）也当成空文档断言 `(total 0, containers 0)`，掩盖了 `no document` 报错分支 | 逐条对照 `phase_cli_2` §2.1 判据重写用例：区分"文档存在但根节点为空"与"未 `init`/`read`"两种情形，跑出 `actual: []` 的失败后定位到是替身构造问题而非命令逻辑问题 | `runStats` 始终构造 `FakeSvgDocumentView`（`root` 可为空），另设无文档用例断言 `no document` 报错；接口 `printError(message)` 只传消息、`error: ` 前缀归宿主，契约写进测试替身注释与 PR |
| @嘘月 | 测试命令在 Node 24 本机报错 | 仓库脚本 `node --test dist/tests` 在本机 Node 24 报 `Cannot find module .../dist/tests`（把目录参数当模块加载），初看像构建或代码失败 | 读报错原文并用 `node --test dist/tests/*.test.js` 验证全部用例通过，确认是 Node 版本对目录参数处理的差异（CI 固定 Node 18，不受影响） | 本地验证改用显式文件参数，PR 中说明该差异并建议 CI 保持 Node 18；不改 `package.json` 脚本（属框架负责人目录） |

---
> Phase 1 历史架构与过程文档归档：[doc/PHASE1_README.md](PHASE1_README.md)
