import { getNoteY } from '@/features/drawing/sheet'
import midiState from '@/features/midi'
import { isHitNote, isMissedNote } from '@/features/player'
import {
  getFixedDoNoteFromKey,
  getKey,
  getKeyDetails,
  glyphs,
  transposeMidi,
} from '@/features/theory'
import type { Clef } from '@/types'
import type { GivenState } from './canvas-renderer'
import { drawBrace, staffGeometry } from './grandStaff'
import type { Attack, HeroScore, Side } from './heroRhythm'
import { addChord, canvasPaint, pitchColors, staffStops, type Stop } from './pitchPaint'

const handColor = { right: '#2878ba', left: '#d1642e' }
const space = 17
const half = space / 2
const musicFont = '68px Leland'
const dotted = new Set([3, 1.5, 0.75, 0.375, 0.1875])
const headWidth = 22

// Use the same music font for heads, flags, accidentals, rests and the fixed clefs.
function glyph(
  ctx: CanvasRenderingContext2D,
  symbol: string,
  x: number,
  y: number,
  color: string | CanvasGradient,
) {
  ctx.font = musicFont
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = color
  ctx.fillText(symbol, x, y)
}
function stroke(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  toX: number,
  toY: number,
  color: string | CanvasGradient,
  width = 1.5,
) {
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(toX, toY)
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.stroke()
}
function dot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  color: string | CanvasGradient,
) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}
function position(pitch: number, clef: Clef, key: GivenState['keySignature']) {
  return (getNoteY(pitch, clef, 0, key) * space) / 20
}

function staff(
  state: GivenState,
  side: Side,
  top: number,
  score: HeroScore,
  origin: number,
  left: number,
  right: number,
  ink: string,
  rule: string,
) {
  const { ctx, keySignature: key } = state
  const clef = side === 'right' ? 'treble' : 'bass'
  const tint = handColor[side]
  const beatX = (beat: number) => origin + beat * score.spacing
  const y = (midi: number) => top + position(midi, clef, key)
  const keyInfo = getKeyDetails(key)
  const pressed = midiState.getPressedNotes()
  const pitch = (note: Attack['notes'][number]) => transposeMidi(note.midiNote, state.transpose)
  const middle = top + 2 * space
  const now = score.quarter(state.time)
  const first = score.bars.findIndex((b) => beatX(b.end) >= left - 40)
  if (first < 0) return
  const colors = (a: Attack): Stop[] =>
    a.notes
      .map<Stop>((n) => [y(pitch(n)), pitchColors[getKey(pitch(n), key)[0]]])
      .sort((a, b) => a[0] - b[0])
  const ties = new Map<number, { x: number; y: number }>()
  for (let index = first; index < score.bars.length; index++) {
    const bar = score.bars[index]
    if (beatX(bar.start) > right + 32) break
    const accidentalState = new Map<number, string>()
    for (const group of bar[side]) {
      const heights = group.flatMap((a) => a.notes.map((n) => y(pitch(n))))
      const highest = Math.min(...heights)
      const lowest = Math.max(...heights)
      const down = group[0].lowerVoice ?? middle - highest >= lowest - middle
      const sign = down ? 1 : -1
      const stemX = (a: Attack) => beatX(a.beat) - sign * 10
      const beamed = group.length > 1
      const edge = (a: Attack) =>
        down
          ? Math.max(...a.notes.map((n) => y(pitch(n))))
          : Math.min(...a.notes.map((n) => y(pitch(n))))
      const slope = beamed
        ? Math.max(-16, Math.min(16, (edge(group[group.length - 1]) - edge(group[0])) * 0.4))
        : 0
      const delta = (i: number) => (slope * i) / Math.max(1, group.length - 1)
      const beamY = heights.length
        ? sign * (beamed ? 48 : 58) +
          sign * Math.max(...group.map((a, i) => sign * (edge(a) - delta(i))))
        : 0
      const beamPaint =
        state.coloredNotes && beamed
          ? canvasPaint(
              ctx,
              group.map((a) => {
                const stops = colors(a)
                return [stemX(a), stops[down ? stops.length - 1 : 0][1]]
              }),
            )
          : undefined
      for (const [i, a] of group.entries()) {
        const x = beatX(a.beat)
        const held =
          !state.player.visualCountdown(state.time) &&
          a.beat <= now + 0.003 &&
          now < a.beat + a.length
        const base = held || a.beat < now ? tint : ink
        const dottedValue = dotted.has(a.length)
        const duration = dottedValue ? a.length / 1.5 : a.length
        if (!a.notes.length) {
          const rest =
            duration >= 4
              ? '\uE4E3'
              : duration >= 2
                ? '\uE4E4'
                : duration >= 1
                  ? '\uE4E5'
                  : duration >= 0.5
                    ? '\uE4E6'
                    : duration >= 0.25
                      ? '\uE4E7'
                      : '\uE4E8'
          glyph(ctx, rest, x - 10, duration >= 4 ? top + space : middle, rule)
          if (dottedValue) dot(ctx, x + 14, middle - half, 3, rule)
          continue
        }
        const ys = a.notes.map((n) => y(pitch(n)))
        const stemPaint = state.coloredNotes ? canvasPaint(ctx, colors(a), true) : base
        const stemTop = beamY + delta(i)
        if (duration < 4) {
          stroke(
            ctx,
            stemX(a),
            down ? Math.min(...ys) + 2 : Math.max(...ys) - 2,
            stemX(a),
            stemTop,
            stemPaint,
            2,
          )
          if (duration < 1 && !beamed) {
            const code =
              0xe240 + (duration <= 0.125 ? 4 : duration <= 0.25 ? 2 : 0) + (down ? 1 : 0)
            glyph(ctx, String.fromCharCode(code), stemX(a) - 1, stemTop, stemPaint)
          }
        }
        if (beamed && i > 0) {
          const previous = group[i - 1]
          stroke(
            ctx,
            stemX(previous) - 1,
            beamY + delta(i - 1),
            stemX(a) + 1,
            stemTop,
            beamPaint ?? base,
            8,
          )
          for (const [limit, offset] of [
            [0.375, 13],
            [0.1875, 26],
          ]) {
            const l = previous.length <= limit,
              r = a.length <= limit
            if (!l && !r) continue
            const from = l ? 0 : 0.65,
              to = r ? 1 : 0.35
            const dx = stemX(a) - stemX(previous),
              dy = delta(i) - delta(i - 1)
            stroke(
              ctx,
              stemX(previous) + dx * from,
              beamY + delta(i - 1) + dy * from - sign * offset,
              stemX(previous) + dx * to,
              beamY + delta(i - 1) + dy * to - sign * offset,
              beamPaint ?? base,
              7,
            )
          }
        }
        let previousY = -Infinity
        let shifted = false
        for (const note of [...a.notes].sort((a, b) => sign * (b.midiNote - a.midiNote))) {
          const midi = pitch(note)
          const name = getKey(midi, key)
          const ny = y(midi)
          shifted = !shifted && Math.abs(ny - previousY) < space
          previousY = ny
          const nx = x + (shifted ? -sign * headWidth : 0)
          const row = Math.round((ny - top) / half)
          const noteColor = state.coloredNotes
            ? pitchColors[name[0]]
            : state.game && isMissedNote(state.player, note)
              ? rule
              : base
          for (let step = -2; step >= row; step -= 2)
            stroke(
              ctx,
              nx - 16,
              top + half * step,
              nx + 16,
              top + half * step,
              state.coloredNotes ? noteColor : ink,
            )
          for (let step = 10; step <= row; step += 2)
            stroke(
              ctx,
              nx - 16,
              top + half * step,
              nx + 16,
              top + half * step,
              state.coloredNotes ? noteColor : ink,
            )
          const expected = keyInfo.notes.some((step) => step === name[0])
            ? keyInfo.type === 'flat'
              ? 'b'
              : '#'
            : ''
          const actual = name.endsWith('♮')
            ? ''
            : name.endsWith('♭')
              ? 'b'
              : name.endsWith('#')
                ? '#'
                : expected
          if ((accidentalState.get(row) ?? expected) !== actual && !a.continuing) {
            glyph(
              ctx,
              actual === '#'
                ? glyphs.accidentalSharp
                : actual === 'b'
                  ? glyphs.accidentalFlat
                  : glyphs.accidentalNatural,
              nx - 32,
              ny,
              state.coloredNotes ? noteColor : ink,
            )
          }
          accidentalState.set(row, actual)
          const end = beatX(a.beat + a.length) - 16
          if (end > nx + 11) {
            ctx.globalAlpha = held ? 1 : 0.55
            stroke(ctx, nx + 10, ny, end, ny, state.coloredNotes ? noteColor : tint, held ? 6 : 2.5)
            ctx.globalAlpha = 1
          }
          const tie = ties.get(midi)
          if (a.continuing && tie) {
            ctx.beginPath()
            ctx.moveTo(tie.x + 9, tie.y - sign * 9)
            ctx.quadraticCurveTo((tie.x + nx) / 2, ny - sign * 35, nx - 9, ny - sign * 9)
            ctx.strokeStyle = state.coloredNotes ? noteColor : ink
            ctx.lineWidth = 1.5
            ctx.stroke()
          }
          ties.set(midi, { x: nx, y: ny })
          if (
            (held && now - a.beat < 0.4) ||
            (isHitNote(state.player, note) && pressed.has(midi))
          ) {
            ctx.globalAlpha = 0.2
            dot(ctx, nx, ny, 19, tint)
            ctx.globalAlpha = 1
            ctx.lineWidth = 2
            ctx.strokeStyle = tint
            ctx.stroke()
          }
          const hollow = duration >= 2 && state.noteLabels === 'none'
          glyph(
            ctx,
            hollow ? (duration >= 4 ? '\uE0A2' : '\uE0A3') : glyphs.noteheadBlack,
            nx - (duration >= 4 && hollow ? 14 : 11),
            ny,
            noteColor,
          )
          if (dottedValue) dot(ctx, nx + 18, ny - (row % 2 === 0 ? half : 0), 3.2, noteColor)
          if (state.noteLabels !== 'none') {
            ctx.fillStyle = state.coloredNotes
              ? '#100f0f'
              : noteColor === ink
                ? ink === '#100f0f'
                  ? '#fff'
                  : '#100f0f'
                : '#fff'
            ctx.font = 'bold 11px system-ui'
            ctx.textAlign = 'center'
            ctx.fillText(
              state.noteLabels === 'fixed-do' ? getFixedDoNoteFromKey(name[0]) : name[0],
              nx,
              ny + 4,
              18,
            )
          }
        }
      }
    }
  }
}

export function renderSheetVis(state: GivenState, score: HeroScore) {
  const { ctx, height, windowWidth: width, player } = state
  const dark = document.documentElement.dataset.theme === 'dark'
  const paper = dark ? '#100f0f' : '#fffcf0',
    ink = dark ? '#fffcf0' : '#100f0f',
    rule = '#878580'
  ctx.save()
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, width, height)
  if (!height || !width || !score.bars.length) {
    ctx.restore()
    return
  }
  const both = score.sides.length === 2
  const scale = Math.min(1, height / (both ? 405 : 240), width / 360)
  ctx.scale(scale, scale)
  const w = width / scale,
    h = height / scale
  const key = getKeyDetails(state.keySignature)
  const meter =
    score.quarter(state.time) < score.bars[0].end
      ? player.getTimeSignatureForTime(player.getCountdownTimeReference_(0))
      : (state.timeSignature ?? { numerator: 4, denominator: 4 })
  const timeX = Math.max(134, 88 + key.notes.length * space)
  const clip = timeX + 38
  const cursor = Math.max(clip + 17, Math.min(330, w * 0.23))
  const gap = both ? (meter.numerator === 3 ? 196 : staffGeometry.separation * space) : 0
  const start = h * 0.5 - gap / 2 - 34 - (both ? -20 : 25)
  const bottom = start + gap + 68
  const remaining = player.visualCountdown(state.time)
  const countWidth = Math.min(
    remaining * score.spacing,
    ((w - cursor) * 0.56 * remaining) / ((meter.numerator * 4) / meter.denominator),
  )
  const origin = cursor + countWidth - score.quarter(state.time) * score.spacing
  const startX = both ? 1.5 * space : space
  const line = dark ? '#898882' : '#767570'
  for (const [i, side] of score.sides.entries()) {
    const top = start + gap * i
    const lines = state.coloredNotes ? staffStops() : undefined
    if (lines) {
      for (const bar of score.bars) {
        if (origin + bar.end * score.spacing < clip - 200) continue
        if (origin + bar.start * score.spacing > w + 200) break
        for (const group of bar[side])
          for (const a of group) {
            const x = origin + a.beat * score.spacing
            if (x >= clip - 200 && x <= w + 200 && a.notes.length)
              addChord(
                lines,
                x,
                a.notes
                  .map((n) => transposeMidi(n.midiNote, state.transpose))
                  .sort((a, b) => b - a)
                  .map((m) => pitchColors[getKey(m, state.keySignature)[0]]),
              )
          }
      }
    }
    ctx.lineCap = 'round'
    ctx.globalAlpha = lines?.[0].length ? 0.65 : 1
    for (let n = 0; n < 5; n++)
      stroke(
        ctx,
        startX,
        top + n * space,
        w,
        top + n * space,
        lines?.[n].length ? canvasPaint(ctx, lines[n]) : line,
        staffGeometry.line * space,
      )
    ctx.globalAlpha = 1
    ctx.lineCap = 'butt'
    glyph(
      ctx,
      side === 'right' ? glyphs.gClef : glyphs.fClef,
      startX + 6,
      top + (side === 'right' ? 3 : 1) * space,
      ink,
    )
    const rows = key.type === 'sharp' ? [0, 3, -1, 2, 5, 1, 4] : [4, 1, 5, 2, 6, 3, 7]
    key.notes.forEach((_, j) =>
      glyph(
        ctx,
        key.type === 'sharp' ? glyphs.accidentalSharp : glyphs.accidentalFlat,
        startX + 56 + j * space,
        top + (rows[j] + (side === 'left' ? 2 : 0)) * half,
        ink,
      ),
    )
    for (const [j, value] of [meter.numerator, meter.denominator].entries()) {
      const text = String(value)
        .split('')
        .map((n) => String.fromCharCode(0xe080 + Number(n)))
        .join('')
      glyph(ctx, text, timeX + 7, top + (1 + 2 * j) * space, ink)
    }
  }
  if (both) drawBrace(ctx, startX, start, bottom, space, ink)
  stroke(ctx, startX, start, startX, bottom, ink, staffGeometry.opening * space)
  ctx.save()
  ctx.beginPath()
  ctx.rect(clip, 0, w - clip, h)
  ctx.clip()
  for (const bar of score.bars) {
    const x = origin + bar.end * score.spacing - 18
    if (x < clip) continue
    if (origin + bar.start * score.spacing > w) break
    stroke(ctx, x, start, x, bottom, rule, staffGeometry.bar * space)
    const divisions = Math.round(bar.end - bar.start)
    for (let i = 1; i < divisions; i++) {
      const bx = origin + (bar.start + i) * score.spacing
      if (bx > clip) stroke(ctx, bx, start, bx, bottom, dark ? '#575653' : '#cecdc3', 1)
    }
  }
  for (const [index, side] of score.sides.entries())
    staff(state, side, start + gap * index, score, origin, clip, w, ink, rule)
  const fade = ctx.createLinearGradient(clip, 0, clip + 28, 0)
  fade.addColorStop(0, paper)
  fade.addColorStop(1, paper + '00')
  ctx.fillStyle = fade
  ctx.fillRect(clip, 0, 28, h)
  ctx.restore()
  stroke(ctx, cursor, start - 20, cursor, bottom + 20, ink, 1.2)
  for (const [y, d] of [
    [start - 17, -1],
    [bottom + 17, 1],
  ]) {
    ctx.fillStyle = ink
    ctx.beginPath()
    ctx.moveTo(cursor, y)
    ctx.lineTo(cursor - 8, y + 14 * d)
    ctx.lineTo(cursor + 8, y + 14 * d)
    ctx.fill()
  }
  // Show live MIDI input even before a matching attack reaches the cursor.
  for (const midi of midiState.getPressedNotes().keys()) {
    const side = both ? (midi < 60 ? 'left' : 'right') : score.sides[0]
    const clef = side === 'left' ? 'bass' : 'treble'
    const y = start + gap * score.sides.indexOf(side) + position(midi, clef, state.keySignature)
    const name = getKey(midi, state.keySignature)
    const color = state.coloredNotes ? pitchColors[name[0]] : handColor[side]
    glyph(ctx, glyphs.noteheadBlack, cursor - 11, y, color)
  }
  ctx.restore()
}
