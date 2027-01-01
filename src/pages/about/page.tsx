import { AppBar, MarketingFooter, Sizer } from '@/components'
import React, { PropsWithChildren } from 'react'
import { Link, LinkProps } from 'react-router'
import manifest from './../../manifest.json'
import type { SongMetadata } from './../../types'
import { Article } from './components'
import { slugify } from './utils'

function SidebarLink({ children }: PropsWithChildren<{ children: string }>) {
  return (
    <a className="hover:text-purple-hover" href={`#${slugify(children)}`}>
      {children}
    </a>
  )
}

export default function AboutPage() {
  return (
    <div className="site-surface relative">
      <title>About</title>
      <AppBar />
      <div className="min-h-screen">
        <div className="mx-auto flex max-w-[1140px]">
          <div className="sticky top-0 hidden max-h-screen w-72 px-8 py-24 md:block">
            <section className="mx-auto flex flex-col">
              <h2 className="text-3xl font-black">About</h2>
              <p className="mt-3 text-sm text-gray-400">
                What Sightread does and how to get started.
              </p>
              <Sizer height={32} />
              <ul className="flex flex-col gap-3 text-sm whitespace-nowrap">
                <li>
                  <SidebarLink>What</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Getting started</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Importing music</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Keyboard shortcuts</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Compatibility</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Feedback</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Keyboard recommendations</SidebarLink>
                </li>
                <li>
                  <SidebarLink>Attributions</SidebarLink>
                </li>
              </ul>
            </section>
          </div>
          <div className="mx-auto my-8 min-w-0 flex-1 p-8 text-base">
            <div className="mx-auto flex max-w-prose flex-col gap-12">
              <WhatSection />
              <GettingStarted />
              <MusicSelectionSection />
              <ShortcutsSection />
              <BrowserCompatibilitySection />
              <FeedbackSection />
              <ProductRecommendations />
              <AttributionsSection />
            </div>
          </div>
        </div>
      </div>
      <MarketingFooter />
    </div>
  )
}

function WhatSection() {
  return (
    <Article header="What" first="Sightread helps you learn piano at your own pace.">
      <p>
        Choose a piece in the <AboutLink to="/library">Library</AboutLink> or open{' '}
        <AboutLink to="/jam">Free play</AboutLink> to play and record without a score.
      </p>
      <h2 className="font-bold">Modes</h2>
      <p>
        <strong>Score</strong> displays sheet music in pages. A cursor follows your playing. Select
        a bar to start there.
      </p>
      <p>
        <strong>Sheet hero</strong> scrolls notation toward the keyboard. Switch on Wait to hold the
        music until you play the next note.
      </p>
      <p>
        <strong>Piano roll</strong> shows which keys to play using falling bars. The length of each
        bar indicates how long to hold the key.
      </p>
    </Article>
  )
}
function GettingStarted() {
  return (
    <Article header="Getting started" first="Plug in a keyboard. Start slow. Gradually speed up.">
      <p>
        When initially learning a song, we recommend learning left and right hands separately. You
        should also take advantage of the BPM modifier to slow down a song by at least 50%. It is
        significantly more helpful to hit the right notes with good form and slowly build up speed
        than to frantically practice at full speed and build bad habits. This is especially true
        when combining hands.
      </p>
      <p>
        If you connect a MIDI keyboard, you can enable <span className="italic">Wait</span> mode –
        the song will wait for you to hit the right key before progressing.
      </p>
      <p>
        Sightread works best in conjunction with a Piano teacher. Falling notes will allow you to
        have more fun with less experience, but it is no replacement for formal education. Learning
        music theory will help you get a more holistic music experience than learning solely
        learning how to play songs.
      </p>
    </Article>
  )
}

function MusicSelectionSection() {
  return (
    <Article header="Importing music">
      <p>
        Open <AboutLink to="/library/files">My files</AboutLink> and choose Import. Select Music
        files for MIDI, MusicXML, MXL, ABC or LilyPond scores. In browsers with folder access,
        select Folder to link a local directory.
      </p>
      <p>
        For a LilyPond project with multiple files, use the{' '}
        <AboutLink to="/lilypond-to-musicxml">MusicXML converter</AboutLink>. Keep a backup of your
        scores. Clearing this browser’s site data removes imported copies and practice progress.
      </p>
    </Article>
  )
}
function BrowserCompatibilitySection() {
  return (
    <Article header="Compatibility">
      <p>
        For a piano keyboard, use a browser with Web MIDI support. Connect the keyboard, open MIDI
        devices, allow access and select the input. In Free play you can also use the Z and Q rows
        of a computer keyboard.
      </p>
    </Article>
  )
}
function ShortcutsSection() {
  return (
    <Article header="Keyboard shortcuts">
      <dl>
        {[
          ['Space', 'Play or pause'],
          ['− / +', 'Adjust tempo'],
          ['[ / ]', 'Toggle left or right hand'],
          ['P', 'Toggle loop'],
          ['Semicolon', 'Toggle Wait'],
          ['Shift + comma / period', 'Previous or next bar'],
          ['F', 'Toggle full screen'],
          ['/', 'Show session stats in the player or focus search in the Library'],
        ].map(([key, action]) => (
          <div className="flex justify-between gap-4 border-b border-white/5 py-2" key={key}>
            <dt>
              <kbd>{key}</kbd>
            </dt>
            <dd className="text-right">{action}</dd>
          </div>
        ))}
      </dl>
    </Article>
  )
}
function FeedbackSection() {
  return (
    <Article header="Feedback">
      <p>
        Found a bug or have a feature request? Please file an issue on{' '}
        <AboutLink to="https://github.com/sightread/sightread/issues">GitHub</AboutLink> or send an{' '}
        <AboutLink to="mailto:sightreadllc@gmail.com">email</AboutLink>.
      </p>
    </Article>
  )
}

function ProductRecommendations() {
  return (
    <Article
      header="Keyboard recommendations"
      first="Looking for a Sightread-compatible keyboard? We've got you covered."
    >
      <p>
        Sightread needs a keyboard with MIDI-out, usually via USB or Bluetooth. We recommend opting
        for USB connection because Sightread is latency-sensitive.
      </p>

      <ol className="ml-8 list-disc">
        <li>
          <b>Beginner:</b> The{' '}
          <AboutLink to="https://www.amazon.com/Casio-61-Key-Portable-Keyboard-LK-S250/dp/B07WK7F7BF?ref_=ast_sto_dp&amp;th=1&_encoding=UTF8&tag=sightread-20&linkCode=ur2&linkId=19d0e41a202a32254091e6bafcae1b13&camp=1789&creative=9325">
            Casio Casiotone LK-S250
          </AboutLink>{' '}
          has 66 light-up keys which can aid learning.
        </li>
        <li>
          <b>Intermediate:</b> The{' '}
          <AboutLink to="https://www.amazon.com/Roland-keys-Digital-Piano-GO-88P/dp/B07M9WFSTK?th=1&_encoding=UTF8&tag=sightread-20&linkCode=ur2&linkId=1318072a32a3ea63d98c4567c2ed3098&camp=1789&creative=9325">
            Roland GO:Piano
          </AboutLink>{' '}
          has a full range of 88 keys with both Bluetooth and USB connections. It has excellent
          sound quality and is the keyboard we use ourselves.
        </li>
      </ol>

      <p>
        These are affiliate links, so we earn from purchases. This is our only form of monetization.
        We are actively exploring sustainable ways to support continued development.
      </p>
    </Article>
  )
}

function AttributionsSection() {
  const sortedSongs = (manifest as SongMetadata[])
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title))

  function MutedLink({ children, ...props }: PropsWithChildren<LinkProps>) {
    return (
      <Link
        {...props}
        className="cursor-pointer text-gray-400 underline-offset-4 hover:text-gray-200 hover:underline"
        target="_blank"
        rel="noopener noreferrer"
      >
        {children}
      </Link>
    )
  }

  return (
    <Article header="Attributions">
      <p>
        Some of the sheet music and arrangements featured on this site are based on scores shared
        through <AboutLink to="https://musescore.com">MuseScore</AboutLink> under Creative Commons
        licenses.
      </p>
      <p>
        We are grateful to the contributors. Below are links back to MuseScore and their respective
        copyrights. No modifications were made to the original arrangements.
      </p>
      <ul className="list-disc pl-6">
        {sortedSongs.map((song) => (
          <li key={song.id} className="mb-2">
            <div className="font-semibold">{song.title}:</div>
            <div className="ml-2 flex flex-wrap gap-2">
              {song.url && <MutedLink to={song.url}>[source]</MutedLink>}
              {song.license && <MutedLink to={song.license}>[license]</MutedLink>}
            </div>
          </li>
        ))}
      </ul>
    </Article>
  )
}

function AboutLink({ children, ...props }: PropsWithChildren<LinkProps>) {
  return (
    <Link {...props} className="text-purple-primary hover:text-purple-hover">
      {children}
    </Link>
  )
}
