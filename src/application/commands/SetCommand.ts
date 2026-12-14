import { DocumentAttributeMutationContext, DocumentViewAdapter } from '../../domain/ShapeNodeAdapter';
import { SvgDocument } from '../../domain/SvgDocument';
import { EditorSession } from '../EditorSession';
import { EditCommand } from './EditCommand';

export class SetCommand extends EditCommand {
  private readonly id: string;
  private readonly attribute: string;
  private readonly value: string;

  constructor(args: readonly string[]) {
    super();
    SetCommand.checkArguments(args, 3, 3, 'set <id> <attr> <value>');
    [this.id, this.attribute, this.value] = args;
  }

  protected override apply(document: SvgDocument, session?: EditorSession): string {
    const shape = document.find(this.id);
    const registry = session?.extensionRegistry;
    if (registry) {
      const docView = new DocumentViewAdapter(document, true);
      const matched = registry
        .getAllAttributeHandlers()
        .filter(handler => handler.handles(this.id, this.attribute, docView));

      if (matched.length > 0) {
        const sorted = [...matched].sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
        const topPriority = sorted[0].priority ?? 0;
        const tied = sorted.filter(h => (h.priority ?? 0) === topPriority);
        if (tied.length > 1) {
          throw new Error(`ambiguous attribute handlers for ${this.id}.${this.attribute}: ${tied.map(h => h.name).join(', ')}`);
        }
        const mutationCtx = new DocumentAttributeMutationContext(document);
        // 处理器运行在 EditorSession.edit() 的克隆快照内：抛错时自动回滚，绝不转入默认属性处理。
        sorted[0].apply(this.id, this.attribute, this.value, mutationCtx);
        const value = this.attribute === 'text' ? JSON.stringify(this.value) : this.value;
        return `${shape.label} updated: ${this.attribute}=${value}`;
      }
    }

    shape.setAttribute(this.attribute, this.value);
    const value = this.attribute === 'text' ? JSON.stringify(this.value) : this.value;
    return `${shape.label} updated: ${this.attribute}=${value}`;
  }
}
