import { useContext } from 'react'
import type { AnchorHTMLAttributes } from 'react'

import { NavigationContext } from './navigationContext'

export function Link({ href = '/', children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  const navigate = useContext(NavigationContext)
  return (
    <a {...props} href={href} onClick={(event) => {
      if (navigate && event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
        event.preventDefault()
        navigate(href)
      }
    }}>{children}</a>
  )
}
