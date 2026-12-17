# 图形插件目录

由图形插件负责同学在此目录实现：
- Phase 1 原有 6 种基础图形的 `ShapeProvider` 迁移
- `box` 复合图形 `ShapeProvider`

## 当前实现状态（段言）

已实现（按 `packages/core/extension-points/shape-provider.ts` 契约）：

- `index.ts`：`PluginModule`，`activate` 时注册 7 个 `ShapeProvider`（`g/rect/circle/ellipse/line/text/box`）。
- `providers.ts`：各 `ShapeProvider` 的 `create`（参数校验 + 节点构造）；`box` 额外提供 `matches`（`data-kind="box"`）与 `allowUngroup=false`。
- `svg-node.ts`：一个契约合规的 `SvgNode` 实现 `SimpleSvgNode`，用于产出“游离节点树”。
- `package.json`：`contributes.shapes = ["g","rect","circle","ellipse","line","text","box"]`（须与实际注册集合一致）。
- 独立单测：`tests/plugin-shapes.test.ts`（只依赖 host 的 `bootstrapWithPlugins`，不依赖内核 CLI）。

## box 语义（对齐 phase_cli_1 §4.4）
- 容器 `g`，携带 `data-kind="box"`；
- 子部件 id 派生：`<id>-rect`（rect，几何=box 的 x/y/w/h）、`<id>-label`（text，位置 x+20,y+35，内容=标题）；
- `allowUngroup` 返回 false（复合图形不可 ungroup）；
- 读回降级：未安装本插件时按普通 `g` 处理（`matches` 以 `data-kind` 识别）。

## 待与框架负责人（@船长）对齐的接线缺口【重要】
当前仓库里插件基础设施（`packages/host` 的注册表/加载器/引导）**尚未接入 CLI 内核**：
- `src/application/commands/CreateCommand.ts` 仍直接 `new ShapeFactory()`，未使用 `registry.getShape(type)`；
- `src/Main.ts` 未调用 `bootstrapWithPlugins` / `bootstrapFromConfig`，`EditorSession`/`CommandDispatcher` 不接收注册表；
- 因此 `registry.getShape(...)` 全仓无内核调用点。

→ 本插件的 `ShapeProvider` 可以独立注册与被单测消费，但要让 `create box` 在 CLI 中真正生效，需要框架侧完成“内核消费注册表”的接线（属 @船长 职责）。另需确认 `ShapeProvider.create` 返回的 `SvgNode` 如何接入内部 `SvgDocument`（当前文档模型接受的是 `Shape`，与 `SvgNode` 尚未统一）。
