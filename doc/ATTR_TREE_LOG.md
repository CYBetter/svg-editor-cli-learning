# 开发与 AI 协作记录

## 2026-12-14：本地准备

- 克隆小组仓库到 `lab2/svg-editor-cli-learning`，基线 `51f9bb2`。
- 本地准备分支 `docs/attr-tree-plan`；未推送、未创建 PR。
- 工具：Git 2.43.0.windows.1；Node v22.14.0；npm 11.12.1。项目允许 Node >=18.17，CI 使用 Node 18；本机检查不能替代 CI 环境验证。
- gh 未安装；远端身份与个人 fork 尚未配置，不影响本地编译测试。
- 核对协作指南和扩展点；当前依赖缺口及开发顺序见 ATTR_TREE_PLAN.md。
- `npm ci`：成功，安装 5 个锁定依赖；未修改锁文件。
- TypeScript 构建：通过（随测试脚本执行）。
- `npm run check:isolation`：通过，扫描 18 个 core/domain 文件、1 个插件文件。
- 原始 `npm test`：Node 22 下 `node --test dist/tests` 报 MODULE_NOT_FOUND，不能标记通过；最初沙箱内另有 spawn EPERM 限制。
- 增加 `scripts/test-local.ps1`：显式枚举编译后的测试文件，不修改原 package.json 或 CI。
- `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-local.ps1`：退出码 0；124 tests，124 pass，0 fail。
- AI 检查与修正：最初沿用仓库的测试目录入口；实际运行暴露 Node 22 兼容问题后，改用显式文件列表，保留原脚本失败事实，避免误报基线。
- 新插件尚未实现；上述 124 项是既有测试，不代表属性事务或树事件已完成集成。

## 后续每次开发填写

- 日期 / 分支 / 基线提交：
- 目标与对应实验要求：
- 实际修改文件与职责：
- AI 建议：
- 人工检查发现（没有发现也如实说明）：
- 采用/拒绝/修正理由：
- 验证命令、退出码、测试数量及实际结果：
- 集成依赖与尚未验证内容：
- 关联提交 / PR（发布后补充）：
- 用户 PR 发布确认：未请求 / 已确认（记录确认对应的变更范围）。
