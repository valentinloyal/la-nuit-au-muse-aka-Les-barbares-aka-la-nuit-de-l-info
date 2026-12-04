export interface TeamMemberSocials {
  github?: string | null
  linkedin?: string | null
  email?: string | null
  website?: string | null
}

export interface TeamMember {
  id: string
  firstName?: string | null
  lastName?: string | null
  role?: string | null
  avatar?: string | null
  socials?: TeamMemberSocials | null
}

export interface TeamConfig {
  name: string
  school: string
  event: string
  introduction?: string
  groupPhoto?: string
  members: TeamMember[]
}
