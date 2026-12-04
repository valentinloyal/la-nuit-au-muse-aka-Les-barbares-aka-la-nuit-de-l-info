import { useEffect } from 'react'
import { useExternalFonts } from '../../lib/fontPreference'

export function ExternalFonts() {
  const enabled = useExternalFonts()

  useEffect(() => {
    if (!enabled) return
    const stylesheet = document.createElement('link')
    stylesheet.rel = 'stylesheet'
    stylesheet.href = 'https://fonts.googleapis.com/css2?family=Lora:wght@400;500&family=Poppins:wght@600;800&display=swap'
    document.head.append(stylesheet)
    return () => stylesheet.remove()
  }, [enabled])

  return null
}
