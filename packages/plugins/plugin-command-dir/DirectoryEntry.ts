/** 目录直接子项的类型标注。 */
export type DirectoryEntryKind = 'directory' | 'file';

/** 目录直接子项的值对象：名称 + 类型（目录 / 普通文件）。 */
export class DirectoryEntry {
  readonly name: string;
  readonly kind: DirectoryEntryKind;

  constructor(name: string, kind: DirectoryEntryKind) {
    this.name = name;
    this.kind = kind;
  }

  get isDirectory(): boolean {
    return this.kind === 'directory';
  }
}
