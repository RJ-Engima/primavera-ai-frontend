import * as Collapsible from '@radix-ui/react-collapsible'
import {
  AlertCircle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Code2,
  Cpu,
  FlaskConical,
  Loader2,
  Radio,
  RotateCcw,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { MethodBadge } from '@/components/ui/MethodBadge'
import type { ExecutionTrace, FailedAttemptTrace, MessageMetadata } from '@/lib/api'
import { cn } from '@/lib/utils'

const WORKFLOW_STAGES = [
  { id: 'retrieving', label: 'Discover' },
  { id: 'selecting', label: 'Plan' },
  { id: 'validating', label: 'Validate' },
  { id: 'executing', label: 'Execute' },
  { id: 'summarizing', label: 'Answer' },
] as const

interface ReasoningTraceProps {
  metadata: MessageMetadata
  isStreaming: boolean
  stageId: string | null
  stageLabel: string | null
}

export function ReasoningTrace({
  metadata,
  isStreaming,
  stageId,
  stageLabel,
}: ReasoningTraceProps) {
  const [traceOpen, setTraceOpen] = useState(false)
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [decisionsOpen, setDecisionsOpen] = useState(false)
  const [openJsonIdx, setOpenJsonIdx] = useState<number | null>(null)

  const candidates = metadata.candidates ?? []
  const plan = metadata.plan
  const decisionTrace = metadata.decision_trace ?? []
  const validationWarnings = metadata.validation_warnings ?? []
  const execList: NonNullable<MessageMetadata['execution']>[] =
    metadata.tool_steps && metadata.tool_steps.length > 0
      ? metadata.tool_steps.map((s) => s.execution)
      : metadata.execution
        ? [metadata.execution]
        : []
  const failedSteps: FailedAttemptTrace[] = metadata.failed_steps ?? []
  const intent = metadata.intent_summary ?? plan?.intent_summary

  // Nothing to show for pure conversational greetings once finished
  if (
    !isStreaming &&
    (plan?.action === 'chat' ||
      (!intent &&
        candidates.length === 0 &&
        !plan &&
        execList.length === 0 &&
        failedSteps.length === 0))
  ) {
    return null
  }

  const currentIdx = WORKFLOW_STAGES.findIndex((s) => s.id === stageId)
  const lastExec = execList[execList.length - 1]
  const lastFailed = failedSteps[failedSteps.length - 1]
  const totalStepCount = execList.length + failedSteps.length
  const hasTraceContent = Boolean(
    intent || candidates.length > 0 || execList.length > 0 || failedSteps.length > 0,
  )

  type TimelineEntry =
    | { kind: 'exec'; step: number; order: number; exec: ExecutionTrace }
    | { kind: 'failed'; step: number; order: number; attempt: FailedAttemptTrace }

  const timeline: TimelineEntry[] = [
    ...failedSteps.map((attempt, idx) => ({
      kind: 'failed' as const,
      step: attempt.step || idx + 1,
      order: idx,
      attempt,
    })),
    ...execList.map((exec, idx) => ({
      kind: 'exec' as const,
      step: exec.step ?? failedSteps.length + idx + 1,
      order: failedSteps.length + idx,
      exec,
    })),
  ].sort((a, b) => (a.step !== b.step ? a.step - b.step : a.order - b.order))

  return (
    <div className="space-y-2">
      {/* Single unified Reasoning / Plan / Execution status trigger */}
      <Collapsible.Root
        open={traceOpen}
        onOpenChange={setTraceOpen}
        className="overflow-hidden rounded-xl border border-white/8 bg-zinc-900/45 transition-colors hover:border-white/12"
      >
        <Collapsible.Trigger asChild>
          <button
            type="button"
            disabled={!hasTraceContent && !isStreaming}
            className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[12px] transition-colors hover:bg-white/[0.025]"
          >
            <div className="flex min-w-0 items-center gap-2">
              {isStreaming ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-emerald-400" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
              )}

              {isStreaming ? (
                <span className="shimmer-text truncate font-medium">
                  {stageLabel || 'Thinking...'}
                </span>
              ) : lastExec ? (
                <span className="flex min-w-0 items-center gap-2 truncate text-zinc-300">
                  <span>Executed</span>
                  <code className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[11px] text-emerald-300">
                    {lastExec.http_method} {lastExec.resolved_path}
                  </code>
                  {totalStepCount > 1 ? (
                    <span className="text-zinc-500">({totalStepCount} steps)</span>
                  ) : null}
                </span>
              ) : lastFailed ? (
                <span className="flex min-w-0 items-center gap-2 truncate text-rose-300">
                  <span>Failed</span>
                  <code className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-[11px] text-rose-200">
                    {lastFailed.operation_id || lastFailed.endpoint_path || 'API call'}
                  </code>
                </span>
              ) : (
                <span className="truncate text-zinc-300">
                  {intent || 'Reasoning trace'}
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {failedSteps.length > 0 && !isStreaming ? (
                <span
                  title="Inspect failed API attempts and self-corrections"
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px]',
                    lastExec && metadata.status !== 'error'
                      ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-300',
                  )}
                >
                  <RotateCcw className="h-2.5 w-2.5" />
                  {failedSteps.length}{' '}
                  {lastExec && metadata.status !== 'error'
                    ? failedSteps.length === 1
                      ? 'retry'
                      : 'retries'
                    : failedSteps.length === 1
                      ? 'failed step'
                      : 'failed steps'}
                </span>
              ) : null}

              {lastExec && !isStreaming ? (
                <span
                  className={cn(
                    'hidden items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] sm:inline-flex',
                    lastExec.is_simulated
                      ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                      : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
                  )}
                >
                  {lastExec.is_simulated ? (
                    <>
                      <FlaskConical className="h-2.5 w-2.5" />
                      Mock
                    </>
                  ) : (
                    <>
                      <Radio className="h-2.5 w-2.5" />
                      Live
                    </>
                  )}
                </span>
              ) : null}

              {metadata.fallback_used ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/25 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                  <Cpu className="h-2.5 w-2.5" />
                  Local fallback
                </span>
              ) : null}

              {lastExec && !isStreaming ? (
                <span className="font-mono text-[10.5px] text-zinc-500">
                  {lastExec.status_code} · {lastExec.duration_ms}ms
                </span>
              ) : null}

              {hasTraceContent || isStreaming ? (
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 text-zinc-500 transition-transform duration-200',
                    traceOpen && 'rotate-180',
                  )}
                />
              ) : null}
            </div>
          </button>
        </Collapsible.Trigger>

        {/* Compact stage progress bar while streaming */}
        {isStreaming ? (
          <div className="flex flex-wrap items-center gap-1.5 border-t border-white/6 bg-zinc-950/40 px-3.5 py-1.5">
            {WORKFLOW_STAGES.map((stage, idx) => {
              const isDone = currentIdx > idx
              const isActive = currentIdx === idx
              return (
                <div key={stage.id} className="flex items-center gap-1">
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] transition-colors',
                      isActive
                        ? 'bg-emerald-500/15 text-emerald-300 font-medium'
                        : isDone
                          ? 'text-emerald-400/80'
                          : 'text-zinc-600',
                    )}
                  >
                    {isDone ? <Check className="h-2.5 w-2.5" /> : null}
                    {stage.label}
                  </span>
                  {idx < WORKFLOW_STAGES.length - 1 ? (
                    <span className="text-[10px] text-zinc-700">›</span>
                  ) : null}
                </div>
              )
            })}
          </div>
        ) : null}

        <Collapsible.Content className="collapsible-panel border-t border-white/6 bg-zinc-950/60 px-3.5 py-3 space-y-3">
          {intent ? (
            <div className="text-[12px] text-zinc-300">
              <span className="font-medium text-zinc-400">Intent: </span>
              {intent}
            </div>
          ) : null}

          {/* Sources / Discovered API Candidates */}
          {candidates.length > 0 ? (
            <Collapsible.Root open={sourcesOpen} onOpenChange={setSourcesOpen}>
              <Collapsible.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/8 bg-zinc-900/70 px-2.5 py-1 text-[11.5px] text-zinc-300 transition-colors hover:border-white/15"
                >
                  <BookOpen className="h-3 w-3 text-emerald-400" />
                  <span>Sources ({candidates.length} API operations)</span>
                  <ChevronDown
                    className={cn(
                      'h-3 w-3 text-zinc-500 transition-transform duration-150',
                      sourcesOpen && 'rotate-180',
                    )}
                  />
                </button>
              </Collapsible.Trigger>
              <Collapsible.Content className="collapsible-panel mt-2 space-y-1">
                {candidates.map((c) => {
                  const selected = plan?.operation_id === c.operation_id
                  return (
                    <div
                      key={c.id}
                      className={cn(
                        'flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[11px]',
                        selected
                          ? 'border-emerald-500/30 bg-emerald-500/8'
                          : 'border-white/6 bg-zinc-900/40',
                      )}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <MethodBadge method={c.http_method} />
                        <span className="truncate font-mono text-zinc-200">
                          {c.operation_id}
                        </span>
                        <span className="hidden truncate font-mono text-zinc-500 sm:inline">
                          {c.endpoint_path}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-zinc-400">
                        {(c.hybrid_score * 100).toFixed(0)}%
                      </span>
                    </div>
                  )
                })}
              </Collapsible.Content>
            </Collapsible.Root>
          ) : null}

          {/* Chronological API Steps (including failed & self-corrected attempts) */}
          {timeline.map((entry, idx) => {
            if (entry.kind === 'failed') {
              const { attempt } = entry
              return (
                <div
                  key={`failed-${attempt.step}-${idx}`}
                  className="overflow-hidden rounded-lg border border-rose-500/25 bg-rose-500/[0.05]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                        Step {entry.step}
                      </span>
                      <MethodBadge method={attempt.http_method || 'GET'} />
                      <span className="font-mono font-medium text-zinc-100">
                        {attempt.operation_id || 'Unknown operation'}
                      </span>
                      {attempt.endpoint_path ? (
                        <span className="font-mono text-zinc-400">{attempt.endpoint_path}</span>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[10.5px]">
                      {attempt.will_retry ? (
                        <span className="inline-flex items-center gap-1 rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                          <RotateCcw className="h-2.5 w-2.5" />
                          Self-corrected #{attempt.retry_number ?? ''}
                        </span>
                      ) : null}
                      <span className="inline-flex items-center gap-1 text-rose-300">
                        <AlertCircle className="h-3 w-3" />
                        {attempt.error_type === 'validation' ? 'Validation error' : 'API error'}
                      </span>
                    </div>
                  </div>

                  {attempt.query_params && Object.keys(attempt.query_params).length > 0 ? (
                    <div className="flex flex-wrap items-center gap-1.5 border-t border-rose-500/15 px-3 py-1.5 text-[11px]">
                      <span className="text-zinc-500">Params:</span>
                      {Object.entries(attempt.query_params).map(([k, v]) => (
                        <code
                          key={k}
                          className="rounded border border-white/8 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300"
                        >
                          {k}={String(v)}
                        </code>
                      ))}
                    </div>
                  ) : null}

                  <div className="border-t border-rose-500/15 px-3 py-2 font-mono text-[11px] leading-relaxed text-rose-200/90">
                    {attempt.error}
                  </div>
                </div>
              )
            }

            const { exec } = entry
            const jsonOpen = openJsonIdx === idx
            return (
              <div
                key={exec.execution_id || `${exec.operation_id}-${idx}`}
                className="overflow-hidden rounded-lg border border-white/8 bg-zinc-900/50"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-[11.5px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                      Step {entry.step}
                    </span>
                    <MethodBadge method={exec.http_method} />
                    <span className="font-mono font-medium text-zinc-100">
                      {exec.operation_id}
                    </span>
                    <span className="font-mono text-zinc-400">{exec.resolved_path}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[10.5px] text-zinc-400">
                    <span className="inline-flex items-center gap-1 text-emerald-300">
                      <CheckCircle2 className="h-3 w-3" />
                      {exec.status_code}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {exec.duration_ms}ms
                    </span>
                  </div>
                </div>

                {Object.keys(exec.query_params || {}).length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-white/6 px-3 py-1.5 text-[11px]">
                    <span className="text-zinc-500">Params:</span>
                    {Object.entries(exec.query_params).map(([k, v]) => (
                      <code
                        key={k}
                        className="rounded border border-white/8 bg-zinc-950 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300"
                      >
                        {k}={String(v)}
                      </code>
                    ))}
                  </div>
                ) : null}

                {exec.is_simulated && exec.notice ? (
                  <div className="flex items-center gap-1.5 border-t border-amber-500/15 bg-amber-500/[0.05] px-3 py-1.5 text-[11px] text-amber-200/90">
                    <AlertCircle className="h-3 w-3 shrink-0 text-amber-400" />
                    <span>{exec.notice}</span>
                  </div>
                ) : null}

                <div className="border-t border-white/6 px-3 py-1.5">
                  <button
                    type="button"
                    onClick={() => setOpenJsonIdx(jsonOpen ? null : idx)}
                    className="inline-flex items-center gap-1.5 text-[11px] font-mono text-zinc-400 transition-colors hover:text-zinc-200"
                  >
                    <Code2 className="h-3 w-3 text-emerald-400" />
                    <span>
                      {jsonOpen ? 'Hide JSON response' : 'View JSON response'}
                      {Array.isArray(exec.response_data)
                        ? ` (${exec.response_data.length} records)`
                        : ''}
                    </span>
                  </button>
                  {jsonOpen ? (
                    <div className="mt-2">
                      <JsonViewer
                        data={exec.response_data}
                        title={exec.is_simulated ? 'Simulated JSON' : 'Live P6 JSON'}
                        maxHeightClass="max-h-64"
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            )
          })}

          {/* Validation Repairs & Full Planner Decision Trace for Study */}
          {validationWarnings.length > 0 ? (
            <div className="rounded-lg border border-amber-500/20 bg-amber-500/[0.04] px-3 py-2 text-[11px] text-amber-200/90 space-y-1">
              <div className="font-mono text-[10.5px] uppercase tracking-wider text-amber-300">
                Auto-Repaired Syntax ({validationWarnings.length})
              </div>
              {validationWarnings.map((w, i) => (
                <div key={i} className="font-mono text-[10.5px]">
                  {w}
                </div>
              ))}
            </div>
          ) : null}

          {decisionTrace.length > 0 ? (
            <Collapsible.Root open={decisionsOpen} onOpenChange={setDecisionsOpen}>
              <Collapsible.Trigger asChild>
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-md border border-white/8 bg-zinc-900/70 px-2.5 py-1 text-[11.5px] text-zinc-300 transition-colors hover:border-white/15"
                >
                  <Sparkles className="h-3 w-3 text-emerald-400" />
                  <span>Planner Decisions ({decisionTrace.length})</span>
                  <ChevronDown
                    className={cn(
                      'h-3 w-3 text-zinc-500 transition-transform duration-150',
                      decisionsOpen && 'rotate-180',
                    )}
                  />
                </button>
              </Collapsible.Trigger>
              <Collapsible.Content className="collapsible-panel mt-2 space-y-1.5">
                {decisionTrace.map((d, idx) => (
                  <div
                    key={`dec-${d.step}-${idx}`}
                    className="rounded-lg border border-white/6 bg-zinc-900/45 px-3 py-2 text-[11px] space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 font-mono">
                      <span className="text-zinc-200">
                        Step {d.step} · {d.action}
                        {d.selected_operation_id ? ` -> ${d.selected_operation_id}` : ''}
                      </span>
                      <span className="text-zinc-500">
                        {d.outcome || 'ok'}
                        {d.duration_ms ? ` · ${d.duration_ms}ms` : ''}
                        {d.model ? ` · ${d.model}` : ''}
                      </span>
                    </div>
                    {d.reason ? (
                      <div className="text-zinc-400 leading-relaxed">{d.reason}</div>
                    ) : null}
                    {d.thinking ? (
                      <div className="rounded border border-white/6 bg-zinc-950/70 px-2 py-1.5 font-mono text-[10.5px] text-zinc-400 whitespace-pre-wrap">
                        {d.thinking}
                      </div>
                    ) : null}
                  </div>
                ))}
              </Collapsible.Content>
            </Collapsible.Root>
          ) : null}
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  )
}
