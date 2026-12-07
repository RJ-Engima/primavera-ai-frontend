import {
  Activity,
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Download,
  KeyRound,
  Loader2,
  LogIn,
  LogOut,
  PauseCircle,
  Server,
  ShieldCheck,
} from 'lucide-react'
import { useEffect, useState } from 'react'
import { MethodBadge } from '@/components/ui/MethodBadge'
import {
  api,
  type AuthSessionState,
  type ExecutionLogRecord,
  type LlmCallLogRecord,
  type RuntimeStatus,
} from '@/lib/api'
import { formatRelativeDate } from '@/lib/utils'

export function ConnectionsView({
  status,
  authSession,
  onOpenLogin,
  onLogout,
}: {
  status: RuntimeStatus | null
  authSession: AuthSessionState | null
  onOpenLogin: () => void
  onLogout: () => void
}) {
  const [logs, setLogs] = useState<ExecutionLogRecord[]>([])
  const [llmLogs, setLlmLogs] = useState<LlmCallLogRecord[]>([])
  const [exporting, setExporting] = useState(false)
  const [testingConn, setTestingConn] = useState(false)
  const [testResult, setTestResult] = useState<{
    ok: boolean
    message: string
    cookies?: string[]
  } | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([api.getExecutionLogs(15), api.getLlmLogs(15)])
      .then(([execRes, llmRes]) => {
        if (!active) return
        setLogs(execRes)
        setLlmLogs(llmRes)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  async function handleExportTraces() {
    setExporting(true)
    try {
      const bundle = await api.exportStudyTraces(25)
      const blob = new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `primavera-study-traces-${new Date().toISOString().slice(0, 19).replaceAll(':', '-')}.json`
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
    } catch {
      // ignore
    } finally {
      setExporting(false)
    }
  }

  async function handleTestP6() {
    setTestingConn(true)
    setTestResult(null)
    try {
      const res = await api.testP6Connection()
      setTestResult({
        ok: res.ok,
        message: res.message,
        cookies: res.cookie_names,
      })
    } catch (err) {
      setTestResult({
        ok: false,
        message: err instanceof Error ? err.message : 'Connection test failed',
      })
    } finally {
      setTestingConn(false)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="border-b border-white/8 px-6 py-4">
        <h1 className="text-[15px] font-medium tracking-tight text-zinc-100">
          API Connections & Audit Logs
        </h1>
        <p className="mt-0.5 text-[12.5px] text-zinc-400">
          Server-side execution mode, AI provider bindings, Primavera P6 session-cookie auth, and execution audit history.
        </p>
      </header>

      <div className="mx-auto w-full max-w-3xl space-y-5 p-6">
        {/* Execution Mode Card */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-2 text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <h2 className="text-[13.5px] font-medium text-zinc-100">
                  Execution Safeguards & Mode
                </h2>
                <p className="mt-1 text-[12.5px] text-zinc-400">
                  Read-only GET allowlist enforced. Mock execution is active by default so all discovered Oracle P6 operations can be tested safely.
                </p>
              </div>
            </div>
            <span className="shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-medium text-emerald-300 uppercase">
              {status?.execution_mode ?? 'mock'} mode
            </span>
          </div>
        </section>

        {/* AI & Embedding Provider Card */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 p-5 space-y-4">
          <div className="flex items-center gap-2.5">
            <Cpu className="h-4 w-4 text-zinc-400" />
            <h2 className="text-[13.5px] font-medium text-zinc-100">
              AI & Embedding Providers (Server-Side)
            </h2>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-white/8 bg-zinc-950/70 p-3.5">
              <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
                Third-Party Cloud Provider
              </div>
              <div className="mt-1 font-mono text-[13px] text-zinc-100">
                {status?.ai_provider !== 'ollama'
                  ? `${status?.ai_provider ?? 'groq'} · ${status?.ai_model ?? 'openai/gpt-oss-120b'}`
                  : 'Optional cloud fallback'}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[12px]">
                {status?.ai_third_party_enabled === false ? (
                  <>
                    <PauseCircle className="h-3.5 w-3.5 text-zinc-400" />
                    <span className="text-zinc-400">
                      Turned off (AI_THIRD_PARTY_ENABLED=false)
                    </span>
                  </>
                ) : status?.cloud_ai_configured ? (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Cloud API key configured</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-amber-300">
                      Add AI_API_KEY / GROQ_API_KEY in .env
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="rounded-lg border border-white/8 bg-zinc-950/70 p-3.5">
              <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
                {status?.ai_third_party_enabled === false
                  ? 'Local Ollama Primary'
                  : 'Local Ollama Fallback'}
              </div>
              <div className="mt-1 font-mono text-[13px] text-zinc-100">
                ollama · {status?.ollama_model ?? 'qwen3.5:9b'}
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-[12px]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">
                  {status?.ai_third_party_enabled === false
                    ? 'Active local LLM mode'
                    : status?.ai_auto_fallback_local !== false
                      ? 'Auto-fallback on rate limit enabled'
                      : 'Manual local switching enabled'}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-white/8 bg-zinc-950/70 p-3.5">
            <div className="text-[11px] text-zinc-500 uppercase tracking-wider">
              Embedding Provider (pgvector)
            </div>
            <div className="mt-1 font-mono text-[12.5px] text-zinc-200">
              {status?.embedding_provider ?? 'fastembed_local'} ·{' '}
              {status?.embedding_model ?? 'BAAI/bge-small-en-v1.5'} ({status?.embedding_dimensions ?? 384}d)
            </div>
          </div>
        </section>

        {/* Live Primavera P6 Connection Card */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Server className="h-4 w-4 text-zinc-400" />
              <h2 className="text-[13.5px] font-medium text-zinc-100">
                Live Primavera P6 EPPM Connection (Phase 5)
              </h2>
            </div>
            <div className="flex items-center gap-2">
              {authSession?.authenticated ? (
                <>
                  <button
                    type="button"
                    disabled={testingConn}
                    onClick={() => void handleTestP6()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-zinc-950 px-2.5 py-1 text-[11.5px] text-zinc-200 transition-colors hover:border-white/20 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {testingConn ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                    Refresh P6 Session
                  </button>
                  <button
                    type="button"
                    onClick={onOpenLogin}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-zinc-950 px-2.5 py-1 text-[11.5px] text-zinc-200 transition-colors hover:border-white/20 hover:bg-zinc-900"
                  >
                    Switch User
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/25 bg-rose-500/10 px-2.5 py-1 text-[11.5px] text-rose-200 transition-colors hover:bg-rose-500/20"
                  >
                    <LogOut className="h-3 w-3" />
                    Sign out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={onOpenLogin}
                  className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/15 px-2.5 py-1 text-[11.5px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/25"
                >
                  <LogIn className="h-3 w-3" />
                  Sign in with Primavera P6
                </button>
              )}
              <span className="rounded border border-white/10 bg-zinc-950 px-2 py-0.5 font-mono text-[11px] text-zinc-400">
                {status?.live_p6_ready ? 'Live Ready' : 'Mock Only'}
              </span>
            </div>
          </div>

          <p className="text-[12.5px] text-zinc-400">
            Uses P6 <code className="font-mono text-zinc-200">POST /login?DatabaseName=...</code> with Base64{' '}
            <code className="font-mono text-zinc-200">authToken</code> header and caches the{' '}
            <code className="font-mono text-zinc-200">JSESSIONID</code> session cookie server-side.
          </p>

          <div className="space-y-2.5 rounded-lg border border-white/8 bg-zinc-950/80 p-4 font-mono text-[12px]">
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">P6_BASE_URL</span>
              <span className={status?.p6_base_url_configured ? 'text-emerald-400' : 'text-zinc-500'}>
                {status?.p6_base_url_configured ? 'Configured (server-side)' : 'Not configured yet'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">P6_AUTH_TYPE</span>
              <span className="text-zinc-200">{status?.p6_auth_type ?? 'session_cookie'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-400">P6_DATABASE_NAME</span>
              <span className={status?.p6_database_configured ? 'text-emerald-400' : 'text-zinc-500'}>
                {status?.p6_database_configured ? 'Configured' : 'Optional / default'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-zinc-400">
                <KeyRound className="h-3 w-3" />
                Active Session Identity
              </span>
              <span className={authSession?.authenticated ? 'text-emerald-400' : 'text-amber-300'}>
                {authSession?.authenticated
                  ? `Signed in as ${authSession.username}`
                  : 'Mock Guest (sign in for Live P6)'}
              </span>
            </div>
          </div>

          {testResult ? (
            <div
              className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-[12px] ${
                testResult.ok
                  ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                  : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>
                {testResult.message}
                {testResult.cookies && testResult.cookies.length > 0
                  ? ` (Cookies: ${testResult.cookies.join(', ')})`
                  : ''}
              </span>
            </div>
          ) : null}
        </section>

        {/* Execution Audit Logs */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Activity className="h-4 w-4 text-zinc-400" />
              <h2 className="text-[13.5px] font-medium text-zinc-100">
                Recent API Execution Logs
              </h2>
            </div>
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportTraces()}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-zinc-950 px-2.5 py-1 text-[11.5px] text-zinc-200 transition-colors hover:border-emerald-500/35 hover:text-emerald-300 disabled:opacity-40"
            >
              {exporting ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3" />}
              Export Study Traces (JSON)
            </button>
          </div>

          {logs.length === 0 ? (
            <p className="text-[12.5px] text-zinc-500">
              No API executions logged yet. Ask a question in AI Workspace to see audit records.
            </p>
          ) : (
            <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-zinc-950/70">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-[12px]"
                >
                  <div className="flex items-center gap-2">
                    <MethodBadge method={log.http_method} />
                    <span className="font-mono text-zinc-200">{log.operation_id}</span>
                    <span className="font-mono text-zinc-500">{log.endpoint_path}</span>
                    {!log.success ? (
                      <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                        failed
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2.5 font-mono text-[11px] text-zinc-400">
                    <span
                      className={
                        log.is_simulated ? 'text-amber-300' : 'text-emerald-300'
                      }
                    >
                      {log.execution_mode}
                    </span>
                    <span>{log.status_code ?? '—'}</span>
                    <span>{log.duration_ms ? `${log.duration_ms}ms` : ''}</span>
                    <span className="text-zinc-500">{formatRelativeDate(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* LLM Planner & Explainer Study Logs */}
        <section className="rounded-xl border border-white/8 bg-zinc-900/40 p-5 space-y-3">
          <div className="flex items-center gap-2.5">
            <BrainCircuit className="h-4 w-4 text-zinc-400" />
            <h2 className="text-[13.5px] font-medium text-zinc-100">
              LLM Decision & Telemetry Logs
            </h2>
          </div>

          {llmLogs.length === 0 ? (
            <p className="text-[12.5px] text-zinc-500">
              No LLM calls logged yet.
            </p>
          ) : (
            <div className="divide-y divide-white/6 rounded-lg border border-white/8 bg-zinc-950/70">
              {llmLogs.map((entry) => {
                const firstCall = entry.tool_calls?.[0]
                const reasonText =
                  typeof firstCall?.reason === 'string' ? firstCall.reason : null
                return (
                  <div key={entry.id} className="space-y-1 px-3.5 py-2.5 text-[12px]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded border border-white/10 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300">
                          {entry.purpose}
                        </span>
                        <span className="font-mono text-zinc-200">
                          {entry.provider} · {entry.model}
                        </span>
                        <span className="font-mono text-[11px] text-emerald-300/90">
                          {entry.tool_status}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 font-mono text-[11px] text-zinc-400">
                        <span>
                          {entry.estimated_input_tokens}→{entry.estimated_output_tokens} tok
                        </span>
                        <span>{entry.duration_ms}ms</span>
                        {entry.created_at ? (
                          <span className="text-zinc-500">
                            {formatRelativeDate(entry.created_at)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    {reasonText ? (
                      <div className="text-[11.5px] text-zinc-400">{reasonText}</div>
                    ) : null}
                    {entry.error_message ? (
                      <div className="font-mono text-[11px] text-rose-300">
                        {entry.error_message}
                      </div>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
