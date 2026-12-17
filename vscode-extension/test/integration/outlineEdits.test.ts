import { strict as assert } from 'node:assert';
import { Range, Uri, workspace } from 'vscode';
import { getOutline } from './outline.test';
import { withTemporaryEditor } from './temporaryEditor';

export async function checkUnsavedOutlineEdits(): Promise<void> {
  const folder = workspace.workspaceFolders?.[0]?.uri;
  assert.ok(folder);
  const original = await workspace.fs.readFile(Uri.joinPath(folder, 'flow.svg'));

  await withTemporaryEditor('svg', original, async (editor) => {
    const { document } = editor;
    const checkRects = async (firstId: string, firstLine: number, lastLine: number) => {
      const [svg] = await getOutline(document);
      const flow = svg?.children[0];
      assert.equal(flow?.name, 'g#flow');
      const rects = flow.children.filter((child) => child.name.startsWith('rect#'));
      assert.deepEqual(
        rects.map((rect) => rect.name),
        [`rect#${firstId}`, 'rect#end']
      );
      assert.deepEqual(
        rects.map((rect) => rect.selectionRange.start.line + 1),
        [firstLine, lastLine]
      );
      for (const rect of rects) {
        assert.equal(document.getText(rect.selectionRange), 'rect');
        assert.ok(document.getText(rect.range).includes(`id="${rect.name.slice(5)}"`));
      }
      assert.deepEqual(await workspace.fs.readFile(document.uri), original);
    };

    assert.equal(document.isDirty, false);
    await checkRects('start', 3, 8);

    const offset = document.getText().indexOf('id="start"');
    assert.notEqual(offset, -1);
    const id = new Range(
      document.positionAt(offset),
      document.positionAt(offset + 'id="start"'.length)
    );
    assert.ok(await editor.edit((edit) => edit.replace(id, 'id="finish"')));
    assert.ok(document.isDirty);
    await checkRects('finish', 3, 8);

    const beforeFirstRect = document.lineAt(2).range.start;
    assert.ok(await editor.edit((edit) => edit.insert(beforeFirstRect, '\n')));
    assert.ok(document.isDirty);
    await checkRects('finish', 4, 9);
  });
  console.log(
    'PASS: unsaved rename and inserted line update SVG symbols without changing disk content'
  );
}
