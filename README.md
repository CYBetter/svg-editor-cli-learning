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
