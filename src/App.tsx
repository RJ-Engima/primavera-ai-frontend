import { startTransition, useEffect, useState, ViewTransition } from 'react'
import { PrimaveraLoginScreen } from '@/components/auth/PrimaveraLoginScreen'
import { ChatWorkspace } from '@/components/chat/ChatWorkspace'
import { ApiDocumentationView } from '@/components/docs/ApiDocumentationView'
import { Sidebar, type NavSection } from '@/components/layout/Sidebar'
import { ApiRegistryView } from '@/components/registry/ApiRegistryView'
import { ConnectionsView } from '@/components/settings/ConnectionsView'
import { TracesMetricsView } from '@/components/traces/TracesMetricsView'
import {
  api,
  type AuthSessionState,
  type ConversationSummary,
  type RuntimeStatus,
} from '@/lib/api'

interface AppRoute {
  section: NavSection
  conversationId: string | null
}

function parseRoute(pathname: string): AppRoute {
  const clean = pathname.replace(/\/+$/, '') || '/'
  if (clean === '/registry') return { section: 'registry', conversationId: null }
  if (clean === '/docs') return { section: 'docs', conversationId: null }
  if (clean === '/traces') return { section: 'traces', conversationId: null }
  if (clean === '/connections') return { section: 'connections', conversationId: null }
  if (clean.startsWith('/chat/')) {
    const id = decodeURIComponent(clean.slice('/chat/'.length)).trim()
    if (id) return { section: 'chat', conversationId: id }
  }
  return { section: 'chat', conversationId: null }
}

function routeToPath(section: NavSection, conversationId: string | null): string {
  if (section === 'registry') return '/registry'
  if (section === 'docs') return '/docs'
  if (section === 'traces') return '/traces'
  if (section === 'connections') return '/connections'
  return conversationId ? `/chat/${encodeURIComponent(conversationId)}` : '/'
}

export function App() {
  const [route, setRoute] = useState<AppRoute>(() => parseRoute(window.location.pathname))
  const [authSession, setAuthSession] = useState<AuthSessionState | null>(null)
  const [showLoginModal, setShowLoginModal] = useState(false)
  const [status, setStatus] = useState<RuntimeStatus | null>(null)
  const [operationCount, setOperationCount] = useState(0)
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [refreshToken, setRefreshToken] = useState(0)
  const [chatSessionKey, setChatSessionKey] = useState(0)

  const activeSection = route.section
  const activeConversationId = route.conversationId

  useEffect(() => {
    let active = true
    const loadSession = async (attemptsLeft = 3) => {
      try {
        const sess = await api.getAuthSession()
        if (active) setAuthSession(sess)
      } catch {
        if (!active) return
        if (attemptsLeft > 0) {
          window.setTimeout(() => {
            if (active) void loadSession(attemptsLeft - 1)
          }, 900)
          return
        }
        setAuthSession((prev) =>
          prev ?? {
            authenticated: false,
            mode: 'unauthenticated',
            username: null,
            database_name: null,
            expires_at: null,
            p6_base_url_configured: false,
            live_p6_enabled: false,
            live_p6_login_available: false,
            default_database_name: null,
          },
        )
      }
    }
    void loadSession()
    return () => {
      active = false
    }
  }, [refreshToken])

  useEffect(() => {
    if (!authSession || authSession.mode === 'unauthenticated') return
    let active = true
    Promise.all([
      api.getRuntimeStatus(),
      api.getRegistryStats(),
      api.listConversations(),
    ])
      .then(([st, stats, convs]) => {
        if (!active) return
        setStatus(st)
        setOperationCount(stats.total_operations)
        setConversations(convs)
      })
      .catch(() => {
        // backend may be starting
      })
    return () => {
      active = false
    }
  }, [refreshToken, authSession])

  useEffect(() => {
    const onPopState = () => {
      const next = parseRoute(window.location.pathname)
      startTransition(() => {
        setRoute(next)
        setChatSessionKey((k) => k + 1)
      })
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  function navigateTo(section: NavSection, conversationId: string | null, resetChat = false) {
    const nextPath = routeToPath(section, conversationId)
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath)
    }
    startTransition(() => {
      setRoute({ section, conversationId })
      if (resetChat) {
        setChatSessionKey((k) => k + 1)
      }
    })
  }

  function handleSelectSection(section: NavSection) {
    if (section === 'chat') {
      navigateTo('chat', activeConversationId, false)
    } else {
      navigateTo(section, activeConversationId, false)
    }
  }

  function handleNewChat() {
    navigateTo('chat', null, true)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (window.location.pathname !== '/') {
          window.history.pushState(null, '', '/')
        }
        startTransition(() => {
          setRoute({ section: 'chat', conversationId: null })
          setChatSessionKey((k) => k + 1)
        })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  function handleConversationCreated(id: string) {
    const nextPath = routeToPath('chat', id)
    if (window.location.pathname !== nextPath) {
      window.history.replaceState(null, '', nextPath)
    }
    // Update active conversation ID without bumping chatSessionKey so live stream stays mounted
    setRoute((prev) => ({ ...prev, conversationId: id }))
    setRefreshToken((n) => n + 1)
  }

  async function handleDeleteConversation(id: string) {
    try {
      await api.deleteConversation(id)
      if (activeConversationId === id) {
        navigateTo('chat', null, true)
      }
      setRefreshToken((n) => n + 1)
    } catch {
      // ignore
    }
  }

  function handleSelectConversation(id: string) {
    if (id === activeConversationId && activeSection === 'chat') return
    navigateTo('chat', id, true)
  }

  const activeConversationTitle =
    conversations.find((c) => c.id === activeConversationId)?.title ?? null

  async function handleLogout() {
    try {
      const next = await api.logoutAuth()
      setAuthSession(next)
      setShowLoginModal(false)
      setRefreshToken((n) => n + 1)
    } catch {
      // ignore
    }
  }

  if (authSession === null) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-zinc-950 text-zinc-400">
        <div className="flex items-center gap-2.5 text-[13px]">
          <div className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
          Checking Primavera P6 session...
        </div>
      </div>
    )
  }

  if (authSession.mode === 'unauthenticated' || showLoginModal) {
    return (
      <PrimaveraLoginScreen
        initialSession={authSession}
        allowBackToWorkspace={showLoginModal && authSession.mode !== 'unauthenticated'}
        onBackToWorkspace={() => setShowLoginModal(false)}
        onAuthenticated={(next) => {
          setAuthSession(next)
          setShowLoginModal(false)
          setRefreshToken((n) => n + 1)
        }}
        onEnterMockMode={(next) => {
          setAuthSession(next)
          setShowLoginModal(false)
          setRefreshToken((n) => n + 1)
        }}
      />
    )
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-zinc-950 text-zinc-100">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={handleSelectSection}
        onNewChat={handleNewChat}
        conversations={conversations}
        activeConversationId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onDeleteConversation={(id) => void handleDeleteConversation(id)}
        status={status}
        operationCount={operationCount}
        authSession={authSession}
        onOpenLogin={() => setShowLoginModal(true)}
        onLogout={() => void handleLogout()}
      />

      <main className="min-w-0 flex-1 overflow-hidden">
        <ViewTransition
          key={`${activeSection}:${activeSection === 'chat' ? chatSessionKey : activeSection}`}
          enter="panel-fade"
          exit="panel-fade"
          default="none"
        >
          <div className="h-full w-full">
            {activeSection === 'chat' ? (
              <ChatWorkspace
                key={`chat-${chatSessionKey}`}
                status={status}
                authSession={authSession}
                operationCount={operationCount}
                conversationId={activeConversationId}
                conversationTitle={activeConversationTitle}
                onConversationCreated={handleConversationCreated}
                onOpenRegistry={() => handleSelectSection('registry')}
                onRequireP6Login={() => setShowLoginModal(true)}
              />
            ) : activeSection === 'registry' ? (
              <ApiRegistryView
                onGoToDocs={() => handleSelectSection('docs')}
                refreshToken={refreshToken}
              />
            ) : activeSection === 'docs' ? (
              <ApiDocumentationView
                status={status}
                onIngestSuccess={() => setRefreshToken((n) => n + 1)}
              />
            ) : activeSection === 'traces' ? (
              <TracesMetricsView />
            ) : (
              <ConnectionsView
                status={status}
                authSession={authSession}
                onOpenLogin={() => setShowLoginModal(true)}
                onLogout={() => void handleLogout()}
              />
            )}
          </div>
        </ViewTransition>
      </main>
    </div>
  )
}

export default App
