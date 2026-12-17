import type { DocumentEvent, SvgNode, TreeDecorator } from '../../../core';

/** Document-wide edit-since-save indicator, not a per-node content diff. */
export class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';
  private editedSinceSave = false;

  decorate(_node: SvgNode): string | undefined {
    return this.editedSinceSave ? '*' : undefined;
  }

  onDocumentEvent(event: DocumentEvent): void {
    switch (event.type) {
      case 'node-created':
      case 'node-modified':
        this.editedSinceSave = true;
        break;
      case 'document-saved':
      case 'document-loaded':
        this.editedSinceSave = false;
        break;
      case 'undo-redo':
        // Sticky edit semantics: undo to a clean point does not erase edit history.
        if (event.dirty) this.editedSinceSave = true;
        break;
    }
  }
}
