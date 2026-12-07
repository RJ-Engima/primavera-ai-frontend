import {
  BarChart3,
  BookOpen,
  Database,
  LogIn,
  LogOut,
  MessageSquare,
  Plus,
  Settings,
  ShieldCheck,
  Terminal,
  Trash2,
} from 'lucide-react'
import type { AuthSessionState, ConversationSummary, RuntimeStatus } from '@/lib/api'
import { cn } from '@/lib/utils'

export type NavSection = 'chat' | 'registry' | 'docs' | 'traces' | 'connections'

interface SidebarProps {
  activeSection: NavSection
  onSelectSection: (section: NavSection) => void
  onNewChat: () => void
  conversations: ConversationSummary[]
  activeConversationId: string | null
  onSelectConversation: (id: string) => void
  onDeleteConversation: (id: string) => void
  status: RuntimeStatus | null
  operationCount: number
  authSession: AuthSessionState | null
  onOpenLogin: () => void
  onLogout: () => void
}

const NAV_ITEMS: Array<{
  id: NavSection
  label: string
  icon: typeof MessageSquare
  badge?: (props: SidebarProps) => string | undefined
}> = [
  { id: 'chat', label: 'AI Workspace', icon: MessageSquare },
  {
    id: 'registry',
    label: 'API Registry',
    icon: Database,
    badge: (p) => (p.operationCount > 0 ? String(p.operationCount) : undefined),
  },
  { id: 'docs', label: 'API Documentation', icon: BookOpen },
  { id: 'traces', label: 'Traces & Metrics', icon: BarChart3 },
  { id: 'connections', label: 'API Connections', icon: Settings },
]

export function Sidebar(props: SidebarProps) {
  const {
    activeSection,
    onSelectSection,
    onNewChat,
    conversations,
    activeConversationId,
    onSelectConversation,
    onDeleteConversation,
    status,
    authSession,
    onOpenLogin,
    onLogout,
  } = props

  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-r border-white/8 bg-zinc-950/95">
      {/* Brand header */}
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md border border-white/12 bg-zinc-900 text-emerald-400">
            <Terminal className="h-3.5 w-3.5" />
          </div>
          <div>
            <div className="text-[13px] font-medium tracking-tight text-zinc-100">
              Primavera AI
            </div>
            <div className="text-[11px] text-zinc-500">Dynamic API Engine</div>
          </div>
        </div>
      </div>

      {/* New conversation CTA */}
      <div className="p-3">
        <button
          type="button"
          onClick={onNewChat}
          className="flex w-full items-center justify-between rounded-lg border border-white/10 bg-zinc-900/80 px-3 py-2 text-[12.5px] font-medium text-zinc-200 transition-all duration-150 hover:border-white/20 hover:bg-zinc-900 active:scale-[0.99]"
        >
          <span className="flex items-center gap-2">
            <Plus className="h-3.5 w-3.5 text-zinc-400" />
            New conversation
          </span>
          <kbd className="rounded border border-white/10 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Primary navigation */}
      <nav aria-label="Primary" className="space-y-0.5 px-2">
        <div className="px-2 pb-1 pt-1 text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
          Workspace
        </div>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activeSection === item.id
          const badge = item.badge?.(props)
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectSection(item.id)}
              className={cn(
                'group flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] transition-all duration-150',
                active
                  ? 'bg-white/8 text-zinc-100 font-medium'
                  : 'text-zinc-400 hover:bg-white/4 hover:text-zinc-200',
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon
                  className={cn(
                    'h-4 w-4 transition-colors',
                    active ? 'text-emerald-400' : 'text-zinc-500 group-hover:text-zinc-300',
                  )}
                />
                {item.label}
              </span>
              {badge ? (
                <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-400">
                  {badge}
                </span>
              ) : null}
            </button>
          )
        })}
      </nav>

      {/* Conversation History */}
      <div className="mt-5 flex-1 overflow-y-auto px-2">
        <div className="px-2 pb-1.5 text-[10px] font-medium tracking-wider text-zinc-500 uppercase">
          Recent Sessions
        </div>
        {conversations.length === 0 ? (
          <div className="mx-1 rounded-md border border-dashed border-white/8 px-3 py-3 text-[12px] text-zinc-500">
            Start a chat to save discovery sessions here.
          </div>
        ) : (
          <div className="space-y-0.5">
            {conversations.map((conv) => {
              const selected = activeSection === 'chat' && activeConversationId === conv.id
              return (
                <div
                  key={conv.id}
                  className={cn(
                    'group flex items-center justify-between gap-1 rounded-md px-2.5 py-1.5 text-[12px] transition-colors',
                    selected
                      ? 'bg-white/8 text-zinc-100'
                      : 'text-zinc-400 hover:bg-white/4 hover:text-zinc-200',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectConversation(conv.id)}
                    className="min-w-0 flex-1 truncate text-left"
                    title={conv.title}
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conv.id)}
                    aria-label={`Delete ${conv.title}`}
                    className="hidden rounded p-0.5 text-zinc-500 hover:bg-white/8 hover:text-rose-400 group-hover:inline-flex"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* P6 Auth & Runtime Mode Footer */}
      <div className="space-y-2 border-t border-white/8 p-3">
        <div className="rounded-lg border border-white/8 bg-zinc-900/50 p-2.5">
          <div className="flex items-center justify-between gap-2 text-[11.5px]">
            <span className="flex min-w-0 items-center gap-1.5 font-medium text-zinc-200">
              <ShieldCheck
                className={cn(
                  'h-3.5 w-3.5 shrink-0',
                  authSession?.authenticated ? 'text-emerald-400' : 'text-amber-400',
                )}
              />
              <span className="truncate">
                {authSession?.authenticated
                  ? authSession.username ?? 'P6 User'
                  : 'Mock Guest'}
              </span>
            </span>
            {authSession?.authenticated ? (
              <button
                type="button"
                onClick={onLogout}
                title="Sign out of Primavera P6"
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] text-zinc-400 transition-colors hover:bg-white/8 hover:text-zinc-100"
              >
                <LogOut className="h-3 w-3" />
                Sign out
              </button>
            ) : (
              <button
                type="button"
                onClick={onOpenLogin}
                title="Sign in with Primavera P6 for Live mode"
                className="inline-flex shrink-0 items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10.5px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25"
              >
                <LogIn className="h-3 w-3" />
                Sign in
              </button>
            )}
          </div>
          <div className="mt-1 flex items-center justify-between font-mono text-[10.5px] text-zinc-500">
            <span className="truncate">
              {authSession?.authenticated
                ? `DB: ${authSession.database_name || 'default'}`
                : 'Simulated responses only'}
            </span>
            <span
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                status?.database_connected ? 'bg-emerald-400' : 'bg-rose-400',
              )}
              title={status?.database_connected ? 'PostgreSQL connected' : 'DB disconnected'}
            />
          </div>
        </div>
      </div>
    </aside>
  )
}
