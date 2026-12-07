import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Bot,
  Check,
  Cloud,
  Copy,
  Cpu,
  Database,
  FlaskConical,
  Radio,
  RotateCcw,
  Sparkles,
  Square,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { ReasoningTrace } from '@/components/ai-elements/ReasoningTrace'
import { AnalyticsPanel } from '@/components/chat/AnalyticsPanel'
import { MarkdownMessage } from '@/components/chat/MarkdownMessage'
import {
  api,
  type AuthSessionState,
  type ChatMessageRecord,
  type MessageMetadata,
  type RuntimeStatus,
} from '@/lib/api'
import { cn } from '@/lib/utils'

const SUGGESTIONS = [
  'Show me all projects.',
  'Find activities belonging to a project.',
  'Show project milestones.',
  'Find project calendars.',
  'Retrieve project documents.',
]

interface UIMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  metadata: MessageMetadata
  streaming?: boolean
}

function useSmoothedText(target: string, active: boolean): string {
  const [shownLength, setShownLength] = useState(0)
  const targetRef = useRef(target)

  useEffect(() => {
    targetRef.current = target
  }, [target])

  useEffect(() => {
    if (!active) return

    let rafId = 0
    const tick = () => {
      setShownLength((prev) => {
        const goal = targetRef.current.length
        if (prev >= goal) return prev
        const remaining = goal - prev
        const step = Math.max(1, Math.ceil(remaining * 0.28))
        return Math.min(goal, prev + step)
      })
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [active])

  return active ? target.slice(0, shownLength) : target
}

function AssistantMessage({
  msg,
  isStreaming,
  stageId,
  stageLabel,
}: {
  msg: UIMessage
  isStreaming: boolean
  stageId: string | null
  stageLabel: string | null
}) {
  const [copied, setCopied] = useState(false)
  const activeStreaming = Boolean(msg.streaming && isStreaming)
  const smoothContent = useSmoothedText(msg.content, activeStreaming)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(msg.content)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // ignore
    }
  }

  return (
    <div className="animate-message-in flex items-start gap-3.5">
      <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/10 bg-zinc-900 text-emerald-400">
        <Bot className="h-3.5 w-3.5" />
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <ReasoningTrace
          metadata={msg.metadata}
          isStreaming={activeStreaming}
          stageId={stageId}
          stageLabel={stageLabel}
        />

        {!activeStreaming && msg.metadata.computed_analytics ? (
          <AnalyticsPanel analytics={msg.metadata.computed_analytics} />
        ) : null}

        {activeStreaming && !smoothContent && stageId === 'summarizing' ? (
          <div className="shimmer-surface space-y-2 py-1">
            <div className="h-3 w-10/12 rounded bg-white/[0.06]" />
            <div className="h-3 w-8/12 rounded bg-white/[0.04]" />
            <div className="h-3 w-6/12 rounded bg-white/[0.03]" />
          </div>
        ) : smoothContent ? (
          <div className="group/msg space-y-2">
            <MarkdownMessage content={smoothContent} streaming={activeStreaming} />

            {!activeStreaming ? (
              <div className="flex items-center gap-2 pt-1 opacity-0 transition-opacity duration-150 group-hover/msg:opacity-100 focus-within:opacity-100">
                <button
                  type="button"
                  onClick={() => void handleCopy()}
                  className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] text-zinc-500 transition-colors hover:bg-white/6 hover:text-zinc-200"
                >
                  {copied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span className="text-emerald-400">Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function ChatWorkspace({
  status,
  authSession,
  operationCount,
  conversationId,
  conversationTitle,
  onConversationCreated,
  onOpenRegistry,
  onRequireP6Login,
}: {
  status: RuntimeStatus | null
  authSession: AuthSessionState | null
  operationCount: number
  conversationId: string | null
  conversationTitle?: string | null
  onConversationCreated: (id: string) => void
  onOpenRegistry: () => void
  onRequireP6Login: () => void
}) {
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<UIMessage[]>([])
  const [loadedTitle, setLoadedTitle] = useState<string | null>(null)
  const [loadingHistory, setLoadingHistory] = useState(Boolean(conversationId))
  const [isStreaming, setIsStreaming] = useState(false)
  const [stageId, setStageId] = useState<string | null>(null)
  const [stageLabel, setStageLabel] = useState<string | null>(null)
  const [streamError, setStreamError] = useState<string | null>(null)
  const [lastPrompt, setLastPrompt] = useState<string | null>(null)
  const [modeOverride, setModeOverride] = useState<'mock' | 'live' | null>(null)
  const [profileOverride, setProfileOverride] = useState<'cloud' | 'local' | null>(null)
  const [showScrollBottom, setShowScrollBottom] = useState(false)

  const abortRef = useRef<AbortController | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement | null>(null)
  const bottomRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const nearBottomRef = useRef(true)
  const isStreamingRef = useRef(false)
  const createdConversationRef = useRef<string | null>(null)
  const activeConversationIdRef = useRef<string | null>(conversationId)

  useEffect(() => {
    activeConversationIdRef.current = conversationId
  }, [conversationId])

  const effectiveMode: 'mock' | 'live' =
    modeOverride ?? (status?.live_p6_ready ? 'live' : 'mock')

  const effectiveProfile: 'cloud' | 'local' =
    profileOverride ??
    (status?.default_ai_profile === 'cloud' && status?.cloud_ai_configured
      ? 'cloud'
      : 'local')

  // Load persisted messages when mounting an existing conversation (skip if created by this live stream)
  useEffect(() => {
    if (!conversationId) return
    if (isStreamingRef.current || createdConversationRef.current === conversationId) {
      return
    }

    let active = true
    api
      .getConversation(conversationId)
      .then((res) => {
        if (!active) return
        setLoadedTitle(res.conversation.title)
        setMessages(
          res.messages
            .filter((m: ChatMessageRecord) => m.role === 'user' || m.role === 'assistant')
            .map((m: ChatMessageRecord) => ({
              id: m.id,
              role: m.role as 'user' | 'assistant',
              content: m.content,
              metadata: m.metadata_json ?? {},
            })),
        )
      })
      .catch((err) => {
        if (active) {
          setStreamError(err instanceof Error ? err.message : 'Failed to load conversation')
        }
      })
      .finally(() => {
        if (active) setLoadingHistory(false)
      })

    return () => {
      active = false
    }
  }, [conversationId])

  useEffect(() => {
    if (nearBottomRef.current) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [messages, stageLabel])

  function handleScroll() {
    const el = scrollContainerRef.current
    if (!el) return
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
    const isNear = distanceFromBottom < 96
    nearBottomRef.current = isNear
    setShowScrollBottom(!isNear && messages.length > 0)
  }

  function resizeTextarea() {
    const el = textareaRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`
  }

  async function sendPrompt(text: string) {
    const trimmed = text.trim()
    if (!trimmed || isStreaming) return

    setInput('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
    setLastPrompt(trimmed)
    setStreamError(null)
    setIsStreaming(true)
    isStreamingRef.current = true
    setStageId('retrieving')
    setStageLabel('Searching API registry...')
    nearBottomRef.current = true

    const userMsgId = `u-${Date.now()}`
    const assistantMsgId = `a-${Date.now() + 1}`

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: 'user', content: trimmed, metadata: {} },
      {
        id: assistantMsgId,
        role: 'assistant',
        content: '',
        metadata: {},
        streaming: true,
      },
    ])

    const controller = new AbortController()
    abortRef.current = controller

    try {
      await api.streamChat(
        {
          message: trimmed,
          conversation_id: activeConversationIdRef.current,
          system_name: 'primavera_p6',
          execution_mode: modeOverride ?? (status ? effectiveMode : undefined),
          ai_profile: profileOverride ?? 'auto',
        },
        {
          onConversation: (data) => {
            if (!activeConversationIdRef.current) {
              activeConversationIdRef.current = data.conversation_id
              createdConversationRef.current = data.conversation_id
              onConversationCreated(data.conversation_id)
            }
          },
          onStage: (data) => {
            setStageId(data.stage)
            setStageLabel(data.label)
          },
          onCandidates: (data) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? { ...m, metadata: { ...m.metadata, candidates: data.candidates } }
                  : m,
              ),
            )
          },
          onPlan: (plan) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      metadata: {
                        ...m.metadata,
                        intent_summary: plan.intent_summary ?? m.metadata.intent_summary,
                        plan,
                      },
                    }
                  : m,
              ),
            )
          },
          onExecution: (execution) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      metadata: {
                        ...m.metadata,
                        execution,
                        tool_steps: [
                          ...(m.metadata.tool_steps ?? []),
                          {
                            plan: m.metadata.plan ?? {
                              action: 'execute',
                              operation_id: execution.operation_id,
                            },
                            execution,
                          },
                        ],
                      },
                    }
                  : m,
              ),
            )
          },
          onAttemptError: (attempt) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      metadata: {
                        ...m.metadata,
                        failed_steps: [...(m.metadata.failed_steps ?? []), attempt],
                      },
                    }
                  : m,
              ),
            )
          },
          onToken: ({ delta }) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId ? { ...m, content: m.content + delta } : m,
              ),
            )
          },
          onError: (err) => {
            setStreamError(err.message)
          },
          onDone: (done) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantMsgId
                  ? {
                      ...m,
                      id: done.message_id || m.id,
                      metadata: done.metadata || m.metadata,
                      streaming: false,
                    }
                  : m,
              ),
            )
          },
        },
        controller.signal,
      )
    } catch (err) {
      if ((err as Error)?.name !== 'AbortError') {
        const msg = err instanceof Error ? err.message : 'Streaming request failed'
        setStreamError(msg)
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: m.content || `Request failed: ${msg}`,
                  streaming: false,
                }
              : m,
          ),
        )
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId ? { ...m, streaming: false } : m,
          ),
        )
      }
    } finally {
      abortRef.current = null
      isStreamingRef.current = false
      setIsStreaming(false)
      setStageId(null)
      setStageLabel(null)
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    void sendPrompt(input)
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      void sendPrompt(input)
    }
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      {/* Minimal Header */}
      <header className="flex items-center justify-between gap-3 border-b border-white/8 px-6 py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="truncate text-[13.5px] font-medium tracking-tight text-zinc-100">
            {conversationTitle || loadedTitle || 'New Conversation'}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenRegistry}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-white/8 bg-zinc-900/70 px-2.5 py-1 text-[12px] text-zinc-300 transition-colors hover:border-white/15 hover:text-zinc-100"
        >
          <Database className="h-3.5 w-3.5 text-emerald-400" />
          <span className="font-mono">{operationCount}</span>
          <span className="hidden sm:inline">operations</span>
        </button>
      </header>

      {/* Traditional Conversational Stream */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-4 py-8 sm:px-6"
      >
        <div className="mx-auto max-w-3xl space-y-7">
          {loadingHistory ? (
            <div className="space-y-4">
              <div className="ml-auto h-10 w-56 rounded-2xl bg-zinc-800/70 shimmer-surface" />
              <div className="h-24 rounded-xl border border-white/6 bg-zinc-900/40 shimmer-surface" />
            </div>
          ) : messages.length === 0 ? (
            <div className="animate-message-in flex min-h-[55vh] flex-col items-center justify-center text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900 text-emerald-400 shadow-sm">
                <Sparkles className="h-5 w-5" />
              </div>
              <h1 className="mt-4 text-xl font-medium tracking-tight text-zinc-100 sm:text-2xl">
                How can I help with Primavera P6?
              </h1>
              <p className="mt-2 max-w-md text-[13.5px] leading-relaxed text-zinc-400">
                Ask in plain English—operations are discovered dynamically from your OpenAPI registry and executed safely.
              </p>

              {/* Shadcn AI-Elements style Suggestion Pills */}
              <div className="mt-7 flex max-w-2xl flex-wrap items-center justify-center gap-2">
                {SUGGESTIONS.map((prompt, idx) => (
                  <button
                    key={prompt}
                    type="button"
                    style={{ animationDelay: `${idx * 40}ms` }}
                    onClick={() => void sendPrompt(prompt)}
                    className="animate-chip-in rounded-full border border-white/10 bg-zinc-900/70 px-3.5 py-1.5 text-[12.5px] text-zinc-300 transition-all duration-150 hover:-translate-y-0.5 hover:border-emerald-500/35 hover:bg-zinc-900 hover:text-zinc-100 active:translate-y-0"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-7">
              {messages.map((msg) =>
                msg.role === 'user' ? (
                  <div
                    key={msg.id}
                    className="animate-message-in flex justify-end"
                  >
                    <div className="max-w-[82%] rounded-2xl border border-white/10 bg-zinc-800/85 px-4 py-2.5 text-[13.5px] leading-relaxed text-zinc-100 whitespace-pre-wrap">
                      {msg.content}
                    </div>
                  </div>
                ) : (
                  <AssistantMessage
                    key={msg.id}
                    msg={msg}
                    isStreaming={isStreaming}
                    stageId={stageId}
                    stageLabel={stageLabel}
                  />
                ),
              )}
            </div>
          )}

          {streamError ? (
            <div className="animate-message-in flex items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-[12.5px] text-rose-300">
              <div className="flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{streamError}</span>
              </div>
              {lastPrompt && !isStreaming ? (
                <button
                  type="button"
                  onClick={() => void sendPrompt(lastPrompt)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-rose-500/30 bg-rose-500/15 px-2.5 py-1 text-[11.5px] font-medium text-rose-200 hover:bg-rose-500/25"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              ) : null}
            </div>
          ) : null}

          <div ref={bottomRef} />
        </div>
      </div>

      {/* Floating Scroll to Bottom pill */}
      {showScrollBottom ? (
        <button
          type="button"
          onClick={() => {
            nearBottomRef.current = true
            bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
          }}
          className="animate-message-in absolute bottom-32 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-zinc-900/95 px-3 py-1.5 text-[11.5px] text-zinc-200 shadow-lg backdrop-blur transition-colors hover:border-white/25 hover:bg-zinc-800"
        >
          <ArrowDown className="h-3.5 w-3.5 text-emerald-400" />
          Jump to latest
        </button>
      ) : null}

      {/* Traditional Shadcn PromptInput Dock */}
      <div className="bg-gradient-to-t from-zinc-950 via-zinc-950 to-transparent px-4 pb-5 pt-2 sm:px-6">
        <form onSubmit={handleSubmit} className="mx-auto max-w-3xl">
          <div className="rounded-2xl border border-white/12 bg-zinc-900/80 shadow-xl transition-all duration-150 focus-within:border-emerald-500/40 focus-within:shadow-[0_0_0_1px_rgba(16,185,129,0.12)]">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => {
                setInput(e.target.value)
                resizeTextarea()
              }}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything about projects, activities, calendars, or milestones..."
              disabled={isStreaming}
              className="max-h-40 w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[13.5px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none disabled:opacity-60"
            />

            {/* PromptInput Bottom Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/6 px-3 py-2">
              <div className="flex flex-wrap items-center gap-2">
                {/* Local / Cloud Switcher */}
                <div className="flex items-center rounded-lg border border-white/8 bg-zinc-950/70 p-0.5 text-[11px]">
                  <button
                    type="button"
                    disabled={status ? !status.local_ai_configured : false}
                    title="Local on-device AI"
                    onClick={() => setProfileOverride('local')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                      effectiveProfile === 'local'
                        ? 'bg-emerald-500/15 text-emerald-300 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200',
                    )}
                  >
                    <Cpu className="h-3 w-3" />
                    Local
                  </button>
                  <button
                    type="button"
                    disabled={status ? !status.cloud_ai_configured : false}
                    title={
                      status?.ai_third_party_enabled === false
                        ? 'Third-party LLMs disabled (AI_THIRD_PARTY_ENABLED=false)'
                        : status?.ai_auto_fallback_local
                          ? 'Third-party AI (auto-falls back to Local on limit)'
                          : 'Third-party AI'
                    }
                    onClick={() => setProfileOverride('cloud')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                      effectiveProfile === 'cloud'
                        ? 'bg-sky-500/15 text-sky-300 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200',
                    )}
                  >
                    <Cloud className="h-3 w-3" />
                    Cloud
                  </button>
                </div>

                {/* Mock / Live P6 Switcher */}
                <div className="flex items-center rounded-lg border border-white/8 bg-zinc-950/70 p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setModeOverride('mock')}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors',
                      effectiveMode === 'mock'
                        ? 'bg-amber-500/15 text-amber-300 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200',
                    )}
                  >
                    <FlaskConical className="h-3 w-3" />
                    Mock
                  </button>
                  <button
                    type="button"
                    disabled={!status?.live_p6_ready && !authSession?.live_p6_login_available}
                    title={
                      status?.live_p6_ready
                        ? `Execute against live P6 server (${authSession?.username ?? 'authenticated'})`
                        : authSession?.live_p6_login_available
                          ? 'Sign in with Primavera P6 to unlock Live mode'
                          : 'Live mode disabled until P6_LIVE_ENABLED=true and P6_BASE_URL are configured'
                    }
                    onClick={() => {
                      if (!status?.live_p6_ready) {
                        onRequireP6Login()
                        return
                      }
                      setModeOverride('live')
                    }}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2 py-0.5 transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                      effectiveMode === 'live'
                        ? 'bg-emerald-500/15 text-emerald-300 font-medium'
                        : 'text-zinc-400 hover:text-zinc-200',
                    )}
                  >
                    <Radio className="h-3 w-3" />
                    {status?.live_p6_ready ? 'Live P6' : 'Live P6 (Sign in)'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="hidden text-[11px] text-zinc-500 sm:inline">
                  ⌘K new · ↵ send
                </span>
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={() => abortRef.current?.abort()}
                    aria-label="Stop streaming"
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-zinc-800 text-zinc-200 transition-colors hover:bg-zinc-700"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-zinc-100 text-zinc-950 transition-all duration-150 hover:bg-white active:scale-95 disabled:opacity-30"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}
