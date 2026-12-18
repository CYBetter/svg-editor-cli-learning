# SVG Editor CLI（Lab2 第 7 组）

基于 TypeScript 与面向对象设计的 **SVG 命令行编辑器**，从基础交互式 REPL 编辑器（Phase 1，tag `final`）演进为 **微内核 + 插件化架构**（Phase 2，交付 tag `p2`）。

---

## 小组信息与三部分仓库地址

**组号**：第 7 组

| 学号 | 姓名 | GitHub 账号 | 负责工作 |
| --- | --- | --- | --- |
| 26213050152 | 段言 | `duanyan1997` | 第二部分：CLI 图形插件（`ShapeProvider`：6 种基础图形迁移与 `box` 复合图形） |
| 25213050414 | 席慕天 | `SimonYRSK` | 第二部分：CLI 命令插件（`Command`：`stats` 图形统计、`dir` 目录查看及文件系统适配器） |
| 25213050511 | 郑仁哲 | `fdhdd` | 第三部分：deepseek harness（dsh）插件（`LeanProof` 需求设计、实现与演示） |
| 26213050126 | 陈宇涵 | `cyuanb` | 第一部分：VSCode 插件实践（`SVG Lens` 扩展开发、设计模式分析与 Phase 1 复用评估） |
| 26213050123 | 陈亦博 | `CYBetter` | 第二部分：CLI 微内核框架重构、4 个扩展点接口、双装配加载器、CI/PR 治理与代码度量 |
| 26213050227 | 邝晓文 | `WennieCooper` | 第二部分：CLI 属性扩展点与树标签插件（`AttributeHandler` 事务契约、`box-type-label`、`modified-star`） |

- **第一部分（VSCode 插件实践）**：https://github.com/CYBetter/svg-editor-cli-learning/tree/main/vscode-extension
- **第二部分（CLI 插件式重构，tag `final` → `p2`）**：https://github.com/CYBetter/svg-editor-cli-learning
- **第三部分（dsh 插件 LeanProof）**：https://github.com/fdhdd/LeanProof

---

## 核心特性

- **交互式 SVG 命令行（`svg>`）**：支持在终端直接创建、编辑、分组、变换、查看与持久化 SVG 文档。
- **内置图形与组合模型**：支持 `rect`、`circle`、`ellipse`、`line`、`text` 与嵌套 `<g>` 容器，提供统一操作（`move`、`scale`、`set`、`delete`、`group`、`ungroup`、`addto`、`front`、`back`）。
- **撤销重做与文件持久化**：完整的编辑命令 `undo` / `redo` 历史栈，以及标准 SVG XML 的 `read` / `save` 往返读写。
- **微内核插件架构（Phase 2）**：
  - **四个核心扩展点**（定义于 `packages/core`）：`ShapeProvider`（图形类型）、`Command`（命令扩展）、`TreeDecorator`（树行尾标签）与 `AttributeHandler`（属性领域语义与事务）。
  - **双装配机制**：同时支持组合根代码装配（方式 A）与基于 `plugins.config.json` 的配置动态装配（方式 B），内置 `package.json` `contributes` 清单校验及失败暂存回滚。
  - **严格的依赖隔离**：内核与领域层不依赖任何具体插件或加载器实现，由 CI 自动化校验。

---

## 项目结构

```text
.
├── src/                        # SVG CLI 核心领域模型、内置命令、REPL 与 XML 读写
├── packages/
│   ├── core/                   # 微内核公开抽象与四个扩展点接口
│   ├── host/                   # 统一插件注册表、方式 A 组合根与方式 B 动态加载器
│   └── plugins/                # 独立可测试的插件包目录
├── tests/                      # 单元测试、集成测试与 CLI 会话回放测试
├── scripts/                    # 依赖隔离检查与自动化脚本
├── doc/                        # 架构文档、ADR、贡献指南与 Phase 1 归档记录
├── docs/metrics/               # 从 Git 历史自动生成的 final → p2 代码度量对比
├── plugins.config.json         # 声明式插件配置文件（方式 B）
└── .github/workflows/ci.yml    # GitHub Actions CI（编译、隔离检查与全量测试）
```

---

## 快速开始

### 环境要求

- **Node.js** `>= 18.17`
- **npm**

### 安装与运行

```bash
npm ci
npm run cli
```

在 `svg>` 提示符下尝试一个最小编辑会话：

```text
init 800 600
create rect r1 10 20 100 50 #4a90d9
create circle c1 200 100 30 #f5a623
tree
move r1 30 10
save demo.svg
```

### 构建与测试

```bash
npm run build             # TypeScript 编译（输出至 dist/）
npm test                  # 运行全量测试套件（Node 内置测试运行器）
npm run check:isolation   # 校验内核、领域层、插件与加载器的依赖隔离
```

---

## 插件配置示例

通过仓库根目录的 `plugins.config.json` 即可声明式加载插件，无需修改宿主源码：

```json
{
  "plugins": [
    {
      "module": "./packages/plugins/plugin-commands-stub",
      "enabled": true
    }
  ]
}
```

每个插件包在自身的 `package.json` 中通过 `contributes`（`shapes`、`commands`、`decorators`、`attributes`）声明提供的扩展项。启动时，加载器会自动核对声明与实际注册是否一致，并在加载或激活异常时回滚该插件的暂存注册，保障主程序稳定运行。

---

## 文档导航

- [架构与设计文档](doc/README.md) — Phase 1 架构方案与过程记录
- [Phase 2 架构分析与讨论课报告](doc/PHASE2_REPORT.md) — 扩展点清单、ADR、设计模式分析与 AI 协作经验
- [Phase 1 演练记录归档](doc/PHASE1_WALKTHROUGH.md) — Phase 1 分步 CLI 体验与回放说明
- [贡献与插件开发指南](doc/CONTRIBUTING.md) — 目录分工、扩展点接口规范与 PR 协作流程
