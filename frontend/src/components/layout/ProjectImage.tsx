import { useState } from 'react'
import type { ReactNode } from 'react'
import { imageUrl } from '../../lib/siteLinks'

export function ProjectImage({ source, alt, className, fallback = null }: {
  source?: string | null
  alt: string
  className?: string
  fallback?: ReactNode
}) {
  const url = imageUrl(source)
  const [failedUrl, setFailedUrl] = useState<string>()
  if (!url || url === failedUrl) return fallback
  return <img className={className} src={url} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer"
    onError={() => setFailedUrl(url)} />
}
