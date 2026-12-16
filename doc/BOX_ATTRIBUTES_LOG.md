# box 属性插件独立开发与验证记录

日期：2026-12-16。上游基线：28edfe4。

## 独立 PR 边界

原实现 810c21d 基于标签分支；现新建 feat/box-attributes-independent，仅移植属性包、属性独立/宿主/CLI 测试、公开接口图形替身及属性 ADR。

本分支不含 box-type-label 包、其 6 项测试、第一阶段计划/日志和 test-local.ps1，不修改共享插件 README、核心、宿主、其他插件、根配置、锁文件或 CI。所有新增生产代码只依赖 core 接口。

原组合保存在本地 integration/box-label-and-attributes（810c21d），仍可整体回归。该分支仅用于本地组合，不作为第二个 PR 的来源。

## 设计与 AI 协作

- box-fill、box-label 使用类实例注册，priority=0；按宿主规则最高优先级执行，并列拒绝。
- handles 纯查询，apply 写入前检查两个直接部件的唯一 id、类型及容器属性，避免错误地修改容器外同名对象。
- 事务和历史由宿主统一处理。测试对部分修改后抛错验证文档引用、dirty、原有 undo/redo 均保留，不能只检查属性值。
- 开发中 CLI 禁用测试曾错误地假设 stderr 始终为空，真实运行发现 label 的预期错误输出在 stderr。修正为分别收集两个流，成功模式无错误，禁用模式断言具体错误，并分别进行双装配的逐字节比较。
- 拆分时主动排除旧 dist 中残留的标签测试；切换分支后先清理构建产物再编译，避免把组合测试误报为独立测试。

## 验证

独立分支清理 dist 后构建通过，Node 22 显式枚举编译后测试文件执行：140 项通过、0 失败（上游 128 项 + 属性新增 12 项）。

随后切换本地组合分支，清理 dist 并运行全量回归：146 项通过、0 失败（额外包含标签 6 项）。已回到独立属性分支再次清理并构建，当前 dist 不含标签残留。隔离检查通过，未修改受保护目录及其他插件。

```powershell
npm run build
$testFiles = @(Get-ChildItem -LiteralPath dist/tests -Recurse -File -Filter '*.test.js' |
    Sort-Object FullName | Select-Object -ExpandProperty FullName)
node --test @testFiles
npm run check:isolation
```

旧 npm test 的目录入口在本机 Node 22 不兼容；不从 PR #1 复制本地脚本，也不修改 CI。切换不同功能分支时需先清理本仓库的 dist，以上命令本身不会删除旧构建文件。

图形提供者仍为独立替身，正式图形包与 modified-star 尚待联调。此分支尚未推送/创建 PR，发布前仍需用户确认。
