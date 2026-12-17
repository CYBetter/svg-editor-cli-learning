import { DirectoryEntry } from '../../packages/plugins/plugin-command-dir/DirectoryEntry';
import { DirectoryReader } from '../../packages/plugins/plugin-command-dir/DirectoryReader';

/** 目录访问的测试替身：按路径返回固定条目，或按需抛错。 */
export class FakeDirectoryReader implements DirectoryReader {
  private readonly entriesByPath = new Map<string, readonly DirectoryEntry[]>();
  private readonly failingPaths = new Set<string>();
  readonly requestedPaths: string[] = [];

  setEntries(directoryPath: string, entries: readonly DirectoryEntry[]): this {
    this.entriesByPath.set(directoryPath, entries);
    return this;
  }

  failFor(directoryPath: string): this {
    this.failingPaths.add(directoryPath);
    return this;
  }

  read(directoryPath: string): readonly DirectoryEntry[] {
    this.requestedPaths.push(directoryPath);
    if (this.failingPaths.has(directoryPath)) {
      throw new Error(`cannot open directory: ${directoryPath}`);
    }
    return this.entriesByPath.get(directoryPath) ?? [];
  }
}
