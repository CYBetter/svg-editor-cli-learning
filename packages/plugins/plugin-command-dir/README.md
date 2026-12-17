# plugin-command-dir

`dir` 命令插件：列出 CLI 进程当前工作目录的直接子项。

通过 `packages/core` 的 `Command` 扩展点接入：`activate(ctx)` 调用 `ctx.registerCommand` 注册命令 `dir`，与内置命令表无关；`package.json` 的 `contributes.commands` 为 `["dir"]`，与注册名一致（方式 B 加载器校验）。插件只依赖 `packages/core`，不依赖 `packages/host/` 与 `src/`（`npm run check:isolation` 校验）。

`mutatesDocument` 为 `false`：不读取也不改变文档、dirty 状态与 undo/redo 历史；命令不读 `ctx.document`，未 `init`/`read` 时也可用，不触发 Phase 1 文档类命令的 undo 限制。

## 规则

- 输入目录取 `CommandContext.cwd`（宿主传 `process.cwd()`，不是当前 SVG 文件所在目录）。
- 目录在前、文件在后；组内按名称升序，用 UTF-16 码位比较（`a < b`，不用 `localeCompare`），同一目录在任何机器、任一装配方式下输出逐字节一致。
- 每行 `[DIR]  name` / `[FILE]  name`（标记后两个空格）；包含 `.` 开头的隐藏项，不含 `.` 与 `..`。
- 空目录输出 `(empty directory)`。
- 读取失败：调用 `ctx.printError('cannot read directory: <path>')` 后正常返回，不抛异常、不影响后续命令（宿主 `PluginCommandAdapter` 加 `error: ` 前缀，最终输出 `error: cannot read directory: <path>`）。
- 符号链接等特殊项：`dirent` 既非目录也非普通文件时用 `statSync` 跟随目标分类为 `[DIR]`/`[FILE]`，`stat` 失败按 `[FILE]` 显示，不遍历目标目录。
- 带参数报 `usage: dir`。

输出示例：

```text
svg> dir
[DIR]  docs
[DIR]  plugins
[FILE]  demo.svg
[FILE]  package.json
```

## 适配器模式

| 角色 | 实现 | 职责 |
|---|---|---|
| Target（目标接口） | `DirectoryReader.ts` 的 `DirectoryReader` | `read(path): readonly DirectoryEntry[]`，命令唯一依赖的目录访问抽象 |
| Adaptee（被适配者） | Node `fs.readdirSync` / `fs.statSync` | 真实文件系统能力，接口与目标不兼容（返回 `Dirent`、失败抛 fs 错误） |
| Adapter（适配器） | `NodeFileSystemDirectoryReader.ts` | 调用 fs、过滤 `.`/`..`，把 `Dirent` 适配为值对象 `DirectoryEntry(name, kind)` |
| Client（使用者） | `DirCommand.ts` | 只依赖 `DirectoryReader`，不 `import fs`；读取 `ctx.cwd` 并格式化输出 |
| 测试替身 | `tests/support/FakeDirectoryReader.ts` | 同一接口的内存实现，覆盖混合项、空目录、隐藏项、读取失败、稳定排序 |

## 装配

代码方式（方式 A）把本目录默认导出交给宿主组合根：

```ts
const registry = bootstrapWithPlugins([dirPlugin]);
```

配置方式（方式 B）在仓库根 `plugins.config.json` 的 `plugins` 数组加入：

```json
{ "module": "./packages/plugins/plugin-command-dir" }
```

两种方式产物完全相同；未加载时执行 `dir` 由宿主报 `error: unknown command: dir`，`help` 也不会列出它。

## 测试

仓库根构建后执行：

```bash
npm run build
node --test dist/tests/plugin-command-dir.test.js
node --test dist/tests/plugin-command-dir-cli.test.js
```

前者是插件级测试（测试替身覆盖混合项、空目录、隐藏项、读取失败、稳定排序、无文档可用、参数校验；真实 `NodeFileSystemDirectoryReader` 在固定临时目录上验证混合项、空目录、不存在目录、符号链接分类；方式 A/B 逐字节一致）；后者是 CLI 级测试（真实 `CommandDispatcher` + `EditorSession` + 注册表：无文档可用、`help` 动态列出、未加载报错、不改文档/dirty/undo 历史、不施加 Phase 1 的 undo 边界、方式 A/B 逐字节一致）。
