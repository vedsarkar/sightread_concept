export const pitchColors: Record<string, string> = {
  A: '#6366f1',
  B: '#a855f7',
  C: '#fb7185',
  D: '#fb923c',
  E: '#facc15',
  F: '#4ade80',
  G: '#38bdf8',
}

export type Stop = [number, string]

// Use absolute coordinates so stems, flags and beams share the same pitch boundaries.
function ramp<T>(
  points: Stop[],
  vertical: boolean,
  create: (
    x: number,
    y: number,
    u: number,
    v: number,
  ) => Pick<CanvasGradient, 'addColorStop'> & { paint: () => T },
) {
  const sorted = [...points].sort((a, b) => a[0] - b[0])
  const [first, color] = sorted[0]
  const last = sorted[sorted.length - 1][0]
  if (first === last || sorted.every((p) => p[1] === color)) return color
  const g = vertical ? create(0, first, 0, last) : create(first, 0, last, 0)
  for (const [pos, c] of sorted) g.addColorStop((pos - first) / (last - first), c)
  return g.paint()
}
export function canvasPaint(ctx: CanvasRenderingContext2D, points: Stop[], vertical = false) {
  return ramp(points, vertical, (...args) => {
    const gradient = ctx.createLinearGradient(...args)
    return {
      addColorStop: (pos, color) => gradient.addColorStop(pos, color),
      paint: () => gradient,
    }
  })
}

let nextId = 0
export function svgPaint(svg: SVGSVGElement, points: Stop[], vertical = false) {
  return String(
    ramp(points, vertical, (x1, y1, x2, y2) => {
      const ns = 'http://www.w3.org/2000/svg'
      const g = document.createElementNS(ns, 'linearGradient')
      g.id = 'pitch-' + nextId++
      g.setAttribute('gradientUnits', 'userSpaceOnUse')
      for (const [k, v] of Object.entries({ x1, y1, x2, y2 })) g.setAttribute(k, String(v))
      let defs = svg.querySelector('defs')
      if (!defs) {
        defs = document.createElementNS(ns, 'defs')
        svg.prepend(defs)
      }
      defs.append(g)
      return {
        addColorStop: (pos, color) => {
          const stop = document.createElementNS(ns, 'stop')
          stop.setAttribute('offset', String(pos))
          stop.setAttribute('stop-color', color)
          g.append(stop)
        },
        paint: () => 'url(#' + g.id + ')',
      }
    }),
  )
}

// Each line follows the same timeline, from the highest chord tone to the lowest.
export function staffStops() {
  return Array.from({ length: 5 }, (): Stop[] => [])
}
export function addChord(lines: Stop[][], x: number, colors: string[]) {
  lines.forEach((line, i) => line.push([x, colors[Math.round((i * (colors.length - 1)) / 4)]]))
}
