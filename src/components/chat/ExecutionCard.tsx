import * as Collapsible from '@radix-ui/react-collapsible'
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  FlaskConical,
  Layers,
  Radio,
  Search,
} from 'lucide-react'
import { useState } from 'react'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { MethodBadge } from '@/components/ui/MethodBadge'
import type { MessageMetadata } from '@/lib/api'
import { cn } from '@/lib/utils'

export function ExecutionCardSkeleton({ stageLabel }: { stageLabel: string | null }) {
  return (
    <div className="animate-message-in shimmer-surface overflow-hidden rounded-xl border border-white/8 bg-zinc-900/45 p-3.5 space-y-2.5">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          <span className="shimmer-text text-[12px] font-medium">
            {stageLabel || 'Discovering OpenAPI operations...'}
          </span>
        </div>
        <span className="h-4 w-16 rounded bg-white/6" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="h-3 rounded bg-white/[0.05]" />
        <div className="h-3 rounded bg-white/[0.04]" />
        <div className="h-3 rounded bg-white/[0.03]" />
      </div>
    </div>
  )
}

export function ExecutionCard({ metadata }: { metadata: MessageMetadata }) {
  const [candidatesOpen, setCandidatesOpen] = useState(false)
  const [responseOpen, setResponseOpen] = useState(true)

  const candidates = metadata.candidates ?? []
  const plan = metadata.plan
  const execList: NonNullable<MessageMetadata['execution']>[] =
    metadata.tool_steps && metadata.tool_steps.length > 0
      ? metadata.tool_steps.map((s) => s.execution)
      : metadata.execution
        ? [metadata.execution]
        : []
  const intent = metadata.intent_summary ?? plan?.intent_summary

  if (plan?.action === 'chat' || (!intent && candidates.length === 0 && !plan && execList.length === 0)) {
    return null
  }

  return (
    <div className="space-y-2.5">
      {/* Intent + Candidate Retrieval Collapsible */}
      {(intent || candidates.length > 0) && (
        <Collapsible.Root
          open={candidatesOpen}
          onOpenChange={setCandidatesOpen}
          className="animate-message-in overflow-hidden rounded-xl border border-white/8 bg-zinc-900/40 transition-colors hover:border-white/12"
        >
          <Collapsible.Trigger asChild>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left transition-colors hover:bg-white/[0.03]"
            >
              <div className="flex min-w-0 items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                <span className="truncate text-[12px] text-zinc-200">
                  {intent || 'Discovered API candidates'}
                </span>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {candidates.length > 0 ? (
                  <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-400">
                    {candidates.length} candidates
                  </span>
                ) : null}
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 text-zinc-500 transition-transform duration-200',
                    candidatesOpen && 'rotate-180',
                  )}
                />
              </div>
            </button>
          </Collapsible.Trigger>

          <Collapsible.Content className="collapsible-panel border-t border-white/6 bg-zinc-950/60 px-3.5 py-2.5">
            <div className="space-y-1.5">
              {candidates.map((c) => {
                const selected = plan?.operation_id === c.operation_id
                return (
                  <div
                    key={c.id}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-lg border px-2.5 py-1.5 text-[11.5px] transition-colors',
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
                    <div className="flex shrink-0 items-center gap-2 font-mono text-[10.5px] text-zinc-400">
                      <span title={`Semantic ${(c.semantic_score * 100).toFixed(0)}% · FTS ${(c.keyword_score * 100).toFixed(0)}%`}>
                        {(c.hybrid_score * 100).toFixed(0)}%
                      </span>
                      {selected ? (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                          selected
                        </span>
                      ) : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </Collapsible.Content>
        </Collapsible.Root>
      )}

      {/* Executed API Request & Response Card(s) */}
      {execList.map((exec, idx) => (
        <div
          key={exec.execution_id || `${exec.operation_id}-${idx}`}
          className="animate-message-in overflow-hidden rounded-xl border border-white/10 bg-zinc-900/60 transition-colors hover:border-white/15"
        >
          {/* Card Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/8 px-3.5 py-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <MethodBadge method={exec.http_method} />
              <span className="font-mono text-[12.5px] font-medium text-zinc-100">
                {exec.operation_id}
              </span>
              <span className="font-mono text-[11.5px] text-zinc-400">
                {exec.resolved_path}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10.5px]',
                  exec.is_simulated
                    ? 'border-amber-500/25 bg-amber-500/10 text-amber-300'
                    : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300',
                )}
              >
                {exec.is_simulated ? (
                  <>
                    <FlaskConical className="h-3 w-3" />
                    Mock · Simulated
                  </>
                ) : (
                  <>
                    <Radio className="h-3 w-3" />
                    Live P6
                  </>
                )}
              </span>

              <span className="inline-flex items-center gap-1 rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-300">
                <CheckCircle2 className="h-3 w-3" />
                {exec.status_code}
              </span>

              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-zinc-500">
                <Clock className="h-3 w-3" />
                {exec.duration_ms}ms
              </span>
            </div>
          </div>

          {/* Metadata Grid */}
          <div className="grid gap-2 border-b border-white/6 bg-zinc-950/50 px-3.5 py-2.5 text-[11.5px] sm:grid-cols-2">
            <div>
              <span className="text-zinc-500">System: </span>
              <span className="font-mono text-zinc-200">{exec.system_name}</span>
            </div>
            <div className="truncate">
              <span className="text-zinc-500">Target: </span>
              <span className="font-mono text-zinc-300" title={exec.request_url_preview}>
                {exec.request_url_preview}
              </span>
            </div>
            {Object.keys(exec.query_params || {}).length > 0 ? (
              <div className="sm:col-span-2 flex flex-wrap items-center gap-1.5">
                <span className="text-zinc-500">Validated Params:</span>
                {Object.entries(exec.query_params).map(([k, v]) => (
                  <span
                    key={k}
                    className="rounded border border-white/8 bg-zinc-900 px-1.5 py-0.5 font-mono text-[11px] text-zinc-300"
                  >
                    {k}={String(v)}
                  </span>
                ))}
              </div>
            ) : null}
          </div>

          {/* Simulated Notice */}
          {exec.is_simulated && exec.notice ? (
            <div className="flex items-center gap-2 border-b border-amber-500/15 bg-amber-500/[0.06] px-3.5 py-1.5 text-[11.5px] text-amber-200/90">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              <span>{exec.notice}</span>
            </div>
          ) : null}

          {/* Collapsible JSON Response Viewer */}
          <Collapsible.Root open={responseOpen} onOpenChange={setResponseOpen}>
            <Collapsible.Trigger asChild>
              <button
                type="button"
                className="flex w-full items-center justify-between px-3.5 py-2 text-[11.5px] text-zinc-400 transition-colors hover:bg-white/[0.02] hover:text-zinc-200"
              >
                <span className="flex items-center gap-1.5 font-mono">
                  <Layers className="h-3.5 w-3.5 text-zinc-500" />
                  Response Payload
                  {Array.isArray(exec.response_data) ? (
                    <span className="rounded bg-white/6 px-1.5 py-0.2 text-[10px] text-zinc-400">
                      {exec.response_data.length} records
                    </span>
                  ) : null}
                </span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 transition-transform duration-200',
                    responseOpen && 'rotate-180',
                  )}
                />
              </button>
            </Collapsible.Trigger>
            <Collapsible.Content className="collapsible-panel px-3 pb-3">
              <JsonViewer
                data={exec.response_data}
                title={exec.is_simulated ? 'Simulated JSON Response' : 'Live JSON Response'}
                maxHeightClass="max-h-72"
              />
            </Collapsible.Content>
          </Collapsible.Root>
        </div>
      ))}
    </div>
  )
}
