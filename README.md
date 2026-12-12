# SVG Lens

SVG Lens 是一款正在开发中的 VS Code 扩展，帮助你在项目中找到 SVG 文件，并快速定位文件中的图形元素。

## 计划功能

- **文件标记**　在资源管理器中为 `.svg` 文件显示 `[]` 标记，保持文件名和内容不变。
- **大纲导航**　在 VS Code 原生大纲中按层级展示 SVG 元素。点击 `rect#start` 等节点即可跳转到对应的源码位置。

## 从源码构建

安装 Node.js 和 npm 后，在项目根目录运行以下命令。

```sh
npm ci
npm run compile
```

编译后的扩展入口为 `out/extension.js`。

开发时可运行 `npm run watch`，在源码变更后自动重新编译。若只需检查类型，可运行 `npm run typecheck`，该命令不会生成文件。

## 在 VS Code 中调试

1. 用 VS Code 打开包含 `package.json` 的项目根目录，首次运行前执行 `npm ci`。
2. 按 F5 启动“运行 SVG Lens（示例工作区）”。VS Code 会先编译扩展，再用新窗口打开 `examples/`，并在该窗口中禁用其他已安装的扩展。
3. 在新窗口中打开 `flow.svg`。若显示图形预览，可通过“重新打开编辑器方式”选择文本编辑器查看源码。

示例中的两个矩形分别是第 3 行的 `rect#start` 和第 8 行的 `rect#end`。目录 `folder.svg` 和普通文件 `notes.txt` 用于对照文件类型。
