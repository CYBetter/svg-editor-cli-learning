import test from 'node:test';
import assert from 'node:assert/strict';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { bootstrapFromConfig, bootstrapWithPlugins } from '../packages/host/bootstrap';
import { EditorSession } from '../src/application/EditorSession';
import { CommandDispatcher } from '../src/cli/CommandDispatcher';
import shapesPlugin from '../packages/plugins/plugin-shapes-stub';
import statsPlugin from '../packages/plugins/plugin-command-stats';
import dirPlugin from '../packages/plugins/plugin-command-dir';
import boxAttrPlugin from '../packages/plugins/plugin-attr-tree-stub/box-attributes';
import boxLabelPlugin from '../packages/plugins/plugin-attr-tree-stub/box-type-label';
import modifiedStarPlugin from '../packages/plugins/plugin-attr-tree-stub/modified-star';

function executeTranscript(lines: string[], registry: ReturnType<typeof bootstrapWithPlugins>): string {
  const session = new EditorSession(undefined, undefined, registry);
  const dispatcher = new CommandDispatcher(registry);
  const outputs: string[] = [];
  for (const line of lines) {
    try {
      const cmd = dispatcher.parse(line);
      if (cmd) outputs.push(cmd.execute(session));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      outputs.push(`error: ${msg}`);
    }
  }
  return outputs.join('\n');
}

test('All 6 Phase 2 plugins work together identically under Mode A and Mode B', () => {
  const repoRoot = path.resolve(__dirname, '..', '..');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'svg-full-e2e-'));
  try {
    const configPath = path.join(tmpDir, 'plugins.full.config.json');
    fs.writeFileSync(
      configPath,
      JSON.stringify(
        {
          plugins: [
            { module: path.join(repoRoot, 'packages/plugins/plugin-shapes-stub') },
            { module: path.join(repoRoot, 'packages/plugins/plugin-command-stats') },
            { module: path.join(repoRoot, 'packages/plugins/plugin-command-dir') },
            { module: path.join(repoRoot, 'packages/plugins/plugin-attr-tree-stub/box-attributes') },
            { module: path.join(repoRoot, 'packages/plugins/plugin-attr-tree-stub/box-type-label') },
            { module: path.join(repoRoot, 'packages/plugins/plugin-attr-tree-stub/modified-star') },
          ],
        },
        null,
        2
      ),
      'utf-8'
    );

    const regA = bootstrapWithPlugins([
      shapesPlugin,
      statsPlugin,
      dirPlugin,
      boxAttrPlugin,
      boxLabelPlugin,
      modifiedStarPlugin,
    ]);
    const errorsB: string[] = [];
    const regB = bootstrapFromConfig(configPath, (msg) => errorsB.push(msg));
    assert.deepEqual(errorsB, [], `Mode B config errors: ${errorsB.join('; ')}`);

    const transcript = [
      'init 800 600',
      'create g flowchart',
      'create box n1 120 100 160 60 "开始" in flowchart',
      'set n1 fill #f5a623',
      'set n1 label "处理数据 v2"',
      'tree',
      'stats',
      'ungroup n1',
      'undo',
      'tree',
      'redo',
      'tree',
      'dir',
    ];

    const outA = executeTranscript(transcript, regA);
    const outB = executeTranscript(transcript, regB);

    // 方式 A 与方式 B 输出逐字节一致
    assert.equal(outA, outB);

    // 核验关键业务效果同时生效
    assert.match(outA, /g#n1 \(box\) \*/);
    assert.match(outA, /rect#n1-rect.*fill=#f5a623/);
    assert.match(outA, /"处理数据 v2"/);
    assert.match(outA, /rect: 1\s+text: 1\s+\(total 2, containers 2\)/);
    assert.match(outA, /error: cannot ungroup composite shape: n1/);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
