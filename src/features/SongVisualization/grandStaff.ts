// Brace path72 and geometry from https://commons.wikimedia.org/wiki/File:GrandStaff.svg
// Public domain, unknown author. Units are relative to one staff space.
export const staffGeometry = { separation: 9, line: 0.1, opening: 0.16, bar: 0.19 }
const outline =
  'm -15,-498 c 0,-261 -102,-516 -102,-765 0,-135 30,-261 129,-360 3,-3 3,-9 3,-12 0,-9 -6,-18 -15,-18 -3,0 -9,3 -12,6 -132,135 -177,312 -177,501 0,267 108,528 108,780 0,135 -33,261 -129,360 -3,3 -3,3 -3,6 0,3 0,3 3,6 96,99 129,225 129,360 0,252 -108,513 -108,780 0,189 45,366 177,501 3,3 9,6 12,6 9,0 15,-9 15,-18 0,-3 0,-9 -3,-12 -99,-99 -129,-225 -129,-360 0,-249 102,-504 102,-765 C -15,312 -60,135 -189,0 -60,-135 -15,-312 -15,-498 z'

// The source has a 13-space span. Stretch only the vertical axis for ledger clearance.
export function braceTransform(x: number, top: number, bottom: number, space: number) {
  return [
    0.004 * space,
    0,
    0,
    (-0.004 * (bottom - top)) / 13,
    x - 0.38 * space,
    (top + bottom) / 2,
  ] as const
}
let path: Path2D | undefined
export function drawBrace(
  ctx: CanvasRenderingContext2D,
  x: number,
  top: number,
  bottom: number,
  space: number,
  ink: string,
) {
  ctx.save()
  ctx.transform(...braceTransform(x, top, bottom, space))
  ctx.fillStyle = ink
  ctx.fill((path ??= new Path2D(outline)))
  ctx.restore()
}
export function appendBrace(
  svg: SVGSVGElement,
  x: number,
  top: number,
  bottom: number,
  space: number,
  ink: string,
) {
  const brace = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  brace.setAttribute('d', outline)
  brace.setAttribute('transform', 'matrix(' + braceTransform(x, top, bottom, space).join(' ') + ')')
  brace.setAttribute('fill', ink)
  brace.setAttribute('stroke', 'none')
  svg.append(brace)
}
