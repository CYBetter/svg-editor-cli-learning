import * as fs from 'fs';
import * as path from 'path';
import { PluginManifest, PluginModule } from '../core';
import { PluginRegistry, RegisteredSnapshot } from './registry';

export interface PluginConfigItem {
  module: string;
  options?: Record<string, unknown>;
  enabled?: boolean;
}

export interface PluginsConfig {
  plugins: PluginConfigItem[];
}

function sameNameSet(a: string[] = [], b: string[] = []): boolean {
  const setA = new Set(a);
  const setB = new Set(b);
  if (setA.size !== setB.size) return false;
  for (const item of setA) {
    if (!setB.has(item)) return false;
  }
  return true;
}

function formatManifestSummary(s: RegisteredSnapshot): string {
  const parts: string[] = [];
  if (s.shapes.length) parts.push(`shapes:[${s.shapes.join(',')}]`);
  if (s.commands.length) parts.push(`commands:[${s.commands.join(',')}]`);
  if (s.decorators.length) parts.push(`decorators:[${s.decorators.join(',')}]`);
  if (s.attributes.length) parts.push(`attributes:[${s.attributes.join(',')}]`);
  return parts.join('; ') || 'none';
}

function readPackageManifest(requestPath: string, resolvedEntry: string): PluginManifest | undefined {
  const candidates = [
    path.join(requestPath, 'package.json'),
    path.join(path.dirname(requestPath), 'package.json'),
  ];
  for (const pkgPath of candidates) {
    if (fs.existsSync(pkgPath)) {
      try {
        return JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as PluginManifest;
      } catch {
        return undefined;
      }
    }
  }

  let dir = path.dirname(resolvedEntry);
  for (let i = 0; i < 4; i++) {
    const pkgPath = path.join(dir, 'package.json');
    if (fs.existsSync(pkgPath)) {
      try {
        return JSON.parse(fs.readFileSync(pkgPath, 'utf-8')) as PluginManifest;
      } catch {
        return undefined;
      }
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return undefined;
}

export function loadPluginsFromConfig(
  configPath: string,
  registry: PluginRegistry,
  logError: (msg: string) => void = console.error
): void {
  let config: PluginsConfig;
  try {
    const raw = fs.readFileSync(configPath, 'utf-8');
    const parsed = JSON.parse(raw) as unknown;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      !Array.isArray((parsed as PluginsConfig).plugins)
    ) {
      logError('error: invalid plugin config');
      return;
    }
    config = parsed as PluginsConfig;
  } catch {
    logError('error: invalid plugin config');
    return;
  }

  const baseDir = path.dirname(path.resolve(configPath));

  for (const item of config.plugins) {
    if (!item || typeof item.module !== 'string') {
      logError('error: invalid plugin config');
      continue;
    }
    if (item.enabled === false) {
      continue;
    }

    const request = item.module.startsWith('.')
      ? path.resolve(baseDir, item.module)
      : item.module;

    let resolvedPath: string;
    try {
      resolvedPath = require.resolve(request);
    } catch {
      logError(`error: plugin not found: ${item.module}`);
      continue;
    }

    let loadedModule: unknown;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      loadedModule = require(resolvedPath);
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      logError(`error: plugin failed to activate: ${item.module} (${reason})`);
      continue;
    }

    const plugin =
      loadedModule && typeof loadedModule === 'object'
        ? (loadedModule as { default?: PluginModule }).default
        : undefined;
    if (!plugin || typeof plugin.activate !== 'function') {
      logError(`error: plugin has no default export: ${item.module}`);
      continue;
    }

    const manifest = readPackageManifest(request, resolvedPath);
    const pluginName = manifest?.name ?? item.module;
    const { ctx, getSnapshot, commit, rollback } = registry.createStagingContext(item.options ?? {});

    try {
      plugin.activate(ctx);
    } catch (err) {
      rollback();
      const reason = err instanceof Error ? err.message : String(err);
      if (reason.startsWith('duplicate registration:')) {
        logError(`error: ${reason}`);
      } else {
        logError(`error: plugin failed to activate: ${pluginName} (${reason})`);
      }
      continue;
    }

    const actual = getSnapshot();
    if (manifest?.contributes) {
      const declared: RegisteredSnapshot = {
        shapes: manifest.contributes.shapes ?? [],
        commands: manifest.contributes.commands ?? [],
        decorators: manifest.contributes.decorators ?? [],
        attributes: manifest.contributes.attributes ?? [],
      };
      const matched =
        sameNameSet(declared.shapes, actual.shapes) &&
        sameNameSet(declared.commands, actual.commands) &&
        sameNameSet(declared.decorators, actual.decorators) &&
        sameNameSet(declared.attributes, actual.attributes);

      if (!matched) {
        rollback();
        logError(
          `error: plugin manifest mismatch: ${pluginName} (declared: ${formatManifestSummary(
            declared
          )}, registered: ${formatManifestSummary(actual)})`
        );
        continue;
      }
    }

    commit();
  }
}
