import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SvgParseError, SvgParser } from '../../src/outline/SvgParser';

test('keeps the root and sibling order of the flow example', () => {
  const root = SvgParser.parse(readFileSync('examples/flow.svg', 'utf8'));
  assert.equal(root.tag, 'svg');
  assert.equal(root.id, undefined);
  assert.equal(root.children.length, 1);
  const flow = root.children[0];
  assert.ok(flow);
  assert.equal(flow.tag, 'g');
  assert.equal(flow.id, 'flow');
  assert.deepEqual(
    flow.children.map((node) => [node.tag, node.id]),
    [
      ['rect', 'start'],
      ['g', 'caption'],
      ['path', undefined],
      ['rect', 'end'],
      ['text', undefined]
    ]
  );
});

test('keeps nested groups and ignores character data around child elements', () => {
  const root = SvgParser.parse(
    '<svg><g><g id="inner"><text>前<tspan>中</tspan>后</text></g><line/></g></svg>'
  );
  const outer = root.children[0];
  assert.ok(outer);
  assert.deepEqual(
    outer.children.map((node) => node.tag),
    ['g', 'line']
  );
  const inner = outer.children[0];
  assert.equal(inner?.id, 'inner');
  const text = inner?.children[0];
  assert.equal(text?.tag, 'text');
  assert.deepEqual(
    text.children.map((node) => node.tag),
    ['tspan']
  );
  assert.equal(text.children[0]?.id, undefined);
});

test('preserves SVG elements outside the editor shape set', () => {
  const root = SvgParser.parse(
    '<svg><defs><linearGradient id="paint"><stop offset="0"/></linearGradient></defs></svg>'
  );
  const gradient = root.children[0]?.children[0];
  assert.equal(gradient?.tag, 'linearGradient');
  assert.equal(gradient.id, 'paint');
  assert.equal(gradient.children[0]?.tag, 'stop');
});

test('reads only the id attribute and respects quoted delimiters', () => {
  const root = SvgParser.parse(
    '<svg id="画布"><path data-id="other" title="a > b"/><path class="a" id = "p" /></svg>'
  );
  assert.equal(root.id, '画布');
  assert.deepEqual(
    root.children.map((node) => node.id),
    [undefined, 'p']
  );
  assert.ok(root.children.every((node) => node.children.length === 0));
});

test('accepts empty SVGs and isolates consecutive parses', () => {
  const first = SvgParser.parse('<svg id="one"><rect/></svg>');
  const second = SvgParser.parse('  <svg/>\n');
  assert.equal(second.id, undefined);
  assert.deepEqual(second.children, []);
  assert.equal(first.children.length, 1);
});

test('excludes outer whitespace and includes the complete closing tag', () => {
  const source = '\n  <svg><g id="wrap"><text>开始</text></g></svg> \n';
  const root = SvgParser.parse(source);
  const group = root.children[0];
  assert.ok(group);
  assert.equal(source.slice(root.start, root.end), source.trim());
  assert.equal(source.slice(root.nameStart, root.nameEnd), 'svg');
  assert.equal(source.slice(group.start, group.end), '<g id="wrap"><text>开始</text></g>');
  assert.equal(source.slice(group.nameStart, group.nameEnd), 'g');
});

test('assigns distinct offsets to identical adjacent elements', () => {
  const source = '<svg><rect/><rect/></svg>';
  const [first, second] = SvgParser.parse(source).children;
  assert.ok(first && second);
  assert.deepEqual([first.start, first.end, first.nameStart, first.nameEnd], [5, 12, 6, 10]);
  assert.deepEqual([second.start, second.end, second.nameStart, second.nameEnd], [12, 19, 13, 17]);
});

test('preserves UTF-16 offsets across CRLF, emoji and multiline attributes', () => {
  const prefix = '<svg>\r\n  <text>开始🚀</text>\r\n  ';
  const element = '<path\r\n    id="路线"\r\n    d="M0 0" />';
  const source = prefix + element + '\r\n</svg>';
  const path = SvgParser.parse(source).children[1];
  assert.ok(path);
  assert.equal(path.start, prefix.length);
  assert.equal(source.slice(path.start, path.end), element);
  assert.equal(source.slice(path.nameStart, path.nameEnd), 'path');
});

test('keeps the opening name range for nested elements with the same tag', () => {
  const source = '<svg><g><g></g></g></svg>';
  const outer = SvgParser.parse(source).children[0];
  const inner = outer?.children[0];
  assert.ok(outer && inner);
  assert.equal(source.slice(outer.start, outer.end), '<g><g></g></g>');
  assert.equal(source.slice(inner.start, inner.end), '<g></g>');
  assert.equal(outer.nameStart, outer.start + 1);
  assert.equal(inner.nameStart, inner.start + 1);
});

test('excludes the XML declaration, instructions and surrounding comments from the root range', () => {
  const prefix =
    '\uFEFF<?xml version="1.0" encoding="UTF-8"?>\r\n' +
    '<?xml-stylesheet href="theme.css"?>\r\n<!-- 图形 🚀 -->\r\n';
  const element = "<svg id='画布'><path/></svg>";
  const root = SvgParser.parse(prefix + element + '\n<!-- end --><!-- done -->');
  assert.equal(root.id, '画布');
  assert.equal(root.start, prefix.length);
  assert.equal(root.end, prefix.length + element.length);
  assert.equal(root.nameStart, prefix.length + 1);
  assert.equal(root.children.length, 1);
});

test('ignores apparent elements inside comments without shifting real elements', () => {
  const rect = "<rect id='visible'/>";
  const source =
    '<svg><g><!-- <rect id="hidden"/>\n</g> -->' +
    '<!-- 🚀 -->' +
    rect +
    '<?note x > y?><text>前<!-- <path/> -->后</text></g></svg>';
  const group = SvgParser.parse(source).children[0];
  assert.ok(group);
  assert.deepEqual(
    group.children.map((node) => node.tag),
    ['rect', 'text']
  );
  const [visible, text] = group.children;
  assert.ok(visible && text);
  assert.equal(visible.id, 'visible');
  assert.equal(source.slice(visible.start, visible.end), rect);
  assert.equal(source.slice(visible.nameStart, visible.nameEnd), 'rect');
  assert.equal(text.children.length, 0);
  assert.equal(source.slice(text.start, text.end), '<text>前<!-- <path/> -->后</text>');
});

test('matches each attribute to its own quote delimiter', () => {
  const source = `<svg><g title='a "quoted" > b' id = "it's-here">
    <use title="it's > here" id='a"b' href='#source'/>
  </g></svg>`;
  const group = SvgParser.parse(source).children[0];
  assert.equal(group?.id, "it's-here");
  assert.equal(group.children[0]?.id, 'a"b');
});

test('rejects incomplete declarations, comments and quoted values', () => {
  for (const source of [
    '<?xml version="1.0"><svg/>',
    '<svg><!-- unfinished </svg>',
    '<svg/><!-- unfinished',
    `<svg id='unfinished"/>`,
    '<svg id=unquoted/>'
  ]) {
    assert.throws(() => SvgParser.parse(source), SvgParseError, source);
  }
});

test('reports a typed error at every incomplete prefix and parses the repaired document', () => {
  const source = `<?xml version="1.0"?><svg><!-- 注释 --><g id='a'><rect/></g></svg>`;
  for (let end = 0; end < source.length; end++) {
    const partial = source.slice(0, end);
    assert.throws(
      () => SvgParser.parse(partial),
      (error: unknown) => {
        assert.ok(error instanceof SvgParseError);
        assert.ok(error.offset >= 0 && error.offset <= partial.length);
        return true;
      },
      partial
    );
  }
  const group = SvgParser.parse(source).children[0];
  assert.equal(group?.id, 'a');
  assert.equal(group.children[0]?.tag, 'rect');
});

test('points to a mismatched closing name using the original UTF-16 offset', () => {
  const prefix = '<svg>\r\n<text>开始🚀</text><g></';
  assert.throws(() => SvgParser.parse(prefix + 'svg>'), {
    name: 'SvgParseError',
    offset: prefix.length,
    message: /Expected <\/g>, found <\/svg>/
  });
  assert.equal(SvgParser.parse(prefix + 'g></svg>').children[1]?.tag, 'g');
});

test('an unfinished attribute cannot consume the following element', () => {
  const source = '<svg><rect id="open/><path title=" /></svg>';
  assert.throws(() => SvgParser.parse(source), {
    name: 'SvgParseError',
    offset: source.indexOf('<path')
  });
  const repaired = SvgParser.parse('<svg><rect id="open"/><path title="a &lt; b" /></svg>');
  assert.deepEqual(
    repaired.children.map((node) => node.tag),
    ['rect', 'path']
  );
});

test('rejects duplicate and unseparated attributes at the offending name', () => {
  for (const [prefix, suffix] of [
    ['<svg id="one" ', 'id="two"/>'],
    ['<svg id="one"', 'width="10"/>']
  ] as const) {
    assert.throws(() => SvgParser.parse(prefix + suffix), {
      name: 'SvgParseError',
      offset: prefix.length
    });
  }
});

test('distinguishes missing input from a wrong root or trailing content', () => {
  for (const source of ['', '<svg><g>', '<svg><path id="open', '<svg></svg', '<svg><rect/']) {
    assert.throws(() => SvgParser.parse(source), { name: 'SvgParseError', offset: source.length });
  }
  assert.throws(() => SvgParser.parse('<g/>'), { name: 'SvgParseError', offset: 1 });
  assert.throws(() => SvgParser.parse('<svg/> <svg/>'), { name: 'SvgParseError', offset: 7 });
});
