# SVG Lens

SVG Lens 是一款 VS Code 扩展，帮助你在项目中找到本地 SVG 文件，并通过原生大纲定位图形元素。

## 功能

- **文件标记**　资源管理器会在本地 `.svg` 文件旁显示 `[]`，无需先打开文件。文件名和内容保持不变，目录不会继承标记。
- **大纲导航**　用文本编辑器打开 SVG 文件，在资源管理器的“大纲”视图展开元素树。点击节点即可跳转到对应的开始标签。带有 `id` 的元素显示为 `标签名#id`，其余元素只显示标签名。

## 查看示例

打开 [flow.svg](examples/flow.svg)，按源码顺序展开大纲。点击 `rect#start` 和 `rect#end` 可分别定位到第 3 行和第 8 行。

```text
svg
└── g#flow
    ├── rect#start
    ├── g#caption
    │   └── text
    ├── path
    ├── rect#end
    └── text
```

把第 3 行的 `id="start"` 改为 `id="finish"`，无需保存，大纲中的节点就会变为 `rect#finish`。在这个矩形前插入一个空行，再点击两个矩形节点，跳转位置会跟着移到第 4 行和第 9 行。

编辑时若标签尚未闭合，大纲可能暂时为空。补全标签后即可恢复，无需保存或重新打开文件。SVG Lens 只为本地 `.svg` 文件提供大纲，即使 `.xml` 文件包含相同的 SVG 内容，也不会接管它的大纲。扩展不提供完整的 SVG 规范校验。

## 从源码构建

安装 Node.js 22 或更高版本和 npm 后，在项目根目录运行以下命令。

```sh
npm ci
npm run compile
```

编译后的扩展入口为 `out/extension.js`。

开发时可运行 `npm run watch`，在源码变更后自动重新编译。若只需检查类型，可运行 `npm run typecheck`，该命令不会生成文件。

## 在 VS Code 中调试

1. 用 VS Code 打开包含 `package.json` 的项目根目录，首次运行前执行 `npm ci`。
2. 按 F5 启动“运行 SVG Lens（示例工作区）”。VS Code 会先编译扩展，再用新窗口打开 `examples/`，并在该窗口中禁用其他已安装的扩展。
3. 在资源管理器中查看 `flow.svg` 右侧的 `[]` 标记。若没有显示，请检查设置中的 `explorer.decorations.badges` 是否开启。
4. 打开 `flow.svg`。若显示图形预览，可通过“重新打开编辑器方式”选择文本编辑器查看源码。

目录 `folder.svg` 和普通文件 `notes.txt` 用于对照文件类型，两者都不应出现 `[]` 标记。

## 运行测试

执行 `npm run test:unit`，在 Node.js 中验证 SVG 元素的层级、顺序、原始 ID 和源码范围。测试还会模拟逐字输入、属性引号缺失和标签错配，检查错误位置及修复后的解析结果，无需启动 VS Code。

执行 `npm run test:integration`，在独立的 VS Code 扩展宿主中检查自动激活、文件标记和源码定位。测试会在临时文件中修改 ID、插入空行、删除并补回闭合标签，核对未保存时的节点名称、跳转范围和大纲恢复情况。另用内容相同的 `.svg` 和 `.xml` 文件检查扩展的作用范围。原始示例保持不变。

默认由测试工具下载并缓存 VS Code。若想使用本机已有的 VS Code，可先将环境变量 `VSCODE_EXECUTABLE_PATH` 设为可执行文件的绝对路径。在 Windows 上请指向 `Code.exe`。
