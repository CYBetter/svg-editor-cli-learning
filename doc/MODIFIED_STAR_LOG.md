# modified-star 开发与 AI 协作记录

2026-12-16：从 origin/main 的 28edfe4 新建独立分支 feat/modified-star，不带入 PR #1 标签实现和 PR #2 属性实现。

## 决策与检查

- 开发前核实宿主：所有成功 edit 发 node-modified，但 nodeIds 为空；save/read/init 成功发清除事件；undo-redo 只有整体 dirty。
- AI 原设想逐节点 id 集合无法在真实宿主工作。检查后明确调整为文档级编辑语义：每行同一状态，undo 不清除。ADR 明确祖先/新建/顺序取舍和不能定位具体变化的代价，不冒充逐节点跟踪。
- 用私有布尔值封装状态，默认导出每次激活创建新实例；业务代码只依赖 core。
- 独立测试以禁止任何节点访问的 Proxy 验证 decorate 无读写副作用。多个实例测试防止状态串扰。
- 宿主测试覆盖 save/read/edit 失败不误标或清除、真实 undo 回到保存点、子树以及独立标签的注册顺序。
- CLI 测试真正写入临时 SVG，清理后验证不残留，A/B 输出逐字节一致；禁用与不注册一致，星号不写入文件。

## 验证结果

清理本仓库 dist 后构建并执行全量测试，138 项通过、0 失败（上游 128 + 新增 10）。原 npm test 目录入口在本机 Node 22 不兼容，采用 PowerShell Get-ChildItem 显式枚举 *.test.js 后调用 node --test，未修改 CI。

本地组合分支 integration/attr-tree-complete 合并三个业务包后：156 项全量回归通过。另运行仓库外 `lab2/verify-attr-tree-combined.cjs`，实际加载 box 属性、box 标签和 modified-star 包，验证属性修改、保存/撤销后标记以及 `(box) *` / `* (box)` 两种注册顺序。图形仍使用独立测试提供者，不代表正式图形插件已验收。

组合验证后已回独立分支，清理 dist 并重建。独立分支隔离检查通过，核心、宿主、其他插件和共享配置无差异。

正式图形插件仍未联调；没有在此业务分支修改框架事件或复制其他业务插件。发送第三个 PR 前必须再次请用户确认。
