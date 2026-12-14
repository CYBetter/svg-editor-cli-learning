# 属性契约与树标签开发计划

准备日期：2026-12-14。基线：`51f9bb2649cd211ebecb1e5f00623eb8276a2c6c`。

## 范围与发布约定

负责 box 的 fill/label 属性处理器、属性调用契约、modified-star 与 box 类型标签，以及独立测试、ADR、讨论课材料。
本地路径：`lab2/svg-editor-cli-learning`。准备分支：`docs/attr-tree-plan`。
**每次创建 PR 前必须取得用户对具体差异、验证结果、目标仓库/分支和 PR 描述的确认。准备期间不 push、不创建远端 fork、不发送 PR。**
当前 origin 为小组仓库，只用于获取更新；尚未配置个人 fork。不要直接向 main 推送。
Git 作者沿用本机已有设置，尚未核验 GitHub 邮箱归属。

## 已检查的现状

- 四个扩展点及注册/加载骨架已存在；属性与树标签目录只有 README。
- `src/Main.ts` 仍启动旧 CLI；不能把加载器独立测试通过当作真实 CLI 接入完成。
- AttributeMutationContext 提供受控修改方法，但没有表达事务边界；宿主调用与历史行为需明确。
- TreeDecorator 可接收创建、修改、保存、加载、undo-redo 事件；最后一类只有整体 dirty。
- 本机 Git、Node、npm 可用，gh 未安装。基线检查结果见开发记录。

## 文件与职责边界

- 业务代码：`packages/plugins/plugin-attr-tree-stub/`，初期沿用团队预留路径以减少重命名冲突。
- 测试：`tests/attr-tree/`，以公开接口测试替身覆盖，不导入其他业务插件。
- 文档：本计划、`doc/ATTR_TREE_LOG.md`、后续 `doc/adr/` 下专属 ADR。
- 不在业务 PR 中自行修改 `src/`、`packages/core/`、`packages/host/`；接口缺口先列清单，由框架 PR 落地。
- 全局文档 `doc/PHASE2_REPORT.md` 最后只提交本章节，减少多人冲突。

## 开发前对齐清单（尚待团队确认）

1. 框架负责人：set 如何查询处理器、多命中规则、默认属性回退、统一事务及历史入口。
2. 建议多命中拒绝；处理失败整体回滚且不回退默认处理；成功一次 set 只生成一次历史。
3. 框架负责人：原子执行前快照、失败恢复（包括 dirty、undo/redo 与已有 redo 分支），成功后再发布事件。
4. 图形负责人：通过公开 `getAttribute('data-kind') === 'box'` 识别 box，必要子部件 id 为 `<id>-rect`/`<id>-label`；必须校验其归属与类型，不能只做全局同名查找。以上是提案，需确认其实现支持。
5. dirty 提案：选择作业允许的“发生过编辑命令”语义；新建即标记，保存/加载清除，undo 不撤销已有编辑标记；不向祖先传播。须覆盖创建后撤销及保存后撤销行为，后者需要宿主提供受影响 id 或补充事件约定。不能因现有事件不足而静默漏标。
6. renderer 如何为根 SVG 和每个节点调用装饰器；按稳定注册顺序拼接非空标签。无插件时必须保持原输出。
7. 标签只观察已提交事件；失败命令不更新状态；明确 init、read、save 失败不触发清除。
8. 装配负责人提供 A/B 入口、插件清单和固定会话。CLI 事务与渲染接通前，独立测试不作为集成验收。

## 分阶段步骤与 PR 划分

### 0. 准备与契约（12/14）
- 完成依赖安装、构建、全量测试与隔离基线；记录真实结果。
- 与 A/图形同学确认上述接口；写属性契约、dirty/传播与标签顺序 ADR。
- 准备分支只放计划和记录，是否单独发文档 PR 由用户决定。

### 1. box 类型标签（建议首个功能 PR，12/15）
- 类实现 TreeDecorator，只依赖 core 公开接口。
- 默认导出注册模块、准确的 package.json contributes；支持独立启停。
- 独立测试普通节点、box、嵌套 box、重复调用无副作用、注册名与清单。
- 使用 `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-local.ps1 -TestDirectory dist/tests/attr-tree` 运行本模块测试（目录建立后可用）。

### 2. 属性处理器（第二个功能 PR，12/15–16）
- 实现 fill 与 label 路由、必要部件检查、非法目标报错；handles 保持纯查询。
- 用替身验证修改目标与值、普通图形不匹配、缺失上下文/部件的明确失败。
- 宿主集成测试验证：无命中旧规则、多命中、一个 undo 单元、redo、部分修改抛错整体恢复、既有 redo 分支不丢失。
- 测试替身中的事务不能当作宿主事务实现已通过的证据。

### 3. modified-star（第三个功能 PR，12/16）
- 状态封装在类实例字段；依据已确认语义处理事件。
- 独立状态机：编辑→保存→再编辑→undo，另测新建、加载、无关 id、两个实例隔离。
- 集成测试与 box 标签并存、顺序稳定、无标签基线输出逐字节不变。

### 4. 集成与讨论课（12/17）
- 同一会话 A/B 双装配输出逐字节比较，包含 set/undo/redo/tree/save/read。
- 核验每次接入提交不修改内核与既有插件；组长提供框架先行提交，不能把基础设施补丁夹入业务接入证明。
- 汇总 ADR、接口调用图、可运行命令、测试日志、真实 AI 检查与修正案例。
- 12/18 上午提交讨论课材料；最终 p2 tag 由组长在最终验收后处理。

## 每次 PR 门禁

1. 同步上游，工作区无未解释的其他修改；只纳入本阶段文件。
2. `npm run build`、`npm run check:isolation`、`npm test` 以及模块独立测试通过。
3. 人工核对 import 与提交差异；现有正则隔离检查不能替代历史差异验收。
4. 记录测试范围与未接通项；不声称未执行的集成通过。
5. 展示 diff 摘要、验证结果和 PR 文案，请用户确认后才发布。
6. 首个功能 PR 合入后基于更新后的 main 开下一条短分支；如需堆叠，明确依赖并避免重复差异。

## 本机运行命令

在仓库根目录执行：

```powershell
npm run build
npm run check:isolation
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/test-local.ps1
```

本机 Node 22 下原 `npm test` 的目录入口不能正确解析，故提供本地文件枚举脚本。CI 的 Node 18 入口保持原样；后续可另向组长建议统一跨版本入口。环境基线已验证 124 项现有测试通过。
