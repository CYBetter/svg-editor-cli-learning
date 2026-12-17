# CLI 重构代码度量报告（自动生成）

- 基准版本：`final` (`70cc370`)
- 目标版本：`HEAD` (`8fde6ff`)
- 统计脚本：`scripts/generate-metrics.js`（基于 TypeScript AST 自动解析，从 Git 历史读取源码，排除 `tests/`、`dist/`、`node_modules/`；`vscode-extension/` 单独列出，不混入 CLI 重构增量）

## 1. CLI 分类汇总与增量对比（内核 / 装配处 / 插件）

| 分类 | 基线文件数 (`final`) | 当前文件数 | 基线行数 | 当前行数 | 行数增量 | 基线圈复杂度 | 当前圈复杂度 | 圈复杂度增量 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 内核 (`packages/core/` + `src/` 除 `Main.ts`) | 45 | 53 | 1925 | 2483 | +558 | 515 | 651 | +136 |
| 装配处 (`packages/host/` + `src/Main.ts`) | 1 | 4 | 18 | 365 | +347 | 3 | 85 | +82 |
| 插件 (`packages/plugins/`) | 0 | 17 | 0 | 578 | +578 | 0 | 111 | +111 |
| **CLI 合计** | 46 | 74 | 1943 | 3426 | +1483 | 518 | 847 | +329 |

## 2. VSCode 扩展独立统计（不计入 CLI 增量）

| 目录 | 文件数 | 总行数 | 非空行数 | 圈复杂度 |
|---|---:|---:|---:|---:|
| `vscode-extension/` | 15 | 893 | 811 | 148 |

## 3. 当前 CLI 文件清单明细

### 3.1 内核层

| 文件路径 | 总行数 | 非空行数 | 圈复杂度 |
|---|---:|---:|---:|
| `packages/core/extension-points/attribute-handler.ts` | 19 | 16 | 1 |
| `packages/core/extension-points/command.ts` | 20 | 17 | 1 |
| `packages/core/extension-points/shape-provider.ts` | 19 | 16 | 1 |
| `packages/core/extension-points/tree-decorator.ts` | 18 | 15 | 1 |
| `packages/core/index.ts` | 7 | 6 | 1 |
| `packages/core/model/shape.ts` | 26 | 24 | 1 |
| `packages/core/plugin-context.ts` | 39 | 34 | 1 |
| `src/application/CommandToken.ts` | 6 | 5 | 1 |
| `src/application/DocumentReader.ts` | 6 | 4 | 1 |
| `src/application/DocumentSaver.ts` | 7 | 5 | 1 |
| `src/application/EditorSession.ts` | 143 | 126 | 26 |
| `src/application/HistoryEntry.ts` | 18 | 12 | 4 |
| `src/application/LoadedDocument.ts` | 22 | 17 | 4 |
| `src/application/commands/AddToCommand.ts` | 19 | 15 | 2 |
| `src/application/commands/BackCommand.ts` | 18 | 14 | 2 |
| `src/application/commands/CanvasCommand.ts` | 21 | 17 | 5 |
| `src/application/commands/Command.ts` | 10 | 7 | 4 |
| `src/application/commands/CreateCommand.ts` | 33 | 29 | 6 |
| `src/application/commands/DeleteCommand.ts` | 18 | 14 | 2 |
| `src/application/commands/EditCommand.ts` | 12 | 9 | 3 |
| `src/application/commands/FrontCommand.ts` | 18 | 14 | 2 |
| `src/application/commands/GroupCommand.ts` | 20 | 16 | 2 |
| `src/application/commands/HelpCommand.ts` | 60 | 57 | 6 |
| `src/application/commands/InitCommand.ts` | 20 | 16 | 4 |
| `src/application/commands/MoveCommand.ts` | 24 | 20 | 2 |
| `src/application/commands/ReadCommand.ts` | 17 | 13 | 2 |
| `src/application/commands/RedoCommand.ts` | 12 | 9 | 2 |
| `src/application/commands/SaveCommand.ts` | 17 | 13 | 2 |
| `src/application/commands/ScaleCommand.ts` | 22 | 18 | 2 |
| `src/application/commands/SetCommand.ts` | 46 | 40 | 15 |
| `src/application/commands/ShowCommand.ts` | 17 | 13 | 2 |
| `src/application/commands/TreeCommand.ts` | 17 | 13 | 2 |
| `src/application/commands/UndoCommand.ts` | 12 | 9 | 2 |
| `src/application/commands/UngroupCommand.ts` | 19 | 15 | 2 |
| `src/cli/CliApp.ts` | 28 | 25 | 9 |
| `src/cli/CommandDispatcher.ts` | 82 | 76 | 12 |
| `src/cli/CommandTokenizer.ts` | 52 | 49 | 15 |
| `src/domain/CircleShape.ts` | 63 | 54 | 15 |
| `src/domain/DrawingWriter.ts` | 11 | 10 | 1 |
| `src/domain/EllipseShape.ts` | 63 | 54 | 18 |
| `src/domain/GroupShape.ts` | 92 | 76 | 33 |
| `src/domain/LineShape.ts` | 66 | 57 | 16 |
| `src/domain/Numeric.ts` | 26 | 22 | 8 |
| `src/domain/RectShape.ts` | 64 | 55 | 18 |
| `src/domain/Shape.ts` | 168 | 137 | 62 |
| `src/domain/ShapeFactory.ts` | 175 | 165 | 57 |
| `src/domain/ShapeNodeAdapter.ts` | 144 | 113 | 34 |
| `src/domain/SvgDocument.ts` | 279 | 254 | 109 |
| `src/domain/TextShape.ts` | 64 | 53 | 17 |
| `src/infrastructure/SvgFileStore.ts` | 67 | 62 | 15 |
| `src/infrastructure/SvgReader.ts` | 142 | 133 | 58 |
| `src/infrastructure/SvgWriter.ts` | 57 | 52 | 27 |
| `src/infrastructure/XmlElement.ts` | 38 | 32 | 12 |

### 3.2 装配处

| 文件路径 | 总行数 | 非空行数 | 圈复杂度 |
|---|---:|---:|---:|
| `packages/host/bootstrap.ts` | 28 | 25 | 4 |
| `packages/host/loader.ts` | 177 | 158 | 49 |
| `packages/host/registry.ts` | 114 | 98 | 21 |
| `src/Main.ts` | 46 | 40 | 11 |

### 3.3 插件层

| 文件路径 | 总行数 | 非空行数 | 圈复杂度 |
|---|---:|---:|---:|
| `packages/plugins/plugin-attr-tree-stub/box-attributes/BoxAttributeHandler.ts` | 49 | 40 | 18 |
| `packages/plugins/plugin-attr-tree-stub/box-attributes/index.ts` | 13 | 10 | 1 |
| `packages/plugins/plugin-attr-tree-stub/box-type-label/BoxTypeLabelDecorator.ts` | 13 | 10 | 4 |
| `packages/plugins/plugin-attr-tree-stub/box-type-label/index.ts` | 12 | 9 | 1 |
| `packages/plugins/plugin-attr-tree-stub/modified-star/ModifiedStarDecorator.ts` | 29 | 25 | 9 |
| `packages/plugins/plugin-attr-tree-stub/modified-star/index.ts` | 12 | 9 | 1 |
| `packages/plugins/plugin-command-dir/DirCommand.ts` | 64 | 55 | 12 |
| `packages/plugins/plugin-command-dir/DirectoryEntry.ts` | 18 | 14 | 2 |
| `packages/plugins/plugin-command-dir/DirectoryReader.ts` | 13 | 11 | 1 |
| `packages/plugins/plugin-command-dir/NodeFileSystemDirectoryReader.ts` | 35 | 32 | 9 |
| `packages/plugins/plugin-command-dir/index.ts` | 14 | 11 | 1 |
| `packages/plugins/plugin-command-stats/StatsCommand.ts` | 55 | 47 | 10 |
| `packages/plugins/plugin-command-stats/index.ts` | 12 | 9 | 1 |
| `packages/plugins/plugin-commands-stub/index.ts` | 18 | 15 | 2 |
| `packages/plugins/plugin-shapes-stub/index.ts` | 11 | 8 | 2 |
| `packages/plugins/plugin-shapes-stub/providers.ts` | 157 | 146 | 27 |
| `packages/plugins/plugin-shapes-stub/svg-node.ts` | 53 | 43 | 10 |
