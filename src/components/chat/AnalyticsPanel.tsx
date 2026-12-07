import * as Collapsible from '@radix-ui/react-collapsible'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  GitBranch,
  SlidersHorizontal,
  XCircle,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ComputedAnalytics, InteractiveLinkEdge, InteractiveSliceRow } from '@/lib/api'
import { cn } from '@/lib/utils'

type PanelTab = 'overview' | 'forensics' | 'slice'

function fmtMoney(v: number | undefined): string {
  if (v === undefined || Number.isNaN(v)) return '—'
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(2)}M`
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(1)}K`
  return v.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

function runClientCpmShock(
  rows: InteractiveSliceRow[],
  links: InteractiveLinkEdge[],
  hpd: number,
  targetOid: string,
  slipDays: number,
): { baselineDays: number; simulatedDays: number; deltaDays: number; impactedCount: number } | null {
  if (rows.length < 2) return null
  const durMap = new Map<string, number>()
  const ids: string[] = []
  for (const r of rows) {
    if (r.oid === undefined || r.oid === null) continue
    const id = String(r.oid)
    ids.push(id)
    const d = r.status === 'completed' ? 0 : Math.max(0, (r.dur_h ?? 0) / Math.max(1, hpd))
    durMap.set(id, d)
  }
  if (ids.length < 2) return null

  const preds = new Map<string, Array<{ p: string; t: string; lagD: number }>>()
  const succs = new Map<string, string[]>()
  const indeg = new Map<string, number>()
  for (const id of ids) {
    preds.set(id, [])
    succs.set(id, [])
    indeg.set(id, 0)
  }
  for (const l of links) {
    const p = String(l.p)
    const s = String(l.s)
    if (!durMap.has(p) || !durMap.has(s) || p === s) continue
    preds.get(s)!.push({ p, t: l.t || 'FS', lagD: (l.lag_h ?? 0) / Math.max(1, hpd) })
    succs.get(p)!.push(s)
    indeg.set(s, (indeg.get(s) ?? 0) + 1)
  }

  const q: string[] = []
  for (const [id, deg] of indeg) {
    if (deg === 0) q.push(id)
  }
  const order: string[] = []
  while (q.length > 0) {
    const n = q.shift()!
    order.push(n)
    for (const s of succs.get(n) ?? []) {
      const nd = (indeg.get(s) ?? 1) - 1
      indeg.set(s, nd)
      if (nd === 0) q.push(s)
    }
  }
  if (order.length < ids.length) {
    const seen = new Set(order)
    for (const id of ids) if (!seen.has(id)) order.push(id)
  }

  function forwardPass(extraTarget: string, extraDays: number) {
    const es = new Map<string, number>()
    const ef = new Map<string, number>()
    for (const n of order) {
      const d = (durMap.get(n) ?? 0) + (n === extraTarget ? extraDays : 0)
      let startV = 0
      for (const e of preds.get(n) ?? []) {
        const peS = es.get(e.p) ?? 0
        const peF = ef.get(e.p) ?? 0
        let cand = peF + e.lagD
        if (e.t === 'SS') cand = peS + e.lagD
        else if (e.t === 'FF') cand = peF + e.lagD - d
        else if (e.t === 'SF') cand = peS + e.lagD - d
        if (cand > startV) startV = cand
      }
      es.set(n, startV)
      ef.set(n, startV + d)
    }
    let proj = 0
    for (const v of ef.values()) if (v > proj) proj = v
    return { proj, ef }
  }

  const base = forwardPass('', 0)
  const sim = forwardPass(targetOid, slipDays)
  let impacted = 0
  for (const id of order) {
    if ((sim.ef.get(id) ?? 0) > (base.ef.get(id) ?? 0) + 0.01) impacted += 1
  }
  return {
    baselineDays: Number(base.proj.toFixed(1)),
    simulatedDays: Number(sim.proj.toFixed(1)),
    deltaDays: Number((sim.proj - base.proj).toFixed(1)),
    impactedCount: impacted,
  }
}

export function AnalyticsPanel({ analytics }: { analytics: ComputedAnalytics }) {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<PanelTab>('overview')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [wbsFilter, setWbsFilter] = useState<string>('all')
  const [criticalOnly, setCriticalOnly] = useState(false)
  const [searchTerm, setSearchTerm] = useState('')
  const [hoverIdx, setHoverIdx] = useState<number | null>(null)

  const cost = analytics.cost_and_sizing
  const sched = analytics.schedule_health
  const forensics = analytics.forensics
  const cpm = analytics.cpm_simulation
  const dataset = analytics.interactive_dataset
  const evm = cost?.evm
  const scurve = cost?.scurve ?? []

  const defaultTargetOid = useMemo(() => {
    const serverOid = cpm?.what_if_scenario?.target_activity?.ObjectId
    if (serverOid !== undefined) return String(serverOid)
    const firstWithOid = dataset?.rows.find((r) => r.oid !== undefined && r.oid !== null)
    return firstWithOid?.oid !== undefined ? String(firstWithOid.oid) : ''
  }, [cpm, dataset])

  const [selectedTargetOid, setSelectedTargetOid] = useState<string>('')
  const [slipDays, setSlipDays] = useState<number>(5)

  const activeTargetOid = selectedTargetOid || defaultTargetOid

  const wbsOptions = useMemo(() => {
    if (!dataset?.rows) return []
    return Array.from(new Set(dataset.rows.map((r) => r.wbs).filter(Boolean))).slice(0, 30)
  }, [dataset])

  const filteredRows = useMemo(() => {
    if (!dataset?.rows) return []
    const q = searchTerm.trim().toLowerCase()
    return dataset.rows.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false
      if (wbsFilter !== 'all' && r.wbs !== wbsFilter) return false
      if (criticalOnly && (r.float_d === undefined || r.float_d > 0)) return false
      if (q && !r.code.toLowerCase().includes(q) && !r.name.toLowerCase().includes(q)) return false
      return true
    })
  }, [dataset, statusFilter, wbsFilter, criticalOnly, searchTerm])

  const sliceTotals = useMemo(() => {
    let budget = 0
    let actual = 0
    let floatSum = 0
    let floatCount = 0
    let maxSlip: number | null = null
    for (const r of filteredRows) {
      budget += r.budget ?? 0
      actual += r.actual ?? 0
      if (r.float_d !== undefined) {
        floatSum += r.float_d
        floatCount += 1
      }
      if (r.slip_d !== undefined && (maxSlip === null || r.slip_d > maxSlip)) {
        maxSlip = r.slip_d
      }
    }
    return {
      count: filteredRows.length,
      budget,
      actual,
      avgFloat: floatCount > 0 ? floatSum / floatCount : null,
      maxSlip,
    }
  }, [filteredRows])

  const liveWhatIf = useMemo(() => {
    if (!dataset || dataset.entity_type !== 'activities' || !activeTargetOid) return null
    return runClientCpmShock(
      dataset.rows,
      dataset.links ?? [],
      dataset.hours_per_day || 8,
      activeTargetOid,
      slipDays,
    )
  }, [dataset, activeTargetOid, slipDays])

  const grade = sched?.weighted_score?.grade
  const scorePts = sched?.weighted_score?.points
  const critCount = sched?.float_profile?.critical_count

  return (
    <Collapsible.Root
      open={open}
      onOpenChange={setOpen}
      className="overflow-hidden rounded-xl border border-emerald-500/20 bg-zinc-900/55 transition-colors hover:border-emerald-500/35"
    >
      <Collapsible.Trigger asChild>
        <button
          type="button"
          className="flex w-full items-center justify-between gap-3 px-3.5 py-2 text-left text-[12px] transition-colors hover:bg-white/[0.03]"
        >
          <div className="flex min-w-0 items-center gap-2">
            <BarChart3 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="font-medium text-zinc-200">P6 Analytics &amp; Forensics</span>
            <span className="hidden truncate text-[11px] text-zinc-500 sm:inline">
              Deterministic compute metrics
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 font-mono text-[10.5px]">
            {grade ? (
              <span
                className={cn(
                  'rounded px-1.5 py-0.5',
                  grade === 'A' || grade === 'B'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : grade === 'C'
                      ? 'bg-amber-500/15 text-amber-300'
                      : 'bg-red-500/15 text-red-300',
                )}
              >
                Grade {grade} ({scorePts}%)
              </span>
            ) : null}
            {evm?.cpi !== undefined ? (
              <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-sky-300">
                CPI {evm.cpi.toFixed(2)}
              </span>
            ) : null}
            {evm?.spi !== undefined ? (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">
                SPI {evm.spi.toFixed(2)}
              </span>
            ) : null}
            {critCount !== undefined ? (
              <span className="rounded bg-white/8 px-1.5 py-0.5 text-zinc-300">
                {critCount} critical
              </span>
            ) : null}
            <ChevronDown
              className={cn(
                'ml-1 h-3.5 w-3.5 text-zinc-400 transition-transform duration-200',
                open && 'rotate-180',
              )}
            />
          </div>
        </button>
      </Collapsible.Trigger>

      <Collapsible.Content className="collapsible-panel border-t border-white/8 bg-zinc-950/75 p-3.5 space-y-3.5">
        {analytics.data_date_mismatch_warning ? (
          <div className="flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11.5px] text-amber-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
            <span>{analytics.data_date_mismatch_warning}</span>
          </div>
        ) : null}

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-white/8 pb-2">
          <button
            type="button"
            onClick={() => setTab('overview')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors',
              tab === 'overview'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-200',
            )}
          >
            <Activity className="h-3 w-3" />
            EVM &amp; Overview
          </button>
          <button
            type="button"
            onClick={() => setTab('forensics')}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors',
              tab === 'forensics'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-200',
            )}
          >
            <GitBranch className="h-3 w-3" />
            DCMA &amp; Forensics
          </button>
          {dataset ? (
            <button
              type="button"
              onClick={() => setTab('slice')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11.5px] font-medium transition-colors',
                tab === 'slice'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'text-zinc-400 hover:bg-white/6 hover:text-zinc-200',
              )}
            >
              <SlidersHorizontal className="h-3 w-3" />
              Slice &amp; What-If ({dataset.rows.length})
            </button>
          ) : null}
        </div>

        {/* TAB 1: Overview, EVM + S-Curve + Float Histogram */}
        {tab === 'overview' ? (
          <div className="space-y-3.5">
            {evm ? (
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg border border-white/6 bg-zinc-900/60 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">BAC</div>
                    <div className="mt-0.5 font-mono text-[13px] font-semibold text-zinc-100">
                      {fmtMoney(evm.bac)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/6 bg-zinc-900/60 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">EV / AC</div>
                    <div className="mt-0.5 font-mono text-[13px] font-semibold text-zinc-100">
                      {fmtMoney(evm.ev)} / {fmtMoney(evm.ac)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/6 bg-zinc-900/60 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">EAC (CPI)</div>
                    <div className="mt-0.5 font-mono text-[13px] font-semibold text-sky-300">
                      {fmtMoney(evm.eac_cpi ?? evm.eac_at_completion)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-white/6 bg-zinc-900/60 p-2.5">
                    <div className="text-[10px] uppercase tracking-wider text-zinc-500">TCPI / EAC 80-20</div>
                    <div className="mt-0.5 font-mono text-[13px] font-semibold text-zinc-100">
                      {evm.tcpi_bac !== undefined ? evm.tcpi_bac.toFixed(2) : '—'} ·{' '}
                      {fmtMoney(evm.eac_composite_80_20 ?? evm.eac_cpi_spi)}
                    </div>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Cumulative S-Curve SVG Chart */}
            {scurve.length >= 2 ? (
              <div className="rounded-lg border border-white/6 bg-zinc-900/50 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-[11.5px] font-medium text-zinc-200">
                      Time-Phased S-Curve ({scurve[0].period} → {scurve[scurve.length - 1].period})
                    </div>
                    <p id="scurve-desc" className="text-[10.5px] text-zinc-500">
                      Cumulative Planned Value (PV), Earned Value (EV), and Actual Cost (AC) across periods.
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[10.5px] font-mono">
                    <span className="flex items-center gap-1 text-sky-300">
                      <span className="h-2 w-2 rounded-full bg-sky-400" /> PV
                    </span>
                    <span className="flex items-center gap-1 text-emerald-300">
                      <span className="h-2 w-2 rounded-full bg-emerald-400" /> EV
                    </span>
                    <span className="flex items-center gap-1 text-amber-300">
                      <span className="h-2 w-2 rounded-full bg-amber-400" /> AC
                    </span>
                  </div>
                </div>

                {(() => {
                  const maxVal = Math.max(
                    1,
                    ...scurve.map((d) => Math.max(d.cum_pv, d.cum_ev, d.cum_ac)),
                  )
                  const W = 520
                  const H = 130
                  const padX = 12
                  const padY = 12
                  const innerW = W - padX * 2
                  const innerH = H - padY * 2
                  const xAt = (i: number) =>
                    scurve.length === 1 ? padX + innerW / 2 : padX + (i / (scurve.length - 1)) * innerW
                  const yAt = (v: number) => padY + innerH - (v / maxVal) * innerH
                  const pathFor = (pick: (d: (typeof scurve)[number]) => number) =>
                    scurve
                      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(pick(d)).toFixed(1)}`)
                      .join(' ')

                  const activePoint = hoverIdx !== null ? scurve[hoverIdx] : scurve[scurve.length - 1]
                  return (
                    <div className="space-y-1.5">
                      <svg
                        viewBox={`0 0 ${W} ${H}`}
                        className="h-32 w-full overflow-visible"
                        role="img"
                        aria-describedby="scurve-desc"
                      >
                        {[0.25, 0.5, 0.75, 1].map((g) => (
                          <line
                            key={g}
                            x1={padX}
                            x2={W - padX}
                            y1={padY + innerH * (1 - g)}
                            y2={padY + innerH * (1 - g)}
                            stroke="rgba(255,255,255,0.06)"
                            strokeDasharray="3 3"
                          />
                        ))}
                        <path d={pathFor((d) => d.cum_pv)} fill="none" stroke="#38bdf8" strokeWidth="2" />
                        <path d={pathFor((d) => d.cum_ev)} fill="none" stroke="#34d399" strokeWidth="2" />
                        <path
                          d={pathFor((d) => d.cum_ac)}
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="1.75"
                          strokeDasharray="4 2"
                        />
                        {scurve.map((d, i) => (
                          <circle
                            key={d.period}
                            cx={xAt(i)}
                            cy={yAt(d.cum_pv)}
                            r={hoverIdx === i ? 4 : 2.5}
                            fill="#38bdf8"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoverIdx(i)}
                            onMouseLeave={() => setHoverIdx(null)}
                          />
                        ))}
                      </svg>
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-zinc-950/70 px-2.5 py-1 font-mono text-[10.5px] text-zinc-400">
                        <span>Period: {activePoint.period}</span>
                        <span>
                          Cum PV {fmtMoney(activePoint.cum_pv)} · EV {fmtMoney(activePoint.cum_ev)} · AC{' '}
                          {fmtMoney(activePoint.cum_ac)}
                        </span>
                      </div>
                    </div>
                  )
                })()}
              </div>
            ) : null}

            {/* Float Distribution Histogram */}
            {sched?.float_profile?.buckets ? (
              <div className="rounded-lg border border-white/6 bg-zinc-900/50 p-3 space-y-2">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="font-medium text-zinc-200">Total Float Distribution (Days)</span>
                  <span className="font-mono text-[10.5px] text-zinc-400">
                    Min {sched.float_profile.min_float_d}d · Max {sched.float_profile.max_float_d}d
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {Object.entries(sched.float_profile.buckets).map(([label, cnt]) => {
                    const total = Math.max(
                      1,
                      Object.values(sched.float_profile!.buckets).reduce((a, b) => a + b, 0),
                    )
                    const pct = Math.round((cnt / total) * 100)
                    return (
                      <div key={label} className="space-y-1 text-center">
                        <div className="flex h-12 items-end justify-center rounded bg-zinc-950/80 p-1">
                          <div
                            className={cn(
                              'w-full rounded-sm transition-all',
                              label === '<0d'
                                ? 'bg-red-400/80'
                                : label === '0d'
                                  ? 'bg-amber-400/80'
                                  : label === '>44d'
                                    ? 'bg-sky-400/75'
                                    : 'bg-emerald-400/75',
                            )}
                            style={{ height: `${Math.max(cnt > 0 ? 14 : 2, pct)}%` }}
                          />
                        </div>
                        <div className="font-mono text-[10px] text-zinc-300">{label}</div>
                        <div className="font-mono text-[10px] text-zinc-500">{cnt}</div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {/* Earliest Deadlines / Top Sizing Summary */}
            {sched?.earliest_deadlines?.length ? (
              <div className="rounded-lg border border-white/6 bg-zinc-900/50 p-3">
                <div className="mb-1.5 text-[11.5px] font-medium text-zinc-200">
                  Earliest Project Deadlines
                </div>
                <div className="space-y-1 font-mono text-[11px]">
                  {sched.earliest_deadlines.slice(0, 5).map((d, i) => (
                    <div key={i} className="flex items-center justify-between text-zinc-300">
                      <span className="truncate pr-2">
                        {String(d.Id ?? '')} {String(d.Name ?? '')}
                      </span>
                      <span className="shrink-0 text-emerald-300">{String(d.finish ?? '')}</span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* TAB 2: DCMA & Forensics */}
        {tab === 'forensics' ? (
          <div className="space-y-3">
            {forensics?.performance_indices ? (
              <div className="flex flex-wrap gap-2 font-mono text-[11px]">
                {forensics.performance_indices.cpli !== undefined ? (
                  <span className="rounded border border-white/8 bg-zinc-900 px-2.5 py-1 text-zinc-200">
                    CPLI: <strong className="text-sky-300">{forensics.performance_indices.cpli}</strong>
                  </span>
                ) : null}
                {forensics.performance_indices.bei !== undefined ? (
                  <span className="rounded border border-white/8 bg-zinc-900 px-2.5 py-1 text-zinc-200">
                    BEI: <strong className="text-emerald-300">{forensics.performance_indices.bei}</strong>
                  </span>
                ) : null}
                {sched?.out_of_sequence_count ? (
                  <span className="rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                    Out-of-sequence links: <strong>{sched.out_of_sequence_count}</strong>
                  </span>
                ) : null}
              </div>
            ) : null}

            {sched?.dcma_checks ? (
              <div className="overflow-x-auto rounded-lg border border-white/8">
                <table className="w-full text-left text-[11px]">
                  <caption className="sr-only">DCMA schedule quality indicators</caption>
                  <thead className="bg-zinc-900/90 text-zinc-400">
                    <tr>
                      <th scope="col" className="px-2.5 py-1.5 font-medium">
                        Indicator
                      </th>
                      <th scope="col" className="px-2.5 py-1.5 font-medium">
                        Metric
                      </th>
                      <th scope="col" className="px-2.5 py-1.5 font-medium">
                        Status
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/6 bg-zinc-950/60 font-mono">
                    {Object.entries(sched.dcma_checks).map(([k, info]) => (
                      <tr key={k}>
                        <td className="px-2.5 py-1.5 text-zinc-200">{k}</td>
                        <td className="px-2.5 py-1.5 text-zinc-400">
                          {info.value !== undefined
                            ? info.value
                            : `${info.count ?? 0}/${info.out_of ?? 0} (${info.pct ?? 0}%)`}
                        </td>
                        <td className="px-2.5 py-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px]',
                              info.pass
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-red-500/15 text-red-300',
                            )}
                          >
                            {info.pass ? (
                              <CheckCircle2 className="h-2.5 w-2.5" />
                            ) : (
                              <XCircle className="h-2.5 w-2.5" />
                            )}
                            {info.pass ? 'PASS' : 'FLAG'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}

            {forensics?.driving_path_summary?.length ? (
              <div className="rounded-lg border border-white/8 bg-zinc-900/50 p-3 space-y-1.5">
                <div className="text-[11.5px] font-medium text-zinc-200">
                  Controlling Driving Chain (Predecessor → Target)
                </div>
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px]">
                  {forensics.driving_path_summary.map((node, i) => (
                    <div key={i} className="flex items-center gap-1.5">
                      <span className="rounded border border-white/10 bg-zinc-950 px-2 py-0.5 text-zinc-200">
                        {String(node.ActivityId ?? node.Id ?? node.ObjectId)}
                        {node.total_float_d !== undefined ? ` (${node.total_float_d}d)` : ''}
                      </span>
                      {i < forensics.driving_path_summary!.length - 1 ? (
                        <span className="text-emerald-400">→</span>
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {forensics?.redundant_fs_links ? (
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/8 p-2.5 text-[11px] text-amber-200">
                <div className="font-medium">
                  Redundant Transitive FS Links: {forensics.redundant_fs_links.count}
                </div>
                <div className="mt-1 font-mono text-[10.5px] text-amber-200/80">
                  {forensics.redundant_fs_links.examples
                    .slice(0, 4)
                    .map((ex) => `${ex.from} → ${ex.to} (via ${ex.via})`)
                    .join(' · ')}
                </div>
              </div>
            ) : null}

            {forensics?.slip_decomposition?.length ? (
              <div className="rounded-lg border border-white/8 bg-zinc-900/50 p-2.5 space-y-1.5">
                <div className="text-[11.5px] font-medium text-zinc-200">
                  Top Working-Day Slips (Start Var + Dur Δ = Finish Var)
                </div>
                <div className="space-y-1 font-mono text-[10.5px]">
                  {forensics.slip_decomposition.slice(0, 5).map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between text-zinc-300">
                      <span className="truncate pr-2">
                        {String(s.ActivityId ?? s.Id ?? '')} {String(s.Name ?? '')}
                      </span>
                      <span className="shrink-0 text-amber-300">
                        {String(s.start_var_workdays)}d + {String(s.duration_delta_workdays)}d ={' '}
                        {String(s.finish_var_workdays)}d
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* TAB 3: Interactive Client-Side Slice + In-Memory What-If CPM */}
        {tab === 'slice' && dataset ? (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter ID or Name..."
                className="rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-[11.5px] text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/40 focus:outline-none"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-[11.5px] text-zinc-100 focus:border-emerald-500/40 focus:outline-none"
              >
                <option value="all">All Statuses</option>
                <option value="not_started">Not Started</option>
                <option value="in_progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
              <select
                value={wbsFilter}
                onChange={(e) => setWbsFilter(e.target.value)}
                aria-label="Filter by WBS"
                className="rounded-md border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-[11.5px] text-zinc-100 focus:border-emerald-500/40 focus:outline-none"
              >
                <option value="all">All WBS / Groups</option>
                {wbsOptions.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-zinc-300">
                <input
                  type="checkbox"
                  checked={criticalOnly}
                  onChange={(e) => setCriticalOnly(e.target.checked)}
                  className="rounded border-white/20 bg-zinc-900 accent-emerald-500"
                />
                Critical / Negative Float Only (≤ 0d)
              </label>
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10.5px] text-zinc-300">
                <span className="rounded bg-zinc-900 px-2 py-0.5">{sliceTotals.count} rows</span>
                {sliceTotals.budget > 0 ? (
                  <span className="rounded bg-zinc-900 px-2 py-0.5">
                    Budget {fmtMoney(sliceTotals.budget)}
                  </span>
                ) : null}
                {sliceTotals.avgFloat !== null ? (
                  <span className="rounded bg-zinc-900 px-2 py-0.5">
                    Avg Float {sliceTotals.avgFloat.toFixed(1)}d
                  </span>
                ) : null}
              </div>
            </div>

            {/* Client-Side What-If Slip Shock Simulator */}
            {dataset.entity_type === 'activities' && (liveWhatIf || cpm) ? (
              <div className="rounded-lg border border-sky-500/25 bg-sky-500/6 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px]">
                  <span className="font-medium text-sky-200">In-Memory What-If CPM &amp; Risk</span>
                  {cpm?.monte_carlo_risk ? (
                    <span className="font-mono text-[10.5px] text-zinc-300">
                      PERT P50 {cpm.monte_carlo_risk.p50_days}d · P80 {cpm.monte_carlo_risk.p80_days}d · P95{' '}
                      {cpm.monte_carlo_risk.p95_days}d
                    </span>
                  ) : null}
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    value={activeTargetOid}
                    onChange={(e) => setSelectedTargetOid(e.target.value)}
                    aria-label="Target activity for what-if shock"
                    className="rounded-md border border-white/10 bg-zinc-950 px-2 py-1 text-[11px] text-zinc-100"
                  >
                    {dataset.rows
                      .filter((r) => r.oid !== undefined && r.oid !== null)
                      .slice(0, 40)
                      .map((r) => (
                        <option key={String(r.oid)} value={String(r.oid)}>
                          {r.code || String(r.oid)} — {r.name}
                        </option>
                      ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={30}
                      step={1}
                      value={slipDays}
                      onChange={(e) => setSlipDays(Number(e.target.value))}
                      aria-label="Injected slip days"
                      className="flex-1 accent-sky-400"
                    />
                    <span className="w-12 text-right font-mono text-[11px] text-sky-300">
                      +{slipDays}d
                    </span>
                  </div>
                </div>
                {liveWhatIf ? (
                  <div className="flex flex-wrap gap-3 font-mono text-[10.5px] text-zinc-300">
                    <span>Baseline: {liveWhatIf.baselineDays}d</span>
                    <span>Simulated: {liveWhatIf.simulatedDays}d</span>
                    <span className={liveWhatIf.deltaDays > 0 ? 'text-amber-300' : 'text-emerald-300'}>
                      Project Δ: +{liveWhatIf.deltaDays}d
                    </span>
                    <span>Impacted downstream: {liveWhatIf.impactedCount}</span>
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="max-h-48 overflow-auto rounded-lg border border-white/8">
              <table className="w-full text-left text-[11px]">
                <thead className="sticky top-0 bg-zinc-900 text-zinc-400">
                  <tr>
                    <th className="px-2.5 py-1.5 font-medium">ID / Name</th>
                    <th className="px-2.5 py-1.5 font-medium">Status</th>
                    <th className="px-2.5 py-1.5 font-medium text-right">Float / Budget</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/6 bg-zinc-950/60 font-mono">
                  {filteredRows.slice(0, 25).map((r, i) => (
                    <tr key={`${r.code}-${i}`} className="hover:bg-white/[0.02]">
                      <td className="px-2.5 py-1.5 text-zinc-200">
                        <span className="text-emerald-300">{r.code}</span>{' '}
                        <span className="font-sans text-zinc-400">{r.name}</span>
                      </td>
                      <td className="px-2.5 py-1.5 text-zinc-400">{r.status}</td>
                      <td className="px-2.5 py-1.5 text-right text-zinc-300">
                        {r.float_d !== undefined
                          ? `${r.float_d}d`
                          : r.budget !== undefined
                            ? fmtMoney(r.budget)
                            : r.finish || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
