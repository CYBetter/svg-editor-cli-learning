# plugin-command-stats

`stats` 命令插件：统计当前文档的叶子图形数量与容器数量。

通过 `packages/core` 的 `Command` 扩展点接入：`activate(ctx)` 调用 `ctx.registerCommand` 注册命令 `stats`，与内置命令表无关；`package.json` 的 `contributes.commands` 为 `["stats"]`，与注册名一致（方式 B 加载器校验）。插件只依赖 `packages/core`，不依赖 `packages/host/` 与 `src/`（`npm run check:isolation` 校验）。

`mutatesDocument` 为 `false`：只读遍历 `SvgDocumentView`，不修改文档、不进入 undo 栈。

## 规则

- 从画布根 `<svg>` 的子节点按当前子节点顺序深度优先遍历；根不计入。
- 普通 `g` 与复合图形（如 `box`）只计入 containers，其内部叶子照常计数（按 `isContainer` 判断，不依赖类型名）。
- 叶子按图形类型（`SvgNode.tagName`）计数，类型顺序按首次出现顺序（`Map` 插入序）。
- `total` 为所有叶子数量；空文档输出 `(total 0, containers 0)`。
- 无文档（`ctx.document` 为 `undefined`）经 `printError` 报 `no document. use 'init' or 'read' first`；带参数报 `usage: stats`。

输出示例：

```text
svg> stats
rect: 3  circle: 1  text: 2  (total 6, containers 2)
```

## 装配

代码方式（方式 A）把本目录默认导出交给宿主组合根：

```ts
const registry = bootstrapWithPlugins([statsPlugin]);
```

配置方式（方式 B）在仓库根 `plugins.config.json` 的 `plugins` 数组加入：

```json
{ "module": "./packages/plugins/plugin-command-stats" }
```

两种方式产物完全相同；未加载时执行 `stats` 由宿主报 `error: unknown command: stats`，`help` 也不会列出它。

## 测试

仓库根构建后执行：

```bash
npm run build
node --test dist/tests/plugin-command-stats.test.js
node --test dist/tests/plugin-command-stats-cli.test.js
```

前者是插件级测试（替身 `CommandContext` / `SvgNode` / `SvgDocumentView`，覆盖统计规则、空文档、无文档、参数校验、只读、注册与清单一致、配置装配）；后者是 CLI 级测试（真实 `CommandDispatcher` + `EditorSession` + 注册表：分发、`help` 动态列出、未加载报错、不进 undo 栈、方式 A/B 逐字节一致）。
