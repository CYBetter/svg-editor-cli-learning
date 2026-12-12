# Phase 2 团队协作、插件开发与 PR 对接指南

本文档面向参与本项目 Phase 2 开发的小组成员，约定目录分工、Fork + PR 协作流程、接口对接方式与合入检查清单。

---

## 0. 目录职责与协作流程

| 目录 | 归属角色 | 职责说明 |
|---|---|---|
| `src/`、`packages/core/`、`packages/host/` | 框架负责人（@船长） | 内核解耦、4 个扩展点接口、统一注册表、双装配加载器与 CI |
| `packages/plugins/plugin-commands-stub/` | 命令插件同学 | `Command` 扩展点实现（`stats`、`dir` 及文件系统适配器） |
| `packages/plugins/plugin-shapes-stub/` | 图形插件同学 | `ShapeProvider` 扩展点实现（6 种基础图形迁移 + `box` 复合图形） |
| `packages/plugins/plugin-attr-tree-stub/` | 属性与树标签同学 | `AttributeHandler`（事务/回滚）与 `TreeDecorator`（`modified-star`、`(box)`） |
| `vscode-extension/` | VSCode 插件同学 | 第一部分 VSCode 扩展（与 `src/` 同级，已在 `tsconfig.json` 中排除） |
| `doc/PHASE2_REPORT.md` | 全员协作 | 12/18 讨论课提交文档与最终 `doc/README.md` 汇总草稿 |

**协作步骤**：
1. 先 **Fork** 本仓库到个人账号，克隆到本地后运行 `npm ci`、`npm test`、`npm run check:isolation`；
2. 从 `main` 拉取**短功能分支**（如 `feat/plugin-stats`、`feat/plugin-box`），仅在自己负责的目录与测试中开发；
3. 提第一个 PR 到主仓库 `main`，通过 CI 审核合并后将受邀（Invite）加入主仓库，后续直接在主仓库拉短分支提 PR。

---

## 1. 四个扩展点接口位置

所有插件**只能**从 `packages/core` 导入类型与接口：

- `packages/core/extension-points/shape-provider.ts`：`ShapeProvider`（图形插件）
- `packages/core/extension-points/command.ts`：`Command`、`CommandContext`（命令插件 `stats` / `dir`）
- `packages/core/extension-points/tree-decorator.ts`：`TreeDecorator`、`DocumentEvent`（树标签 `modified-star` / `(box)`）
- `packages/core/extension-points/attribute-handler.ts`：`AttributeHandler`、`AttributeMutationContext`（属性领域语义）
- `packages/core/plugin-context.ts`：`PluginContext`、`PluginModule`

> 如需在接口上补充字段或方法，请先在群里和框架负责人（@船长）对齐并由框架 PR 统一更新，**不要在业务插件 PR 里私自修改 `packages/core/`**。

---

## 2. 插件包的标准写法（同时兼容方式 A 与方式 B）

参考示例：`packages/plugins/plugin-commands-stub/`

### 2.1 `package.json` 规范

由于 `tsconfig.json` 将编译产物输出到 `dist/`，插件 `package.json` 的 `main` 字段须指向对应的 `dist/` 入口文件，并在 `contributes` 中准确声明注册项名称：

```json
{
  "name": "@svgframe/plugin-example",
  "version": "0.1.0",
  "main": "../../../dist/packages/plugins/plugin-example/index.js",
  "contributes": {
    "shapes": [],
    "commands": ["example"],
    "decorators": [],
    "attributes": []
  }
}
```

> **注意**：`contributes` 声明的名称集合必须与 `activate(ctx)` 实际注册的名称集合**完全一致**，否则方式 B 加载器会拒绝加载并回滚。

### 2.2 `index.ts` 默认导出规范

```ts
import { PluginContext, PluginModule } from '../../core';

const plugin: PluginModule = {
  activate(ctx: PluginContext): void {
    // 调用 ctx.registerCommand / registerShape / registerTreeDecorator / registerAttributeHandler
  },
};

export default plugin;
```

---

## 3. 提交 PR 前本地必跑检查

每次提 PR 前请在本地执行以下 3 条命令，全部通过后再提交：

```powershell
npm run build
npm run check:isolation
npm test
```

### PR 自查清单
- [ ] 使用短功能分支提交，单次 PR 只聚焦一个清晰功能
- [ ] 插件测试独立可运行（`dir` 需同时提供测试替身测试与临时目录真实文件系统测试；`modified-star` 需封装状态在实例字段中，禁止模块级变量）
- [ ] 未在插件中 `import` `packages/host/` 或 `src/` 内部实现
- [ ] 接入新插件的提交未修改内核或其他插件目录
- [ ] 记录了本次开发中使用 AI 协作的检查与修正点（准备填入 `doc/PHASE2_REPORT.md`）
