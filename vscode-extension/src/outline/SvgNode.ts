/** Offsets are UTF-16 indices into the unmodified source, with exclusive ends. */
export interface SvgNode {
  readonly tag: string;
  readonly id?: string;
  /** Entire element, including both tags or the self-closing delimiter. */
  readonly start: number;
  readonly end: number;
  /** Only the name in the opening tag. */
  readonly nameStart: number;
  readonly nameEnd: number;
  readonly children: readonly SvgNode[];
}
