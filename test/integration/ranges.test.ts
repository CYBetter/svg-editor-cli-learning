import { strict as assert } from 'node:assert';
import { Range, Uri, workspace } from 'vscode';
import { SvgParser } from '../../src/outline/SvgParser';

export async function checkSourceRanges(): Promise<void> {
  const root = workspace.workspaceFolders?.[0]?.uri;
  assert.ok(root);
  const document = await workspace.openTextDocument(Uri.joinPath(root, 'flow.svg'));
  const flow = SvgParser.parse(document.getText()).children[0];
  assert.ok(flow);

  const checkRect = (id: string, line: number): void => {
    const rect = flow.children.find((node) => node.id === id);
    assert.ok(rect);
    const element = new Range(document.positionAt(rect.start), document.positionAt(rect.end));
    const name = new Range(document.positionAt(rect.nameStart), document.positionAt(rect.nameEnd));
    assert.ok(element.contains(name));
    assert.equal(name.start.line + 1, line);
    assert.equal(document.getText(name), 'rect');
    assert.equal(document.getText(element), document.lineAt(line - 1).text.trim());
  };
  checkRect('start', 3);
  checkRect('end', 8);
  console.log('PASS: rect#start and rect#end resolve to lines 3 and 8 in flow.svg');

  const annotated = await workspace.openTextDocument({
    language: 'xml',
    content: [
      '<?xml version="1.0"?>',
      '<svg>',
      '  <!-- <rect id="hidden"/> -->',
      "  <rect id='visible'/>",
      '</svg>'
    ].join('\r\n')
  });
  const { children } = SvgParser.parse(annotated.getText());
  assert.equal(children.length, 1);
  const visible = children[0];
  assert.equal(visible?.id, 'visible');
  const start = annotated.positionAt(visible.nameStart);
  assert.deepEqual([start.line, start.character], [3, 3]);
  assert.equal(annotated.getText(new Range(start, annotated.positionAt(visible.nameEnd))), 'rect');
  console.log('PASS: skipped commented rect and located the visible rect on line 4');
}
