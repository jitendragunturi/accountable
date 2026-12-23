import { Briefcase, Building2, LayoutDashboard, SquareKanban, Users } from 'lucide-react'
import { NavLink } from 'react-router'

const sections = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/deals', label: 'Deals', icon: Briefcase },
  { to: '/pipeline', label: 'Pipeline', icon: SquareKanban },
]

export function Sidebar() {
  return (
    <aside className="bg-ink text-mist px-3.5">
      <div className="sticky top-0 flex h-screen flex-col py-7">
        <div className="px-3 pb-7 text-[22px] font-bold tracking-[-0.03em] text-white">Accountable</div>
        <nav aria-label="Sections" className="flex flex-col gap-1">
          {sections.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3 py-2.5 ${
                  isActive ? 'bg-green text-ink font-semibold' : 'hover:bg-sidebar-hover font-medium'
                }`
              }
            >
              <Icon size={18} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-3 font-serif text-[21px] leading-tight italic">Every customer, in one place</p>
      </div>
    </aside>
  )
}
