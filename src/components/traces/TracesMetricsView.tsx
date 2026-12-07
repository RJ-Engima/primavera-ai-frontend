import {
  Activity,
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Clock,
  Cpu,
  Download,
  FlaskConical,
  Gauge,
  Loader2,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { MethodBadge } from '@/components/ui/MethodBadge'
import {
  api,
  type EvalRunSummary,
  type ObservabilityMetricsResponse,
  type ObservabilityTurnTrace,
} from '@/lib/api'
import { cn, formatRelativeDate } from '@/lib/utils'

function formatNumber(val: number): string {
  return new Intl.NumberFormat('en-US').format(val)
}

export function TracesMetricsView() {
  const [data, setData] = useState<ObservabilityMetricsResponse | null>(null)
  const [evalRuns, setEvalRuns] = useState<EvalRunSummary[]>([])
  const [evalCaseCount, setEvalCaseCount] = useState<number>(15)
  const [runningEval, setRunningEval] = useState<'deterministic' | 'llm_e2e' | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [conversationFilter, setConversationFilter] = useState<string>('')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTurnId, setSelectedTurnId] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [openPayloadKey, setOpenPayloadKey] = useState<string | null>(null)

  async function loadMetrics(convId?: string) {
    setLoading(true)
    setError(null)
    try {
      const [res, evalRes] = await Promise.all([
        api.getObservabilityMetrics({
          conversation_id: convId || undefined,
          limit: 40,
        }),
        api.getEvalHistory(10),
      ])
      setData(res)
      setEvalRuns(evalRes.runs)
      if (evalRes.cases?.length) {
        setEvalCaseCount(evalRes.cases.length)
      }
      if (res.turns.length > 0) {
        setSelectedTurnId((prev) =>
          prev && res.turns.some((t) => t.message_id === prev) ? prev : res.turns[0].message_id,
        )
      } else {
        setSelectedTurnId(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load traces & metrics.')
    } finally {
      setLoading(false)
    }
  }

  async function handleRunEval(mode: 'deterministic' | 'llm_e2e') {
    setRunningEval(mode)
    setError(null)
    try {
      const run = await api.runGoldenEval({
        mode,
        profile: 'local',
        limit: mode === 'llm_e2e' ? 6 : evalCaseCount,
      })
      setEvalRuns((prev) => [run, ...prev])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eval benchmark run failed.')
    } finally {
      setRunningEval(null)
    }
  }

  useEffect(() => {
    void loadMetrics(conversationFilter || undefined)
  }, [conversationFilter])

  const filteredTurns = useMemo(() => {
    if (!data) return []
    const q = searchQuery.trim().toLowerCase()
    if (!q) return data.turns
    return data.turns.filter(
      (t) =>
        t.user_prompt.toLowerCase().includes(q) ||
        t.assistant_reply.toLowerCase().includes(q) ||
        t.conversation_title.toLowerCase().includes(q) ||
        (t.metadata.decision_trace ?? []).some((d) =>
          (d.selected_operation_id || '').toLowerCase().includes(q),
        ),
    )
  }, [data, searchQuery])

  const selectedTurn: ObservabilityTurnTrace | null = useMemo(() => {
    if (!filteredTurns.length) return null
    return (
      filteredTurns.find((t) => t.message_id === selectedTurnId) ?? filteredTurns[0]
    )
  }, [filteredTurns, selectedTurnId])

  async function handleExport() {
    setExporting(true)
    try {
      const bundle = await api.exportStudyTraces(30)
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `primavera-traces-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } finally {
      setExporting(false)
    }
  }

  const overview = data?.overview
  const maxModelTokens = Math.max(
    1,
    ...(data?.model_breakdown.map((m) => m.total_tokens) ?? [1]),
  )
  const maxOpCalls = Math.max(1, ...(data?.operation_breakdown.map((o) => o.calls) ?? [1]))

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/8 px-6 py-4">
        <div>
          <h1 className="flex items-center gap-2 text-[15px] font-medium tracking-tight text-zinc-100">
            <BarChart3 className="h-4 w-4 text-emerald-400" />
            Traces & Metrics
          </h1>
          <p className="mt-0.5 text-[12.5px] text-zinc-400">
            Local LangSmith-style observability: per-turn waterfall, context window usage, tokens, latencies, and self-corrections.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by conversation"
            value={conversationFilter}
            onChange={(e) => setConversationFilter(e.target.value)}
            className="max-w-56 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-[12px] text-zinc-200 focus:border-emerald-500/40 focus:outline-none"
          >
            <option value="">All conversations</option>
            {(data?.conversations ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadMetrics(conversationFilter || undefined)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-[12px] text-zinc-200 transition-colors hover:border-white/20"
          >
            <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
            Refresh
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-[12px] text-zinc-200 transition-colors hover:border-emerald-500/35 hover:text-emerald-300 disabled:opacity-40"
          >
            {exporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            Export JSON
          </button>
        </div>
      </header>

      <div className="mx-auto w-full max-w-6xl space-y-5 p-6">
        {error ? (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[12.5px] text-rose-200">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {/* KPI Cards */}
        <section aria-label="Telemetry overview" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/8 bg-zinc-900/45 p-4">
            <div className="flex items-center justify-between text-[11.5px] text-zinc-400">
              <span>Token Volume</span>
              <Cpu className="h-3.5 w-3.5 text-sky-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
              {formatNumber(overview?.total_tokens ?? 0)}
            </div>
            <div className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums">
              {formatNumber(overview?.total_input_tokens ?? 0)} in ·{' '}
              {formatNumber(overview?.total_output_tokens ?? 0)} out ({overview?.total_llm_calls ?? 0} calls)
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-zinc-900/45 p-4">
            <div className="flex items-center justify-between text-[11.5px] text-zinc-400">
              <span>Avg Peak Context</span>
              <Gauge className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
              {overview?.avg_context_utilization_pct ?? 0}%
            </div>
            <div className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums">
              ~{formatNumber(overview?.avg_context_tokens ?? 0)} /{' '}
              {formatNumber(overview?.avg_context_window ?? 16384)} ctx · mem ~
              {formatNumber(overview?.avg_memory_tokens ?? 0)} / 3,200
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-zinc-900/45 p-4">
            <div className="flex items-center justify-between text-[11.5px] text-zinc-400">
              <span>API Execution Reliability</span>
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
              {overview?.api_success_rate ?? 100}%
            </div>
            <div className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums">
              {overview?.api_success_count ?? 0} ok · {overview?.api_failure_count ?? 0} err ·{' '}
              {overview?.self_correction_count ?? 0} self-healed
            </div>
          </div>

          <div className="rounded-xl border border-white/8 bg-zinc-900/45 p-4">
            <div className="flex items-center justify-between text-[11.5px] text-zinc-400">
              <span>Avg Latency (LLM / API)</span>
              <Clock className="h-3.5 w-3.5 text-zinc-400" />
            </div>
            <div className="mt-2 font-mono text-xl font-semibold text-zinc-100 tabular-nums">
              {formatNumber(overview?.avg_llm_latency_ms ?? 0)}ms
            </div>
            <div className="mt-1 font-mono text-[11px] text-zinc-500 tabular-nums">
              p95 LLM: {formatNumber(overview?.p95_llm_latency_ms ?? 0)}ms · API avg:{' '}
              {formatNumber(overview?.avg_api_latency_ms ?? 0)}ms
            </div>
          </div>
        </section>

        {/* Horizontal Bar Charts: Models & Top Operations */}
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-xl border border-white/8 bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-medium text-zinc-100">Model & Provider Usage</h2>
              <span className="font-mono text-[11px] text-zinc-500">
                {overview?.fallback_count ?? 0} auto-fallbacks
              </span>
            </div>
            {data && data.model_breakdown.length > 0 ? (
              <div className="space-y-2.5">
                {data.model_breakdown.map((m) => {
                  const pct = Math.max(4, Math.round((m.total_tokens / maxModelTokens) * 100))
                  return (
                    <div key={`${m.provider}:${m.model}`} className="space-y-1">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="font-mono text-zinc-200">
                          {m.provider} · {m.model}
                        </span>
                        <span className="font-mono text-zinc-400 tabular-nums">
                          {m.calls} calls · {formatNumber(m.total_tokens)} tok · {m.avg_latency_ms}ms
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-950">
                        <div
                          className={cn(
                            'h-full rounded-full transition-all',
                            m.provider === 'ollama' ? 'bg-sky-400/80' : 'bg-emerald-400/80',
                          )}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-[12px] text-zinc-500">No LLM calls recorded yet.</p>
            )}
          </div>

          <div className="rounded-xl border border-white/8 bg-zinc-900/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-medium text-zinc-100">Most Executed API Operations</h2>
              <span className="font-mono text-[11px] text-zinc-500">Top {data?.operation_breakdown.length ?? 0}</span>
            </div>
            {data && data.operation_breakdown.length > 0 ? (
              <div className="space-y-2.5">
                {data.operation_breakdown.slice(0, 6).map((op) => {
                  const pct = Math.max(5, Math.round((op.calls / maxOpCalls) * 100))
                  const okWidth = op.calls > 0 ? Math.round((op.success_count / op.calls) * 100) : 100
                  return (
                    <div key={op.operation_id} className="space-y-1">
                      <div className="flex items-center justify-between text-[11.5px]">
                        <span className="truncate font-mono text-zinc-200">
                          {op.operation_id}{' '}
                          <span className="text-zinc-500">{op.endpoint_path}</span>
                        </span>
                        <span className="shrink-0 font-mono text-zinc-400 tabular-nums">
                          {op.success_count}/{op.calls} ok · {op.avg_latency_ms}ms
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-950">
                        <div className="flex h-full overflow-hidden rounded-full" style={{ width: `${pct}%` }}>
                          <div className="bg-emerald-400/85" style={{ width: `${okWidth}%` }} />
                          {op.failure_count > 0 ? (
                            <div
                              className="bg-amber-400/85"
                              style={{ width: `${100 - okWidth}%` }}
                            />
                          ) : null}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="text-[12px] text-zinc-500">No API executions recorded yet.</p>
            )}
          </div>
        </section>

        {/* Master-Detail Waterfall Inspector */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-4 py-3">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-emerald-400" />
              <h2 className="text-[13.5px] font-medium text-zinc-100">
                Turn Waterfall Inspector ({filteredTurns.length})
              </h2>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter prompts or operations..."
                className="w-full rounded-lg border border-white/10 bg-zinc-950 py-1.5 pl-8 pr-3 text-[12px] text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/40 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid lg:grid-cols-[340px_1fr]">
            {/* Left List: Turns */}
            <div className="max-h-[620px] divide-y divide-white/6 overflow-y-auto border-b border-white/8 lg:border-b-0 lg:border-r">
              {filteredTurns.length === 0 ? (
                <div className="p-6 text-center text-[12.5px] text-zinc-500">
                  No matching conversation turns yet.
                </div>
              ) : (
                filteredTurns.map((t) => {
                  const selected = selectedTurn?.message_id === t.message_id
                  const retryCount = (t.metadata.failed_steps ?? []).length
                  return (
                    <button
                      key={t.message_id}
                      type="button"
                      onClick={() => {
                        setSelectedTurnId(t.message_id)
                        setOpenPayloadKey(null)
                      }}
                      className={cn(
                        'w-full px-4 py-3 text-left transition-colors',
                        selected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.025]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span
                          className={cn(
                            'rounded px-1.5 py-0.5 font-mono',
                            t.status === 'error'
                              ? 'bg-rose-500/15 text-rose-300'
                              : t.status === 'unsupported'
                                ? 'bg-zinc-700/50 text-zinc-300'
                                : 'bg-emerald-500/15 text-emerald-300',
                          )}
                        >
                          {t.status}
                        </span>
                        <span className="font-mono text-zinc-500">
                          {t.created_at ? formatRelativeDate(t.created_at) : ''}
                        </span>
                      </div>
                      <div className="mt-1.5 line-clamp-2 text-[12.5px] font-medium text-zinc-200">
                        {t.user_prompt || '(Direct system reply)'}
                      </div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-zinc-500">
                        <span>{formatNumber(t.llm_input_tokens + t.llm_output_tokens)} tok</span>
                        <span>· {t.llm_latency_ms + t.api_latency_ms}ms</span>
                        {retryCount > 0 ? (
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <RotateCcw className="h-2.5 w-2.5" />
                            {retryCount} retry
                          </span>
                        ) : null}
                        {t.fallback_used ? <span className="text-sky-300">fallback</span> : null}
                      </div>
                    </button>
                  )
                })
              )}
            </div>

            {/* Right Detail: Selected Turn Waterfall */}
            <div className="max-h-[620px] overflow-y-auto p-5">
              {selectedTurn ? (
                <TurnWaterfallDetail
                  turn={selectedTurn}
                  openPayloadKey={openPayloadKey}
                  onTogglePayload={(k) =>
                    setOpenPayloadKey((prev) => (prev === k ? null : k))
                  }
                />
              ) : (
                <div className="flex h-48 items-center justify-center text-[13px] text-zinc-500">
                  Select a turn on the left to inspect its waterfall trace.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Built-in Golden Eval Benchmark */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-[13.5px] font-medium text-zinc-100">
                <FlaskConical className="h-4 w-4 text-emerald-400" />
                Golden Eval Suite ({evalCaseCount} Regression Cases)
              </h2>
              <p className="mt-0.5 text-[12px] text-zinc-400">
                Benchmark retrieval accuracy, token budgets, difficulty routing, and P6 guardrails across local models.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={runningEval !== null}
                onClick={() => void handleRunEval('deterministic')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-950 px-3 py-1.5 text-[12px] text-zinc-200 transition-colors hover:border-emerald-500/35 hover:text-emerald-300 disabled:opacity-40"
              >
                {runningEval === 'deterministic' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5 text-emerald-400" />
                )}
                Run Offline Checks ({evalCaseCount})
              </button>
              <button
                type="button"
                disabled={runningEval !== null}
                onClick={() => void handleRunEval('llm_e2e')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-[12px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-40"
              >
                {runningEval === 'llm_e2e' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                Run Local LLM Eval (6)
              </button>
            </div>
          </div>

          {evalRuns.length === 0 ? (
            <div className="rounded-lg border border-dashed border-white/8 p-4 text-[12px] text-zinc-500">
              No eval benchmarks run yet. Click &ldquo;Run Offline Checks&rdquo; for instant retrieval &amp; token-budget scoring or &ldquo;Run Local LLM Eval&rdquo; to benchmark live Ollama planning.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Latest Eval Run Summary */}
              {(() => {
                const latest = evalRuns[0]
                return (
                  <div className="rounded-lg border border-white/8 bg-zinc-950/70 p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-300">
                          {latest.pass_rate}% pass ({latest.passed_cases}/{latest.total_cases})
                        </span>
                        <span className="text-zinc-200">{latest.model_name}</span>
                        <span className="text-zinc-500">{latest.eval_mode}</span>
                      </div>
                      <div className="font-mono text-[11px] text-zinc-400 tabular-nums">
                        avg {formatNumber(latest.avg_tokens_per_case)} tok/case · {formatNumber(latest.avg_latency_ms)}ms
                      </div>
                    </div>

                    <div className="divide-y divide-white/6 rounded border border-white/6 bg-zinc-900/40">
                      {latest.results.map((r) => (
                        <div key={r.case_id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  'rounded px-1.5 py-0.5 font-mono text-[10px]',
                                  r.passed
                                    ? 'bg-emerald-500/15 text-emerald-300'
                                    : 'bg-rose-500/15 text-rose-300',
                                )}
                              >
                                {r.passed ? 'PASS' : 'FAIL'}
                              </span>
                              <span className="font-mono text-zinc-200">{r.case_id}</span>
                              <span className="text-zinc-500">{r.category}</span>
                            </div>
                            <div className="truncate text-zinc-400">{r.prompt}</div>
                            {r.notes && r.notes.length > 0 ? (
                              <div className="font-mono text-[10.5px] text-rose-300">
                                {r.notes.join('; ')}
                              </div>
                            ) : null}
                          </div>
                          <div className="shrink-0 font-mono text-[10.5px] text-zinc-500 tabular-nums">
                            {formatNumber(r.tokens)} tok · {r.latency_ms}ms
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })()}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function TurnWaterfallDetail({
  turn,
  openPayloadKey,
  onTogglePayload,
}: {
  turn: ObservabilityTurnTrace
  openPayloadKey: string | null
  onTogglePayload: (key: string) => void
}) {
  const ctx = turn.metadata.context_trace
  const explainerTrace = turn.metadata.explainer_trace
  const budget = ctx?.token_budget ?? 3200
  const est = ctx?.estimated_tokens ?? 0
  const sumTok = ctx?.summary_tokens ?? 0
  const memTok = ctx?.execution_memory_tokens ?? 0
  const histTok = ctx?.history_tokens ?? Math.max(0, est - sumTok - memTok)
  const modelWindow = turn.model_context_window ?? ctx?.model_context_window ?? 16384
  const peakPrompt = turn.peak_prompt_tokens ?? ctx?.peak_prompt_tokens ?? est
  const sysCandTok = (ctx?.sys_prompt_tokens ?? 0) + (ctx?.candidates_tokens ?? 0)
  const usedPct = modelWindow > 0 ? Math.min(100, Math.round((peakPrompt / modelWindow) * 100)) : 0
  const payloadTailTok = Math.max(0, peakPrompt - sysCandTok - est)
  const candidates = turn.metadata.candidates ?? []
  const decisions = turn.metadata.decision_trace ?? []
  const failedSteps = turn.metadata.failed_steps ?? []
  const toolSteps = turn.metadata.tool_steps ?? []

  return (
    <div className="space-y-4">
      {/* User Prompt Header */}
      <div className="rounded-lg border border-white/8 bg-zinc-950/70 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span className="font-mono">{turn.conversation_title}</span>
          <span className="font-mono">
            Profile: {turn.active_profile || 'auto'} · Total LLM: {formatNumber(turn.llm_input_tokens)}→
            {formatNumber(turn.llm_output_tokens)} tok · {turn.llm_latency_ms}ms
          </span>
        </div>
        <div className="mt-1.5 text-[13px] font-medium text-zinc-100">
          {turn.user_prompt || '(No user message captured)'}
        </div>
      </div>

      {/* Context Window Breakdown */}
      <div className="rounded-lg border border-white/8 bg-zinc-950/60 p-3.5 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
          <span className="font-medium text-zinc-200">Peak Prompt Context</span>
          {ctx ? (
            <span className="font-mono text-zinc-400 tabular-nums">
              {formatNumber(peakPrompt)} / {formatNumber(modelWindow)} tokens ({usedPct}%) · mem {formatNumber(est)}/
              {formatNumber(budget)} · v{ctx.summary_version} · {ctx.history_messages_used}/
              {ctx.total_stored_messages} msgs
            </span>
          ) : (
            <span className="font-mono text-zinc-500">Legacy turn (no context_trace snapshot)</span>
          )}
        </div>
        {ctx ? (
          <>
            <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-900">
              {sysCandTok > 0 ? (
                <div
                  title={`System & schemas: ${sysCandTok} tok`}
                  className="bg-violet-400/80"
                  style={{ width: `${Math.min(100, (sysCandTok / modelWindow) * 100)}%` }}
                />
              ) : null}
              <div
                title={`Summary: ${sumTok} tok`}
                className="bg-sky-400/80"
                style={{ width: `${Math.min(100, (sumTok / modelWindow) * 100)}%` }}
              />
              <div
                title={`Execution memory: ${memTok} tok`}
                className="bg-amber-400/80"
                style={{ width: `${Math.min(100, (memTok / modelWindow) * 100)}%` }}
              />
              <div
                title={`Chat history: ${histTok} tok`}
                className="bg-emerald-400/80"
                style={{ width: `${Math.min(100, (histTok / modelWindow) * 100)}%` }}
              />
              {payloadTailTok > 0 ? (
                <div
                  title={`Turn prompt & API payload: ${payloadTailTok} tok`}
                  className="bg-cyan-400/80"
                  style={{ width: `${Math.min(100, (payloadTailTok / modelWindow) * 100)}%` }}
                />
              ) : null}
            </div>
            <div className="flex flex-wrap gap-3 font-mono text-[10.5px] text-zinc-500">
              {sysCandTok > 0 ? (
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-violet-400/80" /> Sys+Schemas ({formatNumber(sysCandTok)})
                </span>
              ) : null}
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-sky-400/80" /> Summary ({sumTok})
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-amber-400/80" /> Exec mem ({memTok})
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-400/80" /> History ({histTok})
              </span>
              {payloadTailTok > 0 ? (
                <span className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-cyan-400/80" /> Query+Payload ({formatNumber(payloadTailTok)})
                </span>
              ) : null}
              {ctx.trimmed_units_count > 0 ? (
                <span className="text-amber-300">Trimmed {ctx.trimmed_units_count} older turns</span>
              ) : null}
            </div>
          </>
        ) : null}
      </div>

      {/* Discovery Stage */}
      {candidates.length > 0 ? (
        <div className="rounded-lg border border-white/8 bg-zinc-950/60 p-3.5 space-y-2">
          <div className="text-[11.5px] font-medium text-zinc-200">
            1. Hybrid Discovery ({candidates.length} candidates)
          </div>
          {turn.metadata.expanded_queries && turn.metadata.expanded_queries.length > 0 ? (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-zinc-500">Expanded concepts:</span>
              {turn.metadata.expanded_queries.map((q) => (
                <code
                  key={q}
                  className="rounded border border-sky-500/20 bg-sky-500/10 px-1.5 py-0.5 font-mono text-[10.5px] text-sky-200"
                >
                  {q}
                </code>
              ))}
            </div>
          ) : null}
          <div className="grid gap-1.5 sm:grid-cols-2">
            {candidates.slice(0, 6).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded border border-white/6 bg-zinc-900/50 px-2.5 py-1.5 text-[11px]"
              >
                <span className="truncate font-mono text-zinc-200">{c.operation_id}</span>
                <span className="shrink-0 font-mono text-zinc-400 tabular-nums">
                  S {(c.semantic_score * 100).toFixed(0)} · K {(c.keyword_score * 100).toFixed(0)}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Planner Decision & Execution Waterfall */}
      <div className="space-y-2">
        <div className="text-[11.5px] font-medium text-zinc-200">
          2. Decision, Validation & Execution Steps
        </div>
        {decisions.length === 0 && toolSteps.length === 0 && failedSteps.length === 0 ? (
          <div className="rounded-lg border border-white/8 bg-zinc-950/50 p-3 text-[12px] text-zinc-500">
            No step-level decision trace captured for this legacy turn.
          </div>
        ) : null}

        {decisions.map((d, idx) => (
          <div
            key={`wf-dec-${d.step}-${idx}`}
            className="rounded-lg border border-white/8 bg-zinc-950/60 p-3 text-[11.5px] space-y-1.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
              <span className="flex items-center gap-1.5 text-zinc-100">
                <Sparkles className="h-3 w-3 text-emerald-400" />
                Step {d.step} · {d.action}
                {d.selected_operation_id ? ` → ${d.selected_operation_id}` : ''}
              </span>
              <span className="text-zinc-400 tabular-nums">
                {d.outcome || 'ok'} · {d.provider}/{d.model} · {d.estimated_input_tokens ?? 0}→
                {d.estimated_output_tokens ?? 0} tok · {d.duration_ms ?? 0}ms
              </span>
            </div>
            {d.reason ? <div className="text-zinc-400">{d.reason}</div> : null}
            {d.query_params && Object.keys(d.query_params).length > 0 ? (
              <div className="font-mono text-[10.5px] text-zinc-400">
                Params: {JSON.stringify(d.query_params)}
              </div>
            ) : null}
            {d.validation_warnings && d.validation_warnings.length > 0 ? (
              <div className="rounded border border-amber-500/20 bg-amber-500/10 px-2 py-1 font-mono text-[10.5px] text-amber-200">
                {d.validation_warnings.join(' | ')}
              </div>
            ) : null}
            {d.error ? (
              <div className="rounded border border-rose-500/25 bg-rose-500/10 px-2 py-1 font-mono text-[10.5px] text-rose-200">
                {d.error}
              </div>
            ) : null}
          </div>
        ))}

        {toolSteps.map((ts, idx) => {
          const ex = ts.execution
          const pKey = `${turn.message_id}-step-${idx}`
          const open = openPayloadKey === pKey
          return (
            <div
              key={ex.execution_id || pKey}
              className="rounded-lg border border-white/8 bg-zinc-950/60 p-3 text-[11.5px] space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MethodBadge method={ex.http_method} />
                  <span className="font-mono text-zinc-100">{ex.operation_id}</span>
                  <span className="font-mono text-zinc-400">{ex.resolved_path}</span>
                </div>
                <span className="font-mono text-emerald-300 tabular-nums">
                  {ex.status_code} · {ex.duration_ms}ms ({ex.execution_mode})
                </span>
              </div>
              <button
                type="button"
                onClick={() => onTogglePayload(pKey)}
                className="font-mono text-[11px] text-zinc-400 hover:text-zinc-200"
              >
                {open ? 'Hide response JSON' : 'Inspect response JSON'}
              </button>
              {open ? <JsonViewer data={ex.response_data} maxHeightClass="max-h-56" /> : null}
            </div>
          )
        })}

        {explainerTrace ? (
          <div className="rounded-lg border border-white/8 bg-zinc-950/60 p-3 text-[11.5px]">
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
              <span className="flex items-center gap-1.5 text-zinc-100">
                <Cpu className="h-3 w-3 text-sky-400" />
                Explainer · summarize response
              </span>
              <span className="text-zinc-400 tabular-nums">
                {explainerTrace.provider}/{explainerTrace.model} ·{' '}
                {formatNumber(explainerTrace.estimated_input_tokens)}→
                {formatNumber(explainerTrace.estimated_output_tokens)} tok ·{' '}
                {explainerTrace.duration_ms}ms
              </span>
            </div>
          </div>
        ) : null}
      </div>

      {/* Assistant Final Reply */}
      <div className="rounded-lg border border-white/8 bg-zinc-950/60 p-3.5 space-y-1">
        <div className="text-[11px] font-medium uppercase tracking-wider text-zinc-500">
          3. Assistant Response
        </div>
        <div className="max-h-40 overflow-y-auto whitespace-pre-wrap text-[12px] leading-relaxed text-zinc-300">
          {turn.assistant_reply}
        </div>
      </div>
    </div>
  )
}
