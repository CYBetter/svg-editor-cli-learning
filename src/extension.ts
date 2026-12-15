import { type ExtensionContext, languages, window } from 'vscode';
import { SvgDecorationProvider } from './explorer/SvgDecorationProvider';
import { SvgSymbolProvider } from './outline/SvgSymbolProvider';

export function activate(context: ExtensionContext): void {
  context.subscriptions.push(
    window.registerFileDecorationProvider(new SvgDecorationProvider()),
    languages.registerDocumentSymbolProvider(
      { scheme: 'file', pattern: '**/*.svg' },
      new SvgSymbolProvider()
    )
  );
}
