# modified-star

文档级“自上次保存/加载以来发生过编辑”标记。脏时每行追加 `*`，新建立即标记，undo 回到保存点仍保留。成功保存/加载/init 清除。不是逐节点内容差异；当前宿主的编辑事件 nodeIds 为空，因此不靠 id 列表推断修改位置。

类实例通过 TreeDecorator 注册，状态为实例私有字段；装饰不修改节点或文档。与其他标签互不感知，拼接顺序由注册顺序决定。

## 装配

代码方式将本目录默认导出交给宿主组合根；配置方式先构建，然后在 plugins 数组加入：

```json
{ "module": "./packages/plugins/plugin-attr-tree-stub/modified-star" }
```

enabled:false 完全跳过；无额外 options。默认装配和根配置未修改。

## 测试

仓库根构建后执行：

```powershell
npm run build
node --test dist/tests/modified-star/ModifiedStar.test.js
node --test dist/tests/modified-star/ModifiedStarIntegration.test.js
node --test dist/tests/modified-star/ModifiedStarCli.test.js
```

前者仅依赖 core 和替身；后两者验证真实宿主/CLI、IO 成功失败、撤销和双装配。CLI 保存发生在临时目录，并验证星号不会进入 SVG 文件。

切换分支前后的 dist 可能残留其他功能的测试，需要先清理本仓库构建产物再进行准确的全量统计。本插件分支独立于另外两个功能 PR。

详见 `doc/adr/attr-tree-003-modified-star.md`。
