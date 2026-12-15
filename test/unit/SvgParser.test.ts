import { strict as assert } from 'node:assert';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SvgParser } from '../../src/outline/SvgParser';

test('keeps the root and sibling order of the flow example', () => {
  const root = SvgParser.parse(readFileSync('examples/flow.svg', 'utf8'));
  assert.equal(root.tag, 'svg');
  assert.equal(root.id, undefined);
  assert.equal(root.children.length, 1);
  const flow = root.children[0];
  assert.ok(flow);
  assert.equal(flow.tag, 'g');
  assert.equal(flow.id, 'flow');
  assert.deepEqual(flow.children.map(node => [node.tag, node.id]), [
    ['rect', 'start'],
    ['g', 'caption'],
    ['path', undefined],
    ['rect', 'end'],
    ['text', undefined]
  ]);
});

test('keeps nested groups and ignores character data around child elements', () => {
  const root = SvgParser.parse(
    '<svg><g><g id="inner"><text>前<tspan>中</tspan>后</text></g><line/></g></svg>'
  );
  const outer = root.children[0];
  assert.ok(outer);
  assert.deepEqual(outer.children.map(node => node.tag), ['g', 'line']);
  const inner = outer.children[0];
  assert.equal(inner?.id, 'inner');
  const text = inner?.children[0];
  assert.equal(text?.tag, 'text');
  assert.deepEqual(text.children.map(node => node.tag), ['tspan']);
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
  assert.deepEqual(root.children.map(node => node.id), [undefined, 'p']);
  assert.ok(root.children.every(node => node.children.length === 0));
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
