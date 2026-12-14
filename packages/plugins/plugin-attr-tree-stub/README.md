# 属性契约与树标签插件目录（预留）

由属性扩展点与树标签负责同学在此实现：
- `AttributeHandler`：`box` 的 `fill` 与 `label` 领域语义及事务回滚契约
- `TreeDecorator`：`modified-star` 与 `(box)` 标签

已实现的独立子包：
- `box-type-label/`：`(box)` 标签、默认注册入口和 contributes 清单。

属性处理器及 modified-star 将分阶段追加，不与 box 标签互相依赖。
计划见 `doc/ATTR_TREE_PLAN.md`；验证记录见 `doc/ATTR_TREE_LOG.md`。
