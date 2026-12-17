import * as fs from 'fs';
import * as path from 'path';
import { DirectoryEntry, DirectoryEntryKind } from './DirectoryEntry';
import { DirectoryReader } from './DirectoryReader';

/**
 * 文件系统适配器（适配器模式的 Adapter）。
 *
 * - Target：`DirectoryReader`（命令依赖的目录访问接口）；
 * - Adaptee：Node 的 `fs.readdirSync` / `fs.statSync` 文件系统 API；
 * - Adapter：本类，把 `fs` 的 `Dirent` 适配成 `DirectoryEntry`。
 *
 * 符号链接等特殊项：跟随目标分类（`statSync`），stat 失败时按普通文件显示；
 * 不遍历其目标。
 */
export class NodeFileSystemDirectoryReader implements DirectoryReader {
  read(directoryPath: string): readonly DirectoryEntry[] {
    const dirents = fs.readdirSync(directoryPath, { withFileTypes: true });
    return dirents
      .filter((dirent) => dirent.name !== '.' && dirent.name !== '..')
      .map((dirent) => new DirectoryEntry(dirent.name, this.kindOf(directoryPath, dirent)));
  }

  private kindOf(directoryPath: string, dirent: fs.Dirent): DirectoryEntryKind {
    if (dirent.isDirectory()) return 'directory';
    if (dirent.isFile()) return 'file';
    try {
      const stats = fs.statSync(path.join(directoryPath, dirent.name));
      return stats.isDirectory() ? 'directory' : 'file';
    } catch {
      return 'file';
    }
  }
}
