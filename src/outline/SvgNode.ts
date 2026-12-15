/** An element in source order. Text content does not create outline nodes. */
export interface SvgNode {
  readonly tag: string;
  readonly id?: string;
  readonly children: readonly SvgNode[];
}
