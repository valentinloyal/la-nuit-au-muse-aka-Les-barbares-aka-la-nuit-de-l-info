import { ProjectImage } from '../components/layout/ProjectImage'
import { TeamMemberCard } from '../components/team/TeamMemberCard'
import teamData from '../data/team.json'
import { SalonLayout } from '../salon/SalonLayout'
import type { TeamConfig } from '../types/team'
import './project.css'

export default function TeamPage({ team = teamData }: { team?: TeamConfig }) {
  const count = team.members.length
  return (
    <SalonLayout back={{ href: '/', label: 'Retour au musée' }} title="Notre équipe"
      eyebrow={team.event} intro={<p>{team.name} · {team.school}</p>}
      aside={<p className="project-chip">{count} membre{count !== 1 ? 's' : ''}</p>}>
      <ul className="team-grid">
        {team.members.map((member, index) => (
          <li key={member.id} style={{ animationDelay: `${Math.min(index, 5) * 55}ms` }}><TeamMemberCard member={member} /></li>
        ))}
      </ul>
      {team.introduction && (
        <section className="project-card team-story">
          <div><h2>Les Barbares</h2><p>{team.introduction}</p></div>
          <ProjectImage source={team.groupPhoto} alt="Photo de groupe de l’équipe" />
        </section>
      )}
    </SalonLayout>
  )
}
