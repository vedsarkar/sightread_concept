import { AppBar, MarketingFooter } from '@/components'
import manifest from '@/manifest.json'
import { ArrowRight, FileMusic, KeyboardMusic, Repeat2 } from 'lucide-react'
import { Link } from 'react-router'
import { LEVELS } from '../library/levels'
import { FeaturedSongsPreview } from './FeaturedSongsPreview'

export default function Home() {
  return (
    <div className="site-surface min-h-screen bg-[#101115] text-zinc-100">
      <AppBar />
      <main className="mx-auto max-w-7xl px-5 py-12 md:px-10 lg:py-20">
        <div className="grid items-center gap-10 lg:grid-cols-[2fr_3fr]">
          <section>
            <h1 className="text-5xl font-semibold tracking-tight text-balance lg:text-6xl">
              Practice piano with sheet music.
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-zinc-300">
              Follow the score, slow down a difficult passage or practice one hand at a time.
              Connect a MIDI keyboard for feedback as you play.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-6">
              <Link
                className="inline-flex items-center gap-3 rounded-xl bg-violet-600 px-5 py-3 font-semibold text-white hover:bg-violet-500"
                to="/library"
              >
                See Library <ArrowRight size={18} />
              </Link>
              <Link className="text-zinc-300 hover:text-white" to="/jam">
                Or just play freely
              </Link>
            </div>
          </section>
          <FeaturedSongsPreview />
        </div>
        <section className="my-16 border-y border-white/10 py-10">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-semibold">Built-in library</h2>
            <Link className="text-violet-300" to="/library">
              {manifest.length} pieces
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {LEVELS.map(({ id, label }, i) => {
              const items = manifest.filter((item) => item.level === id)
              return (
                <Link
                  key={id}
                  to={'/library/levels/' + id}
                  className="rounded-xl border border-white/10 bg-[#1b1c22] p-4 hover:border-violet-400"
                >
                  <div className="mb-4 flex items-end gap-1">
                    {LEVELS.map((l, j) => (
                      <span
                        key={l.id}
                        className={
                          j <= i ? 'w-1.5 rounded-sm bg-violet-400' : 'w-1.5 rounded-sm bg-white/10'
                        }
                        style={{ height: 8 + 4 * j }}
                      />
                    ))}
                  </div>
                  <h3 className="font-medium">{label}</h3>
                  <p className="mt-1 text-sm text-zinc-400">
                    {items.length} {items.length === 1 ? 'piece' : 'pieces'}
                  </p>
                </Link>
              )
            })}
          </div>
        </section>
        <section className="grid gap-8 md:grid-cols-3">
          <div>
            <FileMusic className="mb-4 text-violet-400" />
            <h2 className="text-xl font-semibold">Bring your own scores</h2>
            <p className="my-3 text-zinc-400">
              Import MIDI, MusicXML, MXL, ABC and LilyPond files in your browser.
            </p>
            <Link className="text-violet-300" to="/library/files">
              My files →
            </Link>
          </div>
          <div>
            <Repeat2 className="mb-4 text-violet-400" />
            <h2 className="text-xl font-semibold">Practice a passage</h2>
            <p className="my-3 text-zinc-400">
              Loop a few bars and compare your accuracy across attempts.
            </p>
            <Link className="text-violet-300" to="/play?source=builtin&id=ode-to-joy&mode=practice">
              Try practice mode →
            </Link>
          </div>
          <div>
            <KeyboardMusic className="mb-4 text-violet-400" />
            <h2 className="text-xl font-semibold">Play together</h2>
            <p className="my-3 text-zinc-400">
              Choose an instrument, play solo or invite another pianist to a jam.
            </p>
            <Link className="text-violet-300" to="/jam">
              Free play →
            </Link>
          </div>
        </section>
      </main>
      <MarketingFooter />
    </div>
  )
}
