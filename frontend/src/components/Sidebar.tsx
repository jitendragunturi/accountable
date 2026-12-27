import { createLucideIcon, LayoutDashboard, Users } from 'lucide-react'
import { NavLink } from 'react-router'

// Three icons drawn as in the mockup, which Lucide's own don't match
const Organization = createLucideIcon('organization', [
  ['rect', { x: '5', y: '3', width: '14', height: '18', rx: '2', key: 'walls' }],
  ['path', { d: 'M9 8h.01M15 8h.01M9 12h.01M15 12h.01M10 21v-4h4v4', key: 'windows' }],
])
const Deal = createLucideIcon('deal', [
  ['rect', { x: '3', y: '7', width: '18', height: '13', rx: '2', key: 'case' }],
  ['path', { d: 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18', key: 'handle' }],
])
const Board = createLucideIcon('board', [
  ['rect', { x: '3', y: '4', width: '5', height: '16', rx: '1', key: 'first' }],
  ['rect', { x: '10', y: '4', width: '5', height: '11', rx: '1', key: 'second' }],
  ['rect', { x: '17', y: '4', width: '4', height: '7', rx: '1', key: 'third' }],
])

const sections = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', icon: Organization },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/deals', label: 'Deals', icon: Deal },
  { to: '/pipeline', label: 'Pipeline', icon: Board },
]

export function Sidebar() {
  return (
    <aside className="bg-ink text-mist px-3.5">
      <div className="sticky top-0 flex h-screen flex-col py-[30px]">
        <div className="px-3 pb-7 text-[22px] font-bold tracking-[-0.03em] text-white">
          Accountable
        </div>
        <nav aria-label="Sections" className="flex flex-col gap-1">
          {sections.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-[10px] px-3 py-[11px] ${
                  isActive
                    ? 'bg-green text-ink font-semibold'
                    : 'hover:bg-sidebar-hover font-medium'
                }`
              }
            >
              <Icon size={18} strokeWidth={1.8} aria-hidden />
              {label}
            </NavLink>
          ))}
        </nav>
        <p className="mt-auto px-3 font-serif text-[21px] leading-[1.15] italic">
          Every customer, in one place
        </p>
      </div>
    </aside>
  )
}
