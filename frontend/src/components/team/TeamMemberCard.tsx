import { safeUrl } from '../../collection/eventLinks'
import { emailUrl } from '../../lib/siteLinks'
import type { TeamMember, TeamMemberSocials } from '../../types/team'
import { ProjectIcon } from '../layout/ProjectIcon'
import { ProjectImage } from '../layout/ProjectImage'

function TeamSocialLinks({ socials, member }: { socials?: TeamMemberSocials | null; member: string }) {
  const links = [
    { icon: 'github', label: 'GitHub', href: safeUrl(socials?.github) },
    { icon: 'linkedin', label: 'LinkedIn', href: safeUrl(socials?.linkedin) },
    { icon: 'mail', label: 'Email', href: emailUrl(socials?.email) },
    { icon: 'web', label: 'Site personnel', href: safeUrl(socials?.website) },
  ].filter(({ href }) => href)

  if (!links.length) return null
  return (
    <ul className="team-socials" aria-label="Réseaux et contact">
      {links.map(({ icon, label, href }) => (
        <li key={icon}>
          <a className="project-icon-link" href={href} aria-label={`${label} · ${member}`}
            target={icon === 'mail' ? undefined : '_blank'} rel={icon === 'mail' ? undefined : 'noopener noreferrer'}>
            <ProjectIcon name={icon} />
          </a>
        </li>
      ))}
    </ul>
  )
}

export function TeamMemberCard({ member }: { member: TeamMember }) {
  const names = [member.firstName, member.lastName].map((name) => name?.trim()).filter(Boolean)
  const name = names.join(' ') || 'Nom à renseigner'
  const initials = names.map((part) => Array.from(part ?? '')[0]).join('').toLocaleUpperCase('fr')
  const role = member.role?.trim()

  return (
    <article className="project-card team-card">
      <div className="team-avatar">
        <ProjectImage source={member.avatar} alt={`Portrait de ${name}`}
          fallback={<span aria-hidden="true">{initials || <ProjectIcon name="person" />}</span>} />
      </div>
      <h2>{name}</h2>
      {role && <p className="project-chip">{role}</p>}
      <TeamSocialLinks socials={member.socials} member={name} />
    </article>
  )
}
