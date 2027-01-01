import { redirect } from 'react-router'

export function clientLoader() {
  return redirect('/library')
}

export default function SongsRedirect() {
  return null
}
