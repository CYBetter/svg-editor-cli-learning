import {
  type CancellationToken,
  type FileDecoration,
  type FileDecorationProvider,
  FileType,
  type Uri,
  workspace
} from 'vscode';

export class SvgDecorationProvider implements FileDecorationProvider {
  async provideFileDecoration(
    uri: Uri,
    token: CancellationToken
  ): Promise<FileDecoration | undefined> {
    if (token.isCancellationRequested || uri.scheme !== 'file' || !uri.path.endsWith('.svg')) {
      return undefined;
    }

    // A directory can also be named "folder.svg".
    try {
      const { type } = await workspace.fs.stat(uri);
      if (token.isCancellationRequested || !(type & FileType.File)) {
        return undefined;
      }
    } catch {
      // The item may have disappeared or become inaccessible since Explorer listed it.
      return undefined;
    }

    return { badge: '[]', tooltip: 'SVG 文件', propagate: false };
  }
}
