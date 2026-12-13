import { type ExtensionContext, window } from 'vscode';
import { SvgDecorationProvider } from './explorer/SvgDecorationProvider';

export function activate(context: ExtensionContext): void {
  context.subscriptions.push(
    window.registerFileDecorationProvider(new SvgDecorationProvider())
  );
}
