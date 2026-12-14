import { DirectoryEntry } from './DirectoryEntry';

/**
 * 目录访问目标接口（适配器模式的 Target）。
 *
 * 命令只依赖此接口，不认识 Node 的 `fs`；真实实现是
 * `NodeFileSystemDirectoryReader`，测试使用 `FakeDirectoryReader` 替身。
 */
export interface DirectoryReader {
  /** 读取 `directoryPath` 的直接子项；读取失败时抛错，由命令转成错误输出。 */
  read(directoryPath: string): readonly DirectoryEntry[];
}
