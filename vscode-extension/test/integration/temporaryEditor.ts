import { randomUUID } from 'node:crypto';
import { unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { commands, type TextEditor, Uri, window, workspace } from 'vscode';

/** Use a real file URI so document selectors run exactly as they do for local files. */
export async function withTemporaryEditor(
  extension: 'svg' | 'xml',
  contents: Uint8Array,
  check: (editor: TextEditor) => Promise<void>
): Promise<void> {
  const uri = Uri.file(join(tmpdir(), `svg-lens-${randomUUID()}.${extension}`));
  await writeFile(uri.fsPath, contents, { flag: 'wx' });
  try {
    const document = await workspace.openTextDocument(uri);
    const editor = await window.showTextDocument(document, { preview: false });
    await check(editor);
  } finally {
    if (window.activeTextEditor?.document.uri.toString() === uri.toString()) {
      await commands.executeCommand('workbench.action.revertAndCloseActiveEditor');
    }
    await unlink(uri.fsPath);
  }
}
