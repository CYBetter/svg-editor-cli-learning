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

### 2026-12-16：同步上游与真实 CLI 验证

- fetch 后上游为 28edfe4；执行 git rebase origin/main，无冲突。
- 历史提交映射：75ea2d0 → 367c8d6（准备）；c86c0aa → 011a216（插件）。下方 12/14 记录保留当时的历史编号。
- 新增 BoxTypeLabelCli.test.ts，真实 Node CLI 子进程执行 init/create/tree/move/undo/redo，覆盖嵌套 box 和 tree 子树。
- 图形由独立测试提供者构造；正式 box 插件尚未联调。
- A/B 输出用 Buffer 逐字节比较；配置禁用与未注册装饰器逐字节一致；启用/禁用仅差标签后缀。
- 全量脚本退出码 0，134 tests、134 pass、0 fail，含上游新增 4 项和本次新增 1 项。构建通过。
- 上游已实现事务与处理器优先级，本模块后续沿用其契约；修改事件空 nodeIds 及代码装配 manifest 校验仍需框架补足。
- 文档与 PR 草稿已改为当前集成状态；未推送、未创建 PR。

### 阶段 1：box 类型标签（2026-12-14）

- 工作分支：`feat/box-type-label`，基线仍为 `51f9bb2`；准备材料已单独提交为 75ea2d0。
- 新增独立插件子包、类实现、默认注册入口、manifest、README、ADR；未修改内核、宿主、其他插件或根配置。
- 独立测试 4 项；宿主加载测试 1 项，含代码/配置加载及禁用。
- 全量兼容测试脚本退出码 0：129 tests、129 pass、0 fail，构建通过。
- 首次构建发现 assert.deepEqual 对 errors 数组的类型收窄使后续 push 参数变成 never，改为检查长度并显示错误。
- 人工复核发现 Windows 临时目录可能位于不同磁盘，不能拼成相对模块路径；加载测试改为仓库内临时目录并在 finally 清理。
- 加载测试首次失败暴露编译后 __dirname 向上层级多一级，修正为定位实际仓库根后通过。
- 未验证：真实 CLI tree 渲染、modified-star 并存、事务与属性处理（不属于本阶段）。
- 额外发现：代码装配现有 bootstrap 没有 manifest 校验，需框架负责人统一修复；不能称双装配完整验收通过。
- PR 发布状态：尚未请求用户确认、未创建远端 PR、未推送。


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
