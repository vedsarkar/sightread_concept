import { Link } from 'react-router'

export function MarketingFooter() {
  return (
    <footer className="border-t border-[var(--rule)] bg-[var(--wash)] text-xs text-gray-400">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-4 px-8 py-5">
        <span className="mr-auto">
          © {new Date().getFullYear()} Sightread Studio, LLC. All rights reserved.
        </span>
        <Link to="/updates">Updates</Link>
        <Link to="/about">About</Link>
        <a href="https://github.com/sightread/sightread">GitHub</a>
        <a href="https://discord.gg/bJaf8qZbxy">Discord</a>
        <a href="https://www.youtube.com/channel/UCGf2AlCRD3ZCc8ahkqBMtqA">YouTube</a>
      </div>
    </footer>
  )
}
