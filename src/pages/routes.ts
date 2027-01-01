import { index, prefix, route, type RouteConfig } from '@react-router/dev/routes'

export default [
  index('./home/page.tsx'),
  route('about', './about/page.tsx'),
  route('freeplay', './freeplay/page.tsx'),
  route('play', './play/page.tsx'),
  route('library', './library/page.tsx'),
  route('songs', './library/redirect.tsx'),
  ...prefix('training', [
    route('phrases', './training/phrases/page.tsx'),
    route('phrases', './training/speed/page.tsx'),
  ]),
] satisfies RouteConfig
