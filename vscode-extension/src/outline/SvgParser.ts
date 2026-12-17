import type { SvgNode } from './SvgNode';

/** Expected input error. The UTF-16 offset may point just past the last character. */
export class SvgParseError extends SyntaxError {
  constructor(
    message: string,
    readonly offset: number
  ) {
    super(`${message} at offset ${offset}`);
    this.name = 'SvgParseError';
  }
}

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
    if (root.tag !== 'svg') {
      throw new SvgParseError('Expected an SVG root element', root.nameStart);
    }
    this.skipDocumentTrivia();
    if (this.pos !== this.source.length) {
      throw new SvgParseError('Unexpected content after SVG root', this.pos);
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
      throw new SvgParseError(`Expected ${terminator}`, this.source.length);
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
    const selfClosing = this.consume('/');
    this.expect('>');
    const children = selfClosing ? [] : this.readContent(tag);
    return { tag, id, start, end: this.pos, nameStart, nameEnd, children };
  }

  private readContent(tag: string): SvgNode[] {
    const children: SvgNode[] = [];

    // Skip character data, but retain nested elements such as <text><tspan/>.
    for (;;) {
      const next = this.source.indexOf('<', this.pos);
      if (next === -1) {
        throw new SvgParseError(`Unclosed <${tag}>`, this.source.length);
      }
      this.pos = next;
      if (this.skipCommentOrInstruction()) {
        continue;
      }
      if (this.consume('</')) {
        const closingNameStart = this.pos;
        const closingTag = this.readName();
        if (closingTag !== tag) {
          throw new SvgParseError(`Expected </${tag}>, found </${closingTag}>`, closingNameStart);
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
    const names = new Set<string>();
    for (;;) {
      const separator = this.pos;
      this.skipWhitespace();
      if (this.source[this.pos] === '>' || this.source[this.pos] === '/') {
        return id;
      }
      if (this.pos === this.source.length) {
        throw new SvgParseError('Unclosed start tag', this.pos);
      }
      if (this.pos === separator) {
        throw new SvgParseError('Expected whitespace before attribute', this.pos);
      }
      const nameStart = this.pos;
      const name = this.readName();
      if (names.has(name)) {
        throw new SvgParseError(`Duplicate attribute ${name}`, nameStart);
      }
      names.add(name);
      this.skipWhitespace();
      this.expect('=');
      this.skipWhitespace();
      const value = this.readAttributeValue(name);
      if (name === 'id') {
        id = value;
      }
    }
  }

  private readAttributeValue(name: string): string {
    const quote = this.source[this.pos];
    if (quote !== '"' && quote !== "'") {
      throw new SvgParseError(`Expected quoted value for ${name}`, this.pos);
    }
    this.pos++;
    const start = this.pos;
    // A missing quote must not swallow the next element.
    while (this.pos < this.source.length && this.source[this.pos] !== quote) {
      if (this.source[this.pos] === '<') {
        throw new SvgParseError(`Unexpected < in attribute ${name}`, this.pos);
      }
      this.pos++;
    }
    if (this.pos === this.source.length) {
      throw new SvgParseError(`Unclosed attribute ${name}`, this.pos);
    }
    const value = this.source.slice(start, this.pos);
    this.pos++;
    return value;
  }

  private readName(): string {
    const start = this.pos;
    while (this.pos < this.source.length && !/[\s<>=/"'!?]/.test(this.source.charAt(this.pos))) {
      this.pos++;
    }
    if (start === this.pos) {
      throw new SvgParseError('Expected a name', start);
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
      throw new SvgParseError(`Expected ${value}`, this.pos);
    }
  }
}
