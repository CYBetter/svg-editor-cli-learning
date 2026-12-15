import type { SvgNode } from './SvgNode';

/** Builds the outline tree directly from source, without a shape whitelist. */
export class SvgParser {
  private pos = 0;

  private constructor(private readonly source: string) {}

  static parse(source: string): SvgNode {
    return new SvgParser(source).readDocument();
  }

  private readDocument(): SvgNode {
    this.skipDocumentTrivia();
    const root = this.readElement();
    this.skipDocumentTrivia();
    if (root.tag !== 'svg' || this.pos !== this.source.length) {
      throw new SyntaxError('Expected a single SVG root element');
    }
    return root;
  }

  private skipDocumentTrivia(): void {
    this.skipWhitespace();
    while (this.skipCommentOrInstruction()) {
      this.skipWhitespace();
    }
  }

  // Advance in the original source so that later elements keep their offsets.
  private skipCommentOrInstruction(): boolean {
    let terminator: string;
    if (this.consume('<!--')) {
      terminator = '-->';
    } else if (this.consume('<?')) {
      terminator = '?>';
    } else {
      return false;
    }

    const end = this.source.indexOf(terminator, this.pos);
    if (end === -1) {
      throw new SyntaxError(`Expected ${terminator} before end of document`);
    }
    this.pos = end + terminator.length;
    return true;
  }

  private readElement(): SvgNode {
    const start = this.pos;
    this.expect('<');
    const nameStart = this.pos;
    const tag = this.readName();
    const nameEnd = this.pos;
    const id = this.readAttributes();
    const children = this.consume('/>') ? [] : this.readContent(tag);
    return { tag, id, start, end: this.pos, nameStart, nameEnd, children };
  }

  private readContent(tag: string): SvgNode[] {
    this.expect('>');
    const children: SvgNode[] = [];

    // Skip character data, but retain nested elements such as <text><tspan/>.
    for (;;) {
      const next = this.source.indexOf('<', this.pos);
      if (next === -1) {
        throw new SyntaxError(`Unclosed <${tag}>`);
      }
      this.pos = next;
      if (this.skipCommentOrInstruction()) {
        continue;
      }
      if (this.consume('</')) {
        const closingTag = this.readName();
        if (closingTag !== tag) {
          throw new SyntaxError(`Expected </${tag}>, found </${closingTag}>`);
        }
        this.skipWhitespace();
        this.expect('>');
        return children;
      }
      children.push(this.readElement());
    }
  }

  private readAttributes(): string | undefined {
    let id: string | undefined;
    this.skipWhitespace();
    while (this.source[this.pos] !== '>' && this.source[this.pos] !== '/') {
      const name = this.readName();
      this.skipWhitespace();
      this.expect('=');
      this.skipWhitespace();
      const quote = this.source[this.pos];
      if (quote !== '"' && quote !== "'") {
        throw new SyntaxError(`Expected quoted value for ${name} at offset ${this.pos}`);
      }
      this.pos++;
      const end = this.source.indexOf(quote, this.pos);
      if (end === -1) {
        throw new SyntaxError(`Unclosed attribute ${name}`);
      }
      if (name === 'id') {
        id = this.source.slice(this.pos, end);
      }
      this.pos = end + 1;
      this.skipWhitespace();
    }
    return id;
  }

  private readName(): string {
    const start = this.pos;
    while (this.pos < this.source.length && !/[\s<>=/"'!?]/.test(this.source.charAt(this.pos))) {
      this.pos++;
    }
    if (start === this.pos) {
      throw new SyntaxError(`Expected a name at offset ${start}`);
    }
    return this.source.slice(start, this.pos);
  }

  private skipWhitespace(): void {
    while (/\s/.test(this.source.charAt(this.pos))) {
      this.pos++;
    }
  }

  private consume(value: string): boolean {
    if (!this.source.startsWith(value, this.pos)) {
      return false;
    }
    this.pos += value.length;
    return true;
  }

  private expect(value: string): void {
    if (!this.consume(value)) {
      throw new SyntaxError(`Expected ${value} at offset ${this.pos}`);
    }
  }
}
