# SVG Lens

SVG Lens 是一款用于浏览和编辑 SVG 源码的 VS Code 扩展。它在资源管理器中用 `[]` 标出本地 SVG 文件，并在原生“大纲”视图中展示元素层级。点击大纲里的 `rect#start`，就能直接跳到对应的开始标签。

- **文件标记**　打开文件夹即可看到标记。扩展不会修改文件名或文件内容，也不会给名为 `folder.svg` 的目录添加标记。
- **大纲导航**　有 ID 的元素显示为 `标签名#id`，其余元素只显示标签名。即使多个元素同名，也能分别定位。
- **编辑同步**　修改 ID 或插入新行时，大纲会根据尚未保存的文本更新名称和跳转位置。标签暂时不完整时，大纲可能清空，补全后自动恢复。

## 从源码编译、安装与启动

| 工具 | 版本要求 |
|---|---|
| Node.js | 22 或更高版本 |
| VS Code 桌面版 | 1.96.0 及以上的 1.x 版本 |

完成 `git clone` 后，在同一个终端中依次执行以下步骤。使用 Node.js 随附的 npm 和 npx 即可。

1. **安装依赖。** 进入包含 `package.json` 的项目根目录。

   ```sh
   cd svg-lens
   npm ci
   ```

2. **编译源码。** 编译成功后，扩展入口位于 `out/extension.js`。

   ```sh
   npm run compile
   ```

3. **生成安装包。** 首次运行需要联网获取打包工具。完成后，项目根目录会生成 `svg-lens-0.1.0.vsix`。

   ```sh
   npx --yes @vscode/vsce@4.1.1 package --no-dependencies --skip-license
   ```

4. **安装扩展。** 在 VS Code 中打开“扩展”视图，点击右上角的“…”菜单，选择“从 VSIX 安装…”，选中刚生成的 `svg-lens-0.1.0.vsix`。如有提示，重新加载窗口。

5. **打开示例。** 选择“文件 → 打开文件夹”，打开项目中的 [examples](examples) 目录。SVG Lens 会自动激活，无需再运行终端命令。资源管理器中只有 `flow.svg` 右侧显示 `[]`，`notes.txt` 和目录 `folder.svg` 均不显示。

## 在大纲中定位元素

用**文本编辑器**打开 [flow.svg](examples/flow.svg)。如果看到的是图片预览，右键单击编辑器标签，选择“重新打开编辑器方式 → 文本编辑器”。

在资源管理器下方展开“大纲”，按位置排序，再展开 `svg`、`g#flow` 和 `g#caption`。示例中有两个矩形，点击 `rect#start` 会跳到第 3 行，点击 `rect#end` 会跳到第 8 行。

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

可以在不保存文件的情况下试试以下操作。

| 操作 | 大纲中的变化 |
|---|---|
| 将第 3 行的 `id="start"` 改为 `id="finish"` | `rect#start` 更新为 `rect#finish` |
| 在第一个矩形前插入空行 | 两个矩形的跳转位置移到第 4 行和第 9 行 |
| 删除一个 `</g>`，再撤销删除 | 大纲暂时清空，修复后恢复完整层级 |

## 常见问题

**为什么显示“活动编辑器无法提供大纲信息”？**

大纲跟随当前编辑器。确认当前标签页显示的是本地 `.svg` 文件的源代码。欢迎页和图片预览无法提供 SVG Lens 的文档符号。若已打开源码，请检查根元素是否为 `svg`，标签和属性引号是否闭合。

**为什么资源管理器没有显示 `[]`？**

确认当前窗口已启用 SVG Lens，并在设置中搜索 `explorer.decorations.badges`，检查文件装饰徽标是否已开启。

**支持哪些文件？**

当前版本处理本地以小写 `.svg` 结尾的文件。普通 `.xml` 文件不启用 SVG Lens 大纲。解析器支持嵌套元素、自闭合标签、XML 声明、注释和单双引号属性，暂不支持 DOCTYPE 和 CDATA，也不执行完整的 SVG 规范校验。

## 开发与测试

在项目根目录运行以下命令。

| 命令 | 用途 |
|---|---|
| `npm run watch` | 监听源码变更并重新编译 |
| `npm run typecheck` | 检查扩展和测试代码的 TypeScript 类型 |
| `npm run test:unit` | 在 Node.js 中验证解析、源码范围和异常输入处理 |
| `npm run test:integration` | 在独立的 VS Code 窗口中验证激活、文件标记、大纲导航、未保存编辑和错误恢复 |

集成测试需要桌面环境。测试工具默认下载并缓存 VS Code。如需使用本机已有的安装，请将 `VSCODE_EXECUTABLE_PATH` 设为 VS Code 可执行文件的绝对路径。在 Windows 上，该路径应指向 `Code.exe`。
