# box 类型标签插件

对带 `data-kind="box"` 的 g 容器返回 `(box)`；对其他节点返回 undefined。由宿主在行尾连接标签，插件本身不渲染树、不改变文档。

## 构建与验证

仓库根目录执行：

```powershell
npm run build
node --test dist/tests/attr-tree/BoxTypeLabel.test.js
node --test dist/tests/attr-tree/BoxTypeLabelLoading.test.js
```

第一个文件是独立插件测试，只依赖 core 接口与测试替身；第二个文件验证真实宿主加载和 manifest，包含代码、配置和禁用路径。全量测试可运行 `scripts/test-local.ps1`。

## 装配方式

代码装配：导入本目录默认导出的 PluginModule，交给宿主统一注册流程。不要在业务插件里导入 host。

配置装配：在仓库根配置的 plugins 数组加入下项（本次开发没有修改共享根配置）：

```json
{ "module": "./packages/plugins/plugin-attr-tree-stub/box-type-label" }
```

先构建，再加载。main 指向 dist 内的编译文件；将 enabled 设置为 false 可完全跳过本插件。选项暂不使用。

目前旧 CLI 还没有连接注册表中的装饰器，直接运行 tree 不会因此自动出现标签。加载验证不等于 CLI 完成验收。

设计决策：`doc/adr/attr-tree-001-box-type-label.md`。宿主需保证公开 box 标记、逐行调用、空格拼接和稳定注册顺序；后续 modified-star 与本插件分包独立注册。
