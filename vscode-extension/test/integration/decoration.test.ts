import { strict as assert } from 'node:assert';
import { CancellationTokenSource, Uri, workspace } from 'vscode';
import { SvgDecorationProvider } from '../../src/explorer/SvgDecorationProvider';

export async function checkFileDecorations(): Promise<void> {
  const root = workspace.workspaceFolders?.[0]?.uri;
  assert.ok(root);
  const svg = Uri.joinPath(root, 'flow.svg');
  const before = await workspace.fs.readFile(svg);
  const provider = new SvgDecorationProvider();
  const source = new CancellationTokenSource();
  try {
    const decorate = (uri: Uri) => provider.provideFileDecoration(uri, source.token);
    const result = await decorate(svg);
    assert.equal(result?.badge, '[]');
    assert.equal(result.propagate, false);
    assert.equal(await decorate(Uri.joinPath(root, 'notes.txt')), undefined);
    assert.equal(await decorate(Uri.joinPath(root, 'folder.svg')), undefined);
    assert.equal(await decorate(Uri.joinPath(root, 'missing.svg')), undefined);
    assert.equal(await decorate(svg.with({ scheme: 'untitled' })), undefined);
    source.cancel();
    assert.equal(await decorate(svg), undefined);
    assert.deepEqual(await workspace.fs.readFile(svg), before);
  } finally {
    source.dispose();
  }
  console.log('PASS: only SVG files receive a non-propagating [] badge; source unchanged');
}
