import { strict as assert } from 'node:assert';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import * as vscode from 'vscode';

export async function run(): Promise<void> {
  const extension = vscode.extensions.getExtension('cyuanb.svg-lens');
  assert.ok(extension, 'SVG Lens was not discovered by the extension host');
  assert.equal(
    vscode.workspace.workspaceFolders?.[0]?.uri.fsPath,
    vscode.Uri.file(resolve(extension.extensionPath, 'examples')).fsPath,
    'Expected the examples workspace'
  );

  // Calling activate() here would hide a missing onStartupFinished registration.
  const deadline = Date.now() + 20_000;
  while (!extension.isActive && Date.now() < deadline) {
    await delay(100);
  }
  assert.ok(extension.isActive, 'SVG Lens did not activate automatically within 20s');
  console.log(`PASS: ${extension.id} activated on startup in VS Code ${vscode.version}`);
}
