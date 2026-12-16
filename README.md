# SVG Lens

SVG Lens 在 VS Code 资源管理器中用 `[]` 标记本地 `.svg` 文件。用文本编辑器打开文件后，可以在原生“大纲”视图中浏览元素层级，点击节点跳转到对应的开始标签。

## 从源码运行

准备桌面版 VS Code 1.96 或更高版本、Node.js 22 或更高版本和 npm。在终端中执行以下命令。

```sh
git clone https://github.com/cyuanb/svg-lens.git
cd svg-lens
npm ci
```

用 VS Code 打开包含 `package.json` 的 `svg-lens` 目录，按 **F5** 启动“运行 SVG Lens（示例工作区）”。VS Code 会先编译扩展，再打开一个独立的扩展开发宿主窗口。这个窗口使用 `examples/` 作为工作区，并禁用其他已安装的扩展。

如果只想体验扩展，也可以在项目根目录用 PowerShell 直接启动开发宿主。以下命令要求 `code` 已加入 PATH。

```powershell
npm run compile
code --new-window --disable-extensions --extensionDevelopmentPath="$PWD" "$PWD/examples"
```

## 体验文件标记与大纲

1. 在新窗口的资源管理器中查看 [flow.svg](examples/flow.svg)。文件右侧应显示 `[]`。同级的 `notes.txt` 和目录 `folder.svg` 不会出现标记。标记不会修改文件名或文件内容。
2. 打开 `flow.svg`。如果看到图形预览，右键单击编辑器标签，选择“重新打开编辑器方式”中的“文本编辑器”。
3. 在资源管理器中展开“大纲”，按位置排序。依次展开 `svg` 和 `g#flow`，点击 `rect#start` 和 `rect#end`，分别定位到第 3 行和第 8 行。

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

有 ID 的元素显示为 `标签名#id`。例如 `g#caption` 表示 ID 为 `caption` 的分组。组内的文本元素没有 ID，因此只显示 `text`。

### 试试未保存的编辑

- 将第 3 行的 `id="start"` 改为 `id="finish"`，大纲中的节点会随之变为 `rect#finish`。在矩形前插入一个空行，两个矩形的定位会移到第 4 行和第 9 行。
- 删除一个 `</g>`，大纲可能暂时为空。补回标签即可恢复，无需保存或重新打开文件。演示后可以撤销这些改动。

## 开发与测试

在项目根目录执行 `npm test`，依次编译扩展、运行单元测试和 VS Code 宿主集成测试。任一步失败都会停止后续步骤。集成测试需要桌面环境，默认会下载并缓存 VS Code。若要使用已有安装，将环境变量 `VSCODE_EXECUTABLE_PATH` 设为 VS Code 可执行文件的绝对路径。

在 Windows PowerShell 中，如果 `code` 命令已加入 PATH，可以这样使用本机的 VS Code。

```powershell
$bin = Split-Path -Parent (Get-Command code).Source
$env:VSCODE_EXECUTABLE_PATH = Join-Path (Split-Path -Parent $bin) 'Code.exe'
npm test
```

| 命令 | 用途 |
|---|---|
| `npm run compile` | 编译扩展，生成入口 `out/extension.js` |
| `npm run watch` | 监听源码变化，自动重新编译 |
| `npm run typecheck` | 检查扩展和测试的 TypeScript 类型，不生成文件 |
| `npm run test:unit` | 在 Node.js 中验证解析、源码范围、异常输入和修复后的结果 |
| `npm run test:integration` | 用独立宿主验证激活、标记、大纲、未保存编辑、异常恢复和 XML 文件隔离 |

## 常见问题

- **没有看到文件标记**　确认当前窗口已加载 SVG Lens，且设置 `explorer.decorations.badges` 已开启。
- **大纲为空**　确认打开的是本地 `.svg` 文本文件，根元素为 `svg`，标签和引号已经闭合。即使内容相同，普通 `.xml` 文件也不会启用 SVG Lens 的大纲。
- **支持哪些 XML 语法？**　解析器支持嵌套元素、自闭合标签、XML 声明、注释和单双引号属性。当前不支持 DOCTYPE 与 CDATA，也不执行完整的 SVG 规范校验。
