import { strict as assert } from 'node:assert';
import {
  CancellationTokenSource,
  commands,
  type DocumentSymbol,
  type TextDocument,
  Uri,
  workspace
} from 'vscode';
import { SvgSymbolProvider } from '../../src/outline/SvgSymbolProvider';

export async function getOutline(document: TextDocument): Promise<DocumentSymbol[]> {
  const symbols = await commands.executeCommand<DocumentSymbol[]>(
    'vscode.executeDocumentSymbolProvider',
    document.uri
  );
  return symbols ?? [];
}

export async function checkNativeOutline(): Promise<void> {
  const folder = workspace.workspaceFolders?.[0]?.uri;
  assert.ok(folder);
  const document = await workspace.openTextDocument(Uri.joinPath(folder, 'flow.svg'));
  const symbols = await getOutline(document);
  assert.equal(symbols.length, 1);
  const svg = symbols[0];
  assert.equal(svg?.name, 'svg');
  assert.equal(svg.children.length, 1);
  const flow = svg.children[0];
  assert.equal(flow?.name, 'g#flow');
  assert.deepEqual(
    flow.children.map((child) => child.name),
    ['rect#start', 'g#caption', 'path', 'rect#end', 'text']
  );
  assert.deepEqual(
    flow.children[1]?.children.map((child) => child.name),
    ['text']
  );

  const checkRanges = (symbol: DocumentSymbol): void => {
    assert.ok(symbol.range.contains(symbol.selectionRange), symbol.name);
    assert.equal(document.getText(symbol.selectionRange), symbol.name.split('#')[0]);
    for (const child of symbol.children) {
      assert.ok(symbol.range.contains(child.range), child.name);
      checkRanges(child);
    }
  };
  checkRanges(svg);
  assert.equal(flow.children[0]?.selectionRange.start.line, 2);
  assert.equal(flow.children[3]?.selectionRange.start.line, 7);
  console.log(
    'PASS: native SVG Outline preserves all 8 elements and selects rects on lines 3 and 8'
  );

  const provider = new SvgSymbolProvider();
  const incomplete = await workspace.openTextDocument({ language: 'xml', content: '<svg><g>' });
  const source = new CancellationTokenSource();
  try {
    assert.deepEqual(provider.provideDocumentSymbols(incomplete, source.token), []);
    source.cancel();
    assert.deepEqual(provider.provideDocumentSymbols(document, source.token), []);
  } finally {
    source.dispose();
  }
  console.log('PASS: incomplete SVG and cancelled requests return no symbols');
}
