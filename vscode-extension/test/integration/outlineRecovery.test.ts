import { strict as assert } from 'node:assert';
import { type DocumentSymbol, Range, workspace } from 'vscode';
import { getOutline } from './outline.test';
import { withTemporaryEditor } from './temporaryEditor';

// Both extensions receive the same valid SVG so a parser rejection cannot mask
// a document selector that accidentally matches all XML files.
const fixture = Buffer.from(
  [
    '<svg xmlns="http://www.w3.org/2000/svg">',
    '  <g id="lens-group">',
    '    <rect id="probe"/>',
    '  </g>',
    '</svg>'
  ].join('\n')
);

export async function checkOutlineRecovery(): Promise<void> {
  await withTemporaryEditor('svg', fixture, async (editor) => {
    const { document } = editor;
    const checkTree = async (id: string) => {
      const roots = await getOutline(document);
      assert.deepEqual(
        roots.map((node) => node.name),
        ['svg']
      );
      const group = roots[0]?.children[0];
      assert.equal(group?.name, 'g#lens-group');
      assert.deepEqual(
        group.children.map((node) => node.name),
        [`rect#${id}`]
      );
      const rect = group.children[0];
      assert.ok(rect);
      assert.equal(rect.selectionRange.start.line, 2);
      assert.equal(document.getText(rect.selectionRange), 'rect');
      assert.equal(document.getText(rect.range), `<rect id="${id}"/>`);
    };

    await checkTree('probe');
    const closingLine = document.lineAt(3);
    assert.equal(closingLine.text.trim(), '</g>');
    assert.ok(await editor.edit((edit) => edit.delete(closingLine.range)));
    assert.ok(document.isDirty);
    assert.deepEqual(await getOutline(document), [], 'Incomplete SVG should clear stale symbols');

    // Change the ID as well so the original symbol tree cannot pass the recovery check.
    const idStart = document.getText().indexOf('probe');
    assert.notEqual(idStart, -1);
    const idRange = new Range(
      document.positionAt(idStart),
      document.positionAt(idStart + 'probe'.length)
    );
    assert.ok(
      await editor.edit((edit) => {
        edit.replace(idRange, 'recovered');
        edit.insert(closingLine.range.start, closingLine.text);
      })
    );
    assert.ok(document.isDirty);
    await checkTree('recovered');
    assert.deepEqual(Buffer.from(await workspace.fs.readFile(document.uri)), fixture);
  });
  console.log('PASS: incomplete SVG clears symbols; repair restores the renamed rect on line 3');
}

export async function checkXmlIsolation(): Promise<void> {
  await withTemporaryEditor('xml', fixture, async ({ document }) => {
    assert.equal(document.languageId, 'xml');
    const symbols = await getOutline(document);
    // Other providers may legitimately supply their own outline for XML.
    const isLensSymbol = (symbol: DocumentSymbol): boolean =>
      symbol.name === 'g#lens-group' ||
      symbol.name === 'rect#probe' ||
      symbol.children.some(isLensSymbol);
    assert.equal(symbols.some(isLensSymbol), false, 'SVG Lens should not handle .xml files');
  });
  console.log('PASS: identical SVG markup in a .xml file does not receive SVG Lens symbols');
}
