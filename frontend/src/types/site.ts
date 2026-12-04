export interface SiteConfig {
  name: string
  description: string
  year: number
  school: string
  version?: string
  event: { name: string; url: string }
  links: { github?: string; contactEmail?: string; sonarcloud?: string }
  credits: { signature: string }
  legal: {
    publisher?: string; publicationDirector?: string; hosting?: string; controller?: string; lawfulBasis?: string;
    dataRecipients?: string; transfers?: string; retention?: string; rightsContact?: string;
  }
}

export const infoRoutes = ['/legal', '/privacy', '/cookies', '/accessibility', '/terms', '/contact', '/credits', '/acknowledgements'] as const
export type InfoRoute = (typeof infoRoutes)[number]
