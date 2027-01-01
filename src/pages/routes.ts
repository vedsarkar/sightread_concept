import { index, prefix, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  index('./home/page.tsx'),
  route('lilypond-to-musicxml', './converter.tsx'),
  route('updates/:article?', './updates.tsx'),
  route('about', './about/page.tsx'),
  route('freeplay', './freeplay/redirect.tsx'),
  route('jam/:code?', './freeplay/page.tsx'),
  route('song', './play/song.tsx'),
  route('play', './play/page.tsx'),
  route('library/*', './library/page.tsx'),
  route('songs', './library/redirect.tsx'),
  ...prefix('training', [
    route('phrases', './training/phrases/page.tsx'),
    route('speed', './training/speed/page.tsx'),
  ]),
] satisfies RouteConfig
