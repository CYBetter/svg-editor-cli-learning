const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const ts = require('typescript');

const repoRoot = path.resolve(__dirname, '..');
const baseRef = process.argv[2] || 'final';
const targetRef = process.argv[3] || 'HEAD';

function git(args) {
  return execFileSync('git', args, { cwd: repoRoot, encoding: 'utf-8' });
}

function listFiles(ref) {
  return git(['ls-tree', '-r', '--name-only', ref])
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function readFileAtRef(ref, filePath) {
  return git(['show', `${ref}:${filePath}`]);
}

function classifyCliFile(filePath) {
  if (!filePath.endsWith('.ts')) return null;
  if (filePath.startsWith('vscode-extension/')) return 'vscode';
  if (filePath.startsWith('tests/') || filePath.startsWith('dist/') || filePath.startsWith('node_modules/')) {
    return null;
  }
  if (filePath === 'src/Main.ts' || filePath.startsWith('packages/host/')) {
    return 'host';
  }
  if (filePath.startsWith('packages/plugins/')) {
    return 'plugins';
  }
  if (filePath.startsWith('packages/core/') || filePath.startsWith('src/')) {
    return 'core';
  }
  return null;
}

function computeFileMetrics(filePath, content) {
  const lines = content.split(/\r?\n/);
  const totalLines = lines.length;
  const nonEmptyLines = lines.filter((l) => l.trim().length > 0).length;

  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.ES2022, true);
  let decisionPoints = 0;
  let functionCount = 0;

  function visit(node) {
    switch (node.kind) {
      case ts.SyntaxKind.FunctionDeclaration:
      case ts.SyntaxKind.MethodDeclaration:
      case ts.SyntaxKind.Constructor:
      case ts.SyntaxKind.GetAccessor:
      case ts.SyntaxKind.SetAccessor:
      case ts.SyntaxKind.ArrowFunction:
      case ts.SyntaxKind.FunctionExpression:
        functionCount++;
        break;
      case ts.SyntaxKind.IfStatement:
      case ts.SyntaxKind.ForStatement:
      case ts.SyntaxKind.ForInStatement:
      case ts.SyntaxKind.ForOfStatement:
      case ts.SyntaxKind.WhileStatement:
      case ts.SyntaxKind.DoStatement:
      case ts.SyntaxKind.CaseClause:
      case ts.SyntaxKind.CatchClause:
      case ts.SyntaxKind.ConditionalExpression:
        decisionPoints++;
        break;
      case ts.SyntaxKind.BinaryExpression: {
        const op = node.operatorToken.kind;
        if (
          op === ts.SyntaxKind.AmpersandAmpersandToken ||
          op === ts.SyntaxKind.BarBarToken ||
          op === ts.SyntaxKind.QuestionQuestionToken
        ) {
          decisionPoints++;
        }
        break;
      }
      default:
        break;
    }
    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  // Cyclomatic complexity = base (max(1, functionCount)) + decisionPoints
  const cyclomatic = Math.max(1, functionCount) + decisionPoints;

  return { file: filePath, totalLines, nonEmptyLines, functionCount, decisionPoints, cyclomatic };
}

function analyzeRef(ref) {
  const files = listFiles(ref);
  const buckets = { core: [], host: [], plugins: [], vscode: [] };

  for (const file of files) {
    const category = classifyCliFile(file);
    if (!category) continue;
    const content = readFileAtRef(ref, file);
    buckets[category].push(computeFileMetrics(file, content));
  }

  const summarize = (list) => ({
    files: list.length,
    totalLines: list.reduce((a, b) => a + b.totalLines, 0),
    nonEmptyLines: list.reduce((a, b) => a + b.nonEmptyLines, 0),
    cyclomatic: list.reduce((a, b) => a + b.cyclomatic, 0),
  });

  const cliAll = [...buckets.core, ...buckets.host, ...buckets.plugins];
  return {
    ref,
    commit: git(['rev-parse', '--short', ref]).trim(),
    summary: {
      core: summarize(buckets.core),
      host: summarize(buckets.host),
      plugins: summarize(buckets.plugins),
      cliTotal: summarize(cliAll),
      vscode: summarize(buckets.vscode),
    },
    details: buckets,
  };
}

function fmtDelta(a, b) {
  const d = b - a;
  return d >= 0 ? `+${d}` : `${d}`;
}

const baseData = analyzeRef(baseRef);
const targetData = analyzeRef(targetRef);

const outDir = path.join(repoRoot, 'docs', 'metrics');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(
  path.join(outDir, 'metrics.json'),
  JSON.stringify({ generatedFrom: { baseRef, targetRef }, base: baseData, target: targetData }, null, 2),
  'utf-8'
);

const lines = [
  '# CLI 重构代码度量报告（自动生成）',
  '',
  `- 基准版本：\`${baseRef}\` (\`${baseData.commit}\`)`,
  `- 目标版本：\`${targetRef}\` (\`${targetData.commit}\`)`,
  '- 统计脚本：`scripts/generate-metrics.js`（基于 TypeScript AST 自动解析，从 Git 历史读取源码，排除 `tests/`、`dist/`、`node_modules/`；`vscode-extension/` 单独列出，不混入 CLI 重构增量）',
  '',
  '## 1. CLI 分类汇总与增量对比（内核 / 装配处 / 插件）',
  '',
  '| 分类 | 基线文件数 (`final`) | 当前文件数 | 基线行数 | 当前行数 | 行数增量 | 基线圈复杂度 | 当前圈复杂度 | 圈复杂度增量 |',
  '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
];

const rows = [
  ['内核 (`packages/core/` + `src/` 除 `Main.ts`)', 'core'],
  ['装配处 (`packages/host/` + `src/Main.ts`)', 'host'],
  ['插件 (`packages/plugins/`)', 'plugins'],
  ['**CLI 合计**', 'cliTotal'],
];

for (const [label, key] of rows) {
  const b = baseData.summary[key];
  const t = targetData.summary[key];
  lines.push(
    `| ${label} | ${b.files} | ${t.files} | ${b.totalLines} | ${t.totalLines} | ${fmtDelta(b.totalLines, t.totalLines)} | ${b.cyclomatic} | ${t.cyclomatic} | ${fmtDelta(b.cyclomatic, t.cyclomatic)} |`
  );
}

lines.push(
  '',
  '## 2. VSCode 扩展独立统计（不计入 CLI 增量）',
  '',
  `| 目录 | 文件数 | 总行数 | 非空行数 | 圈复杂度 |`,
  '|---|---:|---:|---:|---:|',
  `| \`vscode-extension/\` | ${targetData.summary.vscode.files} | ${targetData.summary.vscode.totalLines} | ${targetData.summary.vscode.nonEmptyLines} | ${targetData.summary.vscode.cyclomatic} |`,
  '',
  '## 3. 当前 CLI 文件清单明细',
  ''
);

for (const [title, key] of [
  ['### 3.1 内核层', 'core'],
  ['### 3.2 装配处', 'host'],
  ['### 3.3 插件层', 'plugins'],
]) {
  lines.push(title, '', '| 文件路径 | 总行数 | 非空行数 | 圈复杂度 |', '|---|---:|---:|---:|');
  for (const item of targetData.details[key]) {
    lines.push(`| \`${item.file}\` | ${item.totalLines} | ${item.nonEmptyLines} | ${item.cyclomatic} |`);
  }
  lines.push('');
}

fs.writeFileSync(path.join(outDir, 'metrics-report.md'), lines.join('\n'), 'utf-8');
console.log(
  `Metrics generated: ${baseRef}(${baseData.commit}) -> ${targetRef}(${targetData.commit}) | CLI lines: ${baseData.summary.cliTotal.totalLines} -> ${targetData.summary.cliTotal.totalLines}, CC: ${baseData.summary.cliTotal.cyclomatic} -> ${targetData.summary.cliTotal.cyclomatic}`
);
