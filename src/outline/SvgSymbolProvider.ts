import {
  type CancellationToken,
  DocumentSymbol,
  type DocumentSymbolProvider,
  Range,
  SymbolKind,
  type TextDocument
} from 'vscode';
import type { SvgNode } from './SvgNode';
import { SvgParseError, SvgParser } from './SvgParser';

export class SvgSymbolProvider implements DocumentSymbolProvider {
  provideDocumentSymbols(document: TextDocument, token: CancellationToken): DocumentSymbol[] {
    if (token.isCancellationRequested) {
      return [];
    }

    let root: SvgNode;
    try {
      // The editor buffer includes unsaved changes and preserves source offsets.
      root = SvgParser.parse(document.getText());
    } catch (error) {
      if (error instanceof SvgParseError) {
        return [];
      }
      throw error;
    }
    return [this.toSymbol(root, document)];
  }

  private toSymbol(node: SvgNode, document: TextDocument): DocumentSymbol {
    const name = node.id ? `${node.tag}#${node.id}` : node.tag;
    const range = new Range(document.positionAt(node.start), document.positionAt(node.end));
    const selection = new Range(
      document.positionAt(node.nameStart),
      document.positionAt(node.nameEnd)
    );
    const symbol = new DocumentSymbol(name, '', this.kindOf(node), range, selection);
    symbol.children = node.children.map((child) => this.toSymbol(child, document));
    return symbol;
  }

  private kindOf(node: SvgNode): SymbolKind {
    if (node.tag === 'svg') {
      return SymbolKind.File;
    }
    if (node.tag === 'g' || node.children.length > 0) {
      return SymbolKind.Namespace;
    }
    return node.tag === 'text' ? SymbolKind.String : SymbolKind.Object;
  }
}
