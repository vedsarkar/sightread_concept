import { AppBar } from '@/components'
import { Link, useParams } from 'react-router'

const articles = [
  {
    id: 'sheet-hero',
    title: 'Practice with Sheet Hero',
    body: 'Choose Sheet Hero in the player to read a scrolling staff. Switch on Wait mode to pause at each note until you play it. Use the left and right bracket keys to work on each hand separately.',
    action: 'Choose a piece',
    to: '/library',
  },
  {
    id: 'bigger-library',
    title: 'Explore the library',
    body: 'Filter by level, composer, style or length. Use My files to add your own scores. The browser stores imported files on this device, so keep the originals if you clear site data or move to another computer.',
    action: 'My files',
    to: '/library/files',
  },
  {
    id: 'lilypond-support',
    title: 'Bring LilyPond scores to the piano',
    body: 'Choose a standalone LilyPond file or paste its source into the converter. Download a MusicXML file for each score or save it to your library. Check complex rhythms, ties and markings against the original before practice.',
    action: 'Open converter',
    to: '/lilypond-to-musicxml',
  },
  {
    id: 'becoming-an-app',
    title: 'Sightread is becoming an app',
    body: 'Open Sightread in a browser that supports installing web apps. Use the install action in the address bar or browser menu. The app opens in its own window and uses the library saved in that browser profile.',
    action: 'Browse the library',
    to: '/library',
  },
]
export default function Updates() {
  const { article } = useParams()
  const visible = articles.filter((item) => !article || item.id === article)
  return (
    <div className="site-surface min-h-screen bg-[#101115] text-zinc-100">
      <AppBar />
      <title>Updates | Sightread</title>
      <main className="mx-auto max-w-3xl px-6 py-14">
        {article ? (
          <Link to="/updates" className="text-violet-300">
            ← All updates
          </Link>
        ) : (
          <>
            <h1 className="text-5xl font-black tracking-tight">Updates</h1>
            <p className="mt-4 mb-10 text-lg text-zinc-400">
              Occasional notes about what we’re building and why.
            </p>
          </>
        )}
        {!visible.length && <h1>Page not found</h1>}
        {visible.map((item) => (
          <article key={item.id} className="border-t border-white/5 py-8">
            <h2 className="text-2xl font-bold tracking-tight">
              <Link to={'/updates/' + item.id}>{item.title}</Link>
            </h2>
            <p className="my-4 leading-7 text-zinc-300">{item.body}</p>
            <Link to={item.to} className="text-violet-300">
              {item.action} →
            </Link>
            <a
              className="ml-6 text-zinc-400 underline"
              href={'https://sightread.dev/updates/' + item.id}
              target="_blank"
              rel="noreferrer"
            >
              Original announcement
            </a>
          </article>
        ))}
      </main>
    </div>
  )
}
