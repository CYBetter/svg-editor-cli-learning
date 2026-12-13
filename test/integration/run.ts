import { resolve } from 'node:path';
import { runTests } from '@vscode/test-electron';

const root = resolve(__dirname, '../../..');

runTests({
  extensionDevelopmentPath: root,
  extensionTestsPath: require.resolve('./activation.test'),
  vscodeExecutablePath: process.env.VSCODE_EXECUTABLE_PATH,
  launchArgs: [resolve(root, 'examples'), '--disable-extensions', '--skip-welcome']
}).catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
