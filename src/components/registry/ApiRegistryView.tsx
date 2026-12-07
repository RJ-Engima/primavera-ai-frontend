import {
  ChevronLeft,
  ChevronRight,
  Database,
  Filter,
  Loader2,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { startTransition, useEffect, useState, ViewTransition } from 'react'
import { JsonViewer } from '@/components/ui/JsonViewer'
import { MethodBadge } from '@/components/ui/MethodBadge'
import {
  api,
  type ApiOperationDetail,
  type ApiOperationSummary,
  type EmbeddingStatus,
  type RegistryStats,
  type SearchHit,
} from '@/lib/api'
import { cn } from '@/lib/utils'

const METHODS = ['ALL', 'GET', 'POST', 'PUT', 'DELETE'] as const
const PAGE_SIZE = 30

export function ApiRegistryView({
  onGoToDocs,
  refreshToken,
}: {
  onGoToDocs: () => void
  refreshToken: number
}) {
  const [stats, setStats] = useState<RegistryStats | null>(null)
  const [embStatus, setEmbStatus] = useState<EmbeddingStatus | null>(null)
  const [syncingEmbeddings, setSyncingEmbeddings] = useState(false)

  const [items, setItems] = useState<ApiOperationSummary[]>([])
  const [hybridHits, setHybridHits] = useState<SearchHit[] | null>(null)
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [searchMode, setSearchMode] = useState<'filter' | 'hybrid'>('hybrid')
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [selectedMethod, setSelectedMethod] = useState<string>('ALL')
  const [selectedTag, setSelectedTag] = useState<string>('')
  const [page, setPage] = useState(0)

  const [selectedOpId, setSelectedOpId] = useState<string | null>(null)
  const [opDetail, setOpDetail] = useState<ApiOperationDetail | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedQuery(query)
      setPage(0)
    }, 220)
    return () => window.clearTimeout(t)
  }, [query])

  useEffect(() => {
    let active = true
    Promise.all([api.getRegistryStats(), api.getEmbeddingStatus()])
      .then(([s, emb]) => {
        if (!active) return
        setStats(s)
        setEmbStatus(emb)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [refreshToken])

  useEffect(() => {
    let active = true
    const trimmed = debouncedQuery.trim()

    if (searchMode === 'hybrid' && trimmed.length > 0) {
      api
        .hybridSearch({
          q: trimmed,
          mode: 'hybrid',
          http_method: selectedMethod === 'ALL' ? undefined : selectedMethod,
          limit: 15,
        })
        .then((res) => {
          if (!active) return
          setHybridHits(res.results)
          setTotal(res.results.length)
          setError(null)
        })
        .catch((err) => {
          if (!active) return
          setError(err instanceof Error ? err.message : 'Hybrid search failed')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
      return () => {
        active = false
      }
    }

    api
      .listOperations({
        http_method: selectedMethod === 'ALL' ? undefined : selectedMethod,
        tag: selectedTag || undefined,
        q: trimmed || undefined,
        limit: PAGE_SIZE,
        offset: page * PAGE_SIZE,
      })
      .then((res) => {
        if (!active) return
        setHybridHits(null)
        setItems(res.items)
        setTotal(res.total)
        setError(null)
      })
      .catch((err) => {
        if (!active) return
        setError(err instanceof Error ? err.message : 'Failed to load operations')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [searchMode, selectedMethod, selectedTag, debouncedQuery, page, refreshToken])

  async function handleSyncEmbeddings() {
    setSyncingEmbeddings(true)
    try {
      await api.syncEmbeddings({ force: false })
      const updated = await api.getEmbeddingStatus()
      setEmbStatus(updated)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to sync embeddings')
    } finally {
      setSyncingEmbeddings(false)
    }
  }

  async function handleSelectOperation(id: string) {
    startTransition(() => {
      setSelectedOpId(id)
    })
    setDetailLoading(true)
    try {
      const detail = await api.getOperationDetail(id)
      setOpDetail(detail)
    } catch {
      setOpDetail(null)
    } finally {
      setDetailLoading(false)
    }
  }

  function clearAllFilters() {
    setQuery('')
    setDebouncedQuery('')
    setSelectedMethod('ALL')
    setSelectedTag('')
    setPage(0)
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const showingHybrid = searchMode === 'hybrid' && debouncedQuery.trim().length > 0 && hybridHits !== null

  return (
    <div className="flex h-full flex-col overflow-hidden">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-white/8 px-6 py-4">
        <div>
          <h1 className="text-[15px] font-medium tracking-tight text-zinc-100">
            API Registry & Hybrid Discovery
          </h1>
          <p className="mt-0.5 text-[12.5px] text-zinc-400">
            Structured OpenAPI operations in PostgreSQL JSONB paired with pgvector semantic search.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {embStatus ? (
            <button
              type="button"
              onClick={() => void handleSyncEmbeddings()}
              disabled={syncingEmbeddings}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12px] transition-colors',
                embStatus.in_sync
                  ? 'border-emerald-500/20 bg-emerald-500/8 text-emerald-300'
                  : 'border-amber-500/25 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15',
              )}
              title={`Model: ${embStatus.embedding_model}`}
            >
              {syncingEmbeddings ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span className="font-mono">
                {embStatus.embedded_operations}/{embStatus.total_operations}
              </span>
              <span>{embStatus.in_sync ? 'vectors synced' : 'sync vectors'}</span>
            </button>
          ) : null}

          {stats ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-white/8 bg-zinc-900/60 px-2.5 py-1.5 text-[12px] text-zinc-300">
              <Database className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-mono font-medium">{stats.total_operations}</span>
              <span className="text-zinc-500">ops</span>
            </div>
          ) : null}

          <button
            type="button"
            onClick={onGoToDocs}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-[12px] font-medium text-zinc-200 transition-colors hover:border-white/20 hover:bg-zinc-800"
          >
            <RefreshCw className="h-3.5 w-3.5 text-zinc-400" />
            Manage Specs
          </button>
        </div>
      </header>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 border-b border-white/8 bg-zinc-950/60 px-6 py-3">
        {/* Search Mode Toggle */}
        <div className="flex items-center rounded-lg border border-white/8 bg-zinc-900/60 p-0.5 text-[11.5px]">
          <button
            type="button"
            onClick={() => setSearchMode('hybrid')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors',
              searchMode === 'hybrid'
                ? 'bg-emerald-500/15 text-emerald-300 font-medium'
                : 'text-zinc-400 hover:text-zinc-200',
            )}
          >
            <Sparkles className="h-3 w-3" />
            Hybrid AI Search
          </button>
          <button
            type="button"
            onClick={() => setSearchMode('filter')}
            className={cn(
              'rounded-md px-2.5 py-1 transition-colors',
              searchMode === 'filter'
                ? 'bg-white/10 text-zinc-100 font-medium'
                : 'text-zinc-400 hover:text-zinc-200',
            )}
          >
            Exact Filter
          </button>
        </div>

        {/* Search Input */}
        <div className="relative min-w-[260px] flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              searchMode === 'hybrid'
                ? 'Try natural language: "Show project milestones"...'
                : 'Filter operationId, /path, or summary...'
            }
            className="w-full rounded-lg border border-white/10 bg-zinc-900/80 py-1.5 pl-9 pr-8 text-[12.5px] text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-500/40 focus:outline-none focus:ring-1 focus:ring-emerald-500/30"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        {/* Method filter pills */}
        <div className="flex items-center gap-1 rounded-lg border border-white/8 bg-zinc-900/60 p-0.5">
          {METHODS.map((m) => {
            const count =
              m === 'ALL'
                ? stats?.total_operations
                : stats?.method_counts?.[m]
            const active = selectedMethod === m
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setSelectedMethod(m)
                  setPage(0)
                }}
                className={cn(
                  'rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors',
                  active
                    ? 'bg-white/10 text-zinc-100 font-medium'
                    : 'text-zinc-400 hover:text-zinc-200',
                )}
              >
                {m}
                {count !== undefined ? (
                  <span className="ml-1 text-zinc-500">{count}</span>
                ) : null}
              </button>
            )
          })}
        </div>

        {/* Tag Select (Filter mode) */}
        {!showingHybrid && stats && stats.tags.length > 0 ? (
          <div className="relative flex items-center">
            <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-zinc-500" />
            <select
              value={selectedTag}
              onChange={(e) => {
                setSelectedTag(e.target.value)
                setPage(0)
              }}
              aria-label="Filter by OpenAPI tag"
              className="rounded-lg border border-white/10 bg-zinc-900/80 py-1.5 pl-8 pr-7 text-[12px] text-zinc-200 focus:border-emerald-500/40 focus:outline-none"
            >
              <option value="">All tags ({stats.tags.length})</option>
              {stats.tags.map((t) => (
                <option key={t.name} value={t.name}>
                  {t.name} ({t.count})
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      {/* Main Split Content */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Operations List */}
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-y-auto">
            {error ? (
              <div className="m-6 rounded-lg border border-rose-500/20 bg-rose-500/8 p-4 text-[13px] text-rose-300">
                {error}
              </div>
            ) : loading ? (
              <div className="space-y-2 p-6">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-14 animate-pulse rounded-lg border border-white/6 bg-zinc-900/40"
                  />
                ))}
              </div>
            ) : showingHybrid ? (
              hybridHits.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center p-12 text-center">
                  <Search className="h-8 w-8 text-zinc-600" />
                  <h2 className="mt-3 text-[14px] font-medium text-zinc-200">
                    No hybrid semantic matches for &ldquo;{debouncedQuery}&rdquo;
                  </h2>
                  <p className="mt-1 max-w-sm text-[12.5px] text-zinc-500">
                    Ensure vectors are synced or try clearing method filters.
                  </p>
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-4 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-[12px] text-zinc-200 hover:bg-zinc-800"
                  >
                    Clear search
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-white/6">
                  {hybridHits.map((hit) => {
                    const isSelected = selectedOpId === hit.id
                    return (
                      <button
                        key={hit.id}
                        type="button"
                        onClick={() => void handleSelectOperation(hit.id)}
                        className={cn(
                          'flex w-full items-start justify-between gap-4 px-6 py-3 text-left transition-colors',
                          isSelected ? 'bg-white/6' : 'hover:bg-white/[0.025]',
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <MethodBadge method={hit.http_method} />
                            <span className="truncate font-mono text-[12.5px] font-medium text-zinc-100">
                              {hit.endpoint_path}
                            </span>
                            <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                              {hit.operation_id}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-[12.5px] text-zinc-400">
                            {hit.summary || hit.description || 'No description provided'}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-2 pt-0.5 font-mono text-[10.5px]">
                          <span
                            className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300"
                            title={`Semantic ${(hit.semantic_score * 100).toFixed(0)}% · FTS ${(hit.keyword_score * 100).toFixed(0)}%`}
                          >
                            {(hit.hybrid_score * 100).toFixed(0)}% match
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )
            ) : items.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center p-12 text-center">
                <Database className="h-8 w-8 text-zinc-600" />
                <h2 className="mt-3 text-[14px] font-medium text-zinc-200">
                  {stats && stats.total_operations === 0
                    ? 'No OpenAPI specification ingested yet'
                    : 'No matching operations found'}
                </h2>
                <p className="mt-1 max-w-sm text-[12.5px] text-zinc-500">
                  {stats && stats.total_operations === 0
                    ? 'Ingest the Oracle Primavera P6 OpenAPI specification or upload your own Swagger JSON to populate the registry.'
                    : 'Try clearing active method/tag filters or searching with a broader keyword.'}
                </p>
                {stats && stats.total_operations === 0 ? (
                  <button
                    type="button"
                    onClick={onGoToDocs}
                    className="mt-4 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-[12.5px] font-medium text-zinc-950 transition-colors hover:bg-emerald-400"
                  >
                    Ingest OpenAPI Spec
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={clearAllFilters}
                    className="mt-4 rounded-lg border border-white/10 bg-zinc-900 px-3 py-1.5 text-[12px] text-zinc-200 hover:bg-zinc-800"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-white/6">
                {items.map((op) => {
                  const isSelected = selectedOpId === op.id
                  return (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => void handleSelectOperation(op.id)}
                      className={cn(
                        'flex w-full items-start justify-between gap-4 px-6 py-3 text-left transition-colors',
                        isSelected ? 'bg-white/6' : 'hover:bg-white/[0.025]',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <MethodBadge method={op.http_method} />
                          <span className="truncate font-mono text-[12.5px] font-medium text-zinc-100">
                            {op.endpoint_path}
                          </span>
                          <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-zinc-400">
                            {op.operation_id}
                          </span>
                        </div>
                        <p className="mt-1 truncate text-[12.5px] text-zinc-400">
                          {op.summary || op.description || 'No description provided'}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2 pt-0.5">
                        {op.has_auth_header ? (
                          <span
                            title="Auth header managed server-side"
                            className="inline-flex items-center gap-1 rounded border border-white/8 bg-zinc-900 px-1.5 py-0.5 text-[10.5px] text-zinc-400"
                          >
                            <Lock className="h-2.5 w-2.5 text-zinc-500" />
                            Auth
                          </span>
                        ) : null}
                        <span className="font-mono text-[11px] text-zinc-500">
                          {op.parameter_count} params
                        </span>
                      </div>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Pagination Footer */}
          {!showingHybrid && total > PAGE_SIZE ? (
            <div className="flex items-center justify-between border-t border-white/8 px-6 py-2.5 text-[12px] text-zinc-400">
              <span>
                Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, total)} of{' '}
                <span className="font-mono text-zinc-200">{total}</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-zinc-300 disabled:opacity-40 hover:bg-white/5"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <span className="px-2 font-mono text-[11px] text-zinc-400">
                  {page + 1} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page + 1 >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="inline-flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-zinc-300 disabled:opacity-40 hover:bg-white/5"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Right Detail Inspector Drawer */}
        {selectedOpId ? (
          <ViewTransition enter="drawer-slide" exit="drawer-slide" default="none">
            <aside className="flex w-[440px] shrink-0 flex-col border-l border-white/8 bg-zinc-950 overflow-hidden">
              <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
                <span className="text-[12.5px] font-medium text-zinc-200">
                  Operation Contract
                </span>
                <button
                  type="button"
                  onClick={() => {
                    startTransition(() => {
                      setSelectedOpId(null)
                      setOpDetail(null)
                    })
                  }}
                  aria-label="Close detail inspector"
                  className="rounded p-1 text-zinc-500 hover:bg-white/6 hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-5">
                {detailLoading || !opDetail ? (
                  <div className="space-y-3">
                    <div className="h-6 w-2/3 animate-pulse rounded bg-zinc-900" />
                    <div className="h-24 animate-pulse rounded bg-zinc-900" />
                  </div>
                ) : (
                  <>
                    <div>
                      <div className="flex items-center gap-2">
                        <MethodBadge method={opDetail.http_method} />
                        <span className="font-mono text-[12px] text-zinc-400">
                          {opDetail.operation_id}
                        </span>
                      </div>
                      <div className="mt-2 break-all rounded-md border border-white/8 bg-zinc-900/70 px-2.5 py-1.5 font-mono text-[12px] text-zinc-100">
                        {opDetail.endpoint_path}
                      </div>
                      {opDetail.summary ? (
                        <h3 className="mt-3 text-[13.5px] font-medium text-zinc-100">
                          {opDetail.summary}
                        </h3>
                      ) : null}
                      {opDetail.description ? (
                        <p className="mt-1 text-[12.5px] leading-relaxed text-zinc-400">
                          {opDetail.description}
                        </p>
                      ) : null}
                      {opDetail.tags.length > 0 ? (
                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                          {opDetail.tags.map((t) => (
                            <span
                              key={t}
                              className="rounded-full border border-white/8 bg-zinc-900 px-2 py-0.5 text-[11px] text-zinc-400"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      ) : null}
                    </div>

                    {opDetail.security?.auth_headers &&
                    opDetail.security.auth_headers.length > 0 ? (
                      <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
                        <div className="flex items-center gap-1.5 text-[12px] font-medium text-amber-300">
                          <Lock className="h-3.5 w-3.5" />
                          Server-Side Auth Header Stripped from LLM
                        </div>
                        <p className="mt-1 text-[11.5px] text-zinc-400">
                          Header{' '}
                          <code className="font-mono text-zinc-200">
                            {opDetail.security.auth_headers.map((h) => h.name).join(', ')}
                          </code>{' '}
                          is handled exclusively by the backend execution engine.
                        </p>
                      </div>
                    ) : null}

                    <div>
                      <h4 className="mb-2 text-[11.5px] font-medium tracking-wider text-zinc-400 uppercase">
                        Parameters ({opDetail.parameters.length})
                      </h4>
                      {opDetail.parameters.length === 0 ? (
                        <p className="text-[12px] text-zinc-500">
                          No query or path parameters declared.
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {opDetail.parameters.map((param) => (
                            <div
                              key={`${param.in}:${param.name}`}
                              className="rounded-lg border border-white/8 bg-zinc-900/50 p-2.5"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-mono text-[12px] font-medium text-zinc-100">
                                  {param.name}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
                                    {param.in}
                                  </span>
                                  {param.required ? (
                                    <span className="rounded bg-rose-500/12 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                                      required
                                    </span>
                                  ) : null}
                                </div>
                              </div>
                              {param.description ? (
                                <p className="mt-1 text-[11.5px] text-zinc-400">
                                  {param.description}
                                </p>
                              ) : null}
                              {param.example !== undefined && param.example !== null ? (
                                <div className="mt-1.5 truncate font-mono text-[11px] text-emerald-400/90">
                                  e.g. {String(param.example)}
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {opDetail.request_schema ? (
                      <div>
                        <h4 className="mb-2 text-[11.5px] font-medium tracking-wider text-zinc-400 uppercase">
                          Request Body Schema
                        </h4>
                        <JsonViewer
                          data={opDetail.request_schema}
                          title="application/json"
                          maxHeightClass="max-h-56"
                        />
                      </div>
                    ) : null}

                    {opDetail.response_schema ? (
                      <div>
                        <h4 className="mb-2 text-[11.5px] font-medium tracking-wider text-zinc-400 uppercase">
                          200 Response Schema
                        </h4>
                        <JsonViewer
                          data={opDetail.response_schema}
                          title="application/json"
                          maxHeightClass="max-h-56"
                        />
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            </aside>
          </ViewTransition>
        ) : null}
      </div>
    </div>
  )
}
