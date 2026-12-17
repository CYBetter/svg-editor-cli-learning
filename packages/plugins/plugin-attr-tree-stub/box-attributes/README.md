# box 属性处理器

独立包 `@svgframe/plugin-box-attributes`，注册 `box-fill` 和 `box-label` 两个 AttributeHandler 实例，优先级均为 0。不依赖 box 图形插件实现或树标签插件。

| 命令 | 领域语义 |
|---|---|
| `set n1 fill #f5a623` | 设置直接子矩形 n1-rect 的 fill |
| `set n1 label "处理数据 v2"` | 设置直接子文本 n1-label 的文本内容 |

目标必须是带 `data-kind="box"` 的 g 容器。两个必要直接子节点的 id、类型均须匹配且不重复；允许额外子节点和嵌套 box。结构检查在写入前完成，避免误改全局同名但位于容器外的对象。空标题允许；颜色值沿用宿主的原有规则。

## 注册与宿主调用

代码装配：将本目录默认导出的 PluginModule 交给组合根的注册流程。
配置装配：先构建，再在 plugins 数组中配置以下条目；根配置未由本包修改。

```json
{ "module": "./packages/plugins/plugin-attr-tree-stub/box-attributes" }
```

`enabled: false` 禁用整个属性包；不提供额外 options。

handles 是纯查询；缺文档或不匹配时返回 false。apply 缺上下文、目标不匹配、属性不匹配、结构异常时明确抛错。实际修改只调用 AttributeMutationContext 的受控写方法。所有异常交给宿主回滚，不自行吞错或执行默认属性处理。

宿主按优先级最高者执行，最高优先级并列报错；无处理器命中时走旧白名单。一次 set 的克隆、提交、撤销和失败回滚全部由 EditorSession 管理，插件不维护第二套历史。禁用本包时，label 报 unknown attribute，fill 沿用普通 g 的行为。

## 验证

仓库根运行：

```powershell
npm run build
node --test dist/tests/attr-tree/BoxAttributes.test.js
node --test dist/tests/attr-tree/BoxAttributesIntegration.test.js
node --test dist/tests/attr-tree/BoxAttributesCli.test.js
```

独立测试使用 core 接口替身；宿主测试使用真实 set/事务/历史，CLI 测试启动真实进程并逐字节对比 A/B。图形提供者仍为独立测试替身，正式 box 图形包、读回降级和子部件删除保护不属于本包的实现范围。

设计契约见 `doc/adr/attr-tree-002-attribute-contract.md`。
