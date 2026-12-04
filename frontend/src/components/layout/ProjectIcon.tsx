import type { ReactNode } from 'react'

const shapes: Record<string, ReactNode> = {
  up: <path d="M12 19V5m-6 6 6-6 6 6" />,
  arrow: <path d="M4 12h15m-6-6 6 6-6 6" />,
  external: <path d="M13 5h6v6m0-6-9 9m7-1v6H5V7h6" />,
  github: <><path d="M8 21c-3 1-3-1-4-1.6m8 2.6v-3c0-1 .4-1.6 1-2-4 .5-7-1.5-7-5 0-1.6.6-2.7 1.5-3.5-.3-1 0-2.5.5-3.5 1.4 0 2.5.7 3.2 1.3a11 11 0 0 1 5.6 0C17.5 5.7 18.6 5 20 5c.5 1 .8 2.5.5 3.5.9.8 1.5 1.9 1.5 3.5 0 3.5-3 5.5-7 5 .6.4 1 1 1 2v3" transform="translate(-1 -2)" /></>,
  linkedin: <><path d="M4 9v11m6 0V9m0 4c0-4 9-5 9 1v6" /><circle cx="4" cy="5" r="1" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  web: <><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><path d="M3 12h18" /></>,
  person: <><circle cx="12" cy="8" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>,
}

export function ProjectIcon({ name }: { name: keyof typeof shapes }) {
  return <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="20" height="20"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{shapes[name]}</svg>
}
