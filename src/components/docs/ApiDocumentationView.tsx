import { CheckCircle2, FileJson, Globe, Loader2, UploadCloud } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api, type ApiSource, type RuntimeStatus } from '@/lib/api'
import { formatRelativeDate } from '@/lib/utils'

export function ApiDocumentationView({
  status,
  onIngestSuccess,
}: {
  status: RuntimeStatus | null
  onIngestSuccess: () => void
}) {
  const [sources, setSources] = useState<ApiSource[]>([])
  const [loading, setLoading] = useState(true)

  const [urlInput, setUrlInput] = useState<string | null>(null)
  const [systemName, setSystemName] = useState('primavera_p6')
  const [displayName, setDisplayName] = useState('Oracle Primavera P6 EPPM')
  const [ingestingUrl, setIngestingUrl] = useState(false)
  const [ingestingFile, setIngestingFile] = useState(false)

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error'
    message: string
  } | null>(null)

  const resolvedUrlInput = urlInput ?? status?.default_openapi_url ?? ''

  const loadSources = useCallback(async () => {
    try {
      const list = await api.listSources()
      setSources(list)
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    api
      .listSources()
      .then((list) => {
        if (!active) return
        setSources(list)
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  async function handleUrlSubmit(e: FormEvent) {
    e.preventDefault()
    setFeedback(null)
    setIngestingUrl(true)
    try {
      const source = await api.ingestFromUrl({
        url: resolvedUrlInput.trim() || undefined,
        system_name: systemName.trim() || 'primavera_p6',
        display_name: displayName.trim() || undefined,
      })
      setFeedback({
        type: 'success',
        message: `Ingested "${source.display_name}" (${source.version}) with ${source.operation_count} operations.`,
      })
      await loadSources()
      onIngestSuccess()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to ingest OpenAPI URL',
      })
    } finally {
      setIngestingUrl(false)
    }
  }

  async function handleFileUpload(file: File | null) {
    if (!file) return
    setFeedback(null)
    setIngestingFile(true)
    try {
      const fd = new FormData()
      fd.append('file', file)
      fd.append('system_name', systemName.trim() || 'custom_api')
      if (displayName.trim()) {
        fd.append('display_name', displayName.trim())
      }
      const source = await api.ingestFromFile(fd)
      setFeedback({
        type: 'success',
        message: `Uploaded "${source.display_name}" (${source.version}) with ${source.operation_count} operations.`,
      })
      await loadSources()
      onIngestSuccess()
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Failed to upload OpenAPI JSON file',
      })
    } finally {
      setIngestingFile(false)
    }
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <header className="border-b border-white/8 px-6 py-4">
        <h1 className="text-[15px] font-medium tracking-tight text-zinc-100">
          API Documentation & Ingestion
        </h1>
        <p className="mt-0.5 text-[12.5px] text-zinc-400">
          Import or refresh OpenAPI 3.x / Swagger specifications. The original raw JSON is preserved alongside parsed operations.
        </p>
      </header>

      <div className="mx-auto w-full max-w-4xl space-y-6 p-6">
        {feedback ? (
          <div
            role="status"
            className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-[13px] ${
              feedback.type === 'success'
                ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-300'
                : 'border-rose-500/25 bg-rose-500/10 text-rose-300'
            }`}
          >
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            <span>{feedback.message}</span>
          </div>
        ) : null}

        {/* Ingestion Form Card */}
        <div className="rounded-xl border border-white/8 bg-zinc-900/40 p-5">
          <h2 className="text-[13.5px] font-medium text-zinc-100">
            Ingest OpenAPI Specification
          </h2>
          <form onSubmit={handleUrlSubmit} className="mt-4 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="sys-name"
                  className="block text-[12px] font-medium text-zinc-300"
                >
                  System identifier
                </label>
                <input
                  id="sys-name"
                  type="text"
                  required
                  value={systemName}
                  onChange={(e) => setSystemName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 font-mono text-[12.5px] text-zinc-100 focus:border-emerald-500/40 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="display-name"
                  className="block text-[12px] font-medium text-zinc-300"
                >
                  Display name
                </label>
                <input
                  id="display-name"
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-[12.5px] text-zinc-100 focus:border-emerald-500/40 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="openapi-url"
                className="block text-[12px] font-medium text-zinc-300"
              >
                OpenAPI JSON URL
              </label>
              <div className="mt-1.5 flex gap-2">
                <div className="relative flex-1">
                  <Globe className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="openapi-url"
                    type="url"
                    value={resolvedUrlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://.../openapi.json"
                    className="w-full rounded-lg border border-white/10 bg-zinc-950 py-2 pl-9 pr-3 font-mono text-[12px] text-zinc-100 focus:border-emerald-500/40 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={ingestingUrl}
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-[12.5px] font-medium text-zinc-950 transition-colors hover:bg-emerald-400 disabled:opacity-50"
                >
                  {ingestingUrl ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Ingesting...
                    </>
                  ) : (
                    'Fetch & Ingest'
                  )}
                </button>
              </div>
            </div>
          </form>

          <div className="mt-5 border-t border-white/8 pt-4">
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-dashed border-white/12 bg-zinc-950/60 px-4 py-3 transition-colors hover:border-white/25 hover:bg-zinc-950">
              <div className="flex items-center gap-3">
                <UploadCloud className="h-4 w-4 text-zinc-400" />
                <div>
                  <div className="text-[12.5px] font-medium text-zinc-200">
                    Or upload local OpenAPI JSON file
                  </div>
                  <div className="text-[11.5px] text-zinc-500">
                    Supports OpenAPI 3.x specifications (uses system identifier above)
                  </div>
                </div>
              </div>
              <span className="rounded border border-white/10 bg-zinc-900 px-2.5 py-1 text-[11.5px] text-zinc-300">
                {ingestingFile ? 'Uploading...' : 'Choose JSON'}
              </span>
              <input
                type="file"
                accept=".json,application/json"
                className="hidden"
                disabled={ingestingFile}
                onChange={(e) => {
                  const f = e.target.files?.[0] ?? null
                  void handleFileUpload(f)
                  e.target.value = ''
                }}
              />
            </label>
          </div>
        </div>

        {/* Registered Sources */}
        <div>
          <h2 className="mb-3 text-[13px] font-medium text-zinc-300">
            Ingested Specifications
          </h2>
          {loading ? (
            <div className="h-24 animate-pulse rounded-xl border border-white/8 bg-zinc-900/40" />
          ) : sources.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-[13px] text-zinc-500">
              No specifications ingested yet.
            </div>
          ) : (
            <div className="space-y-3">
              {sources.map((src) => (
                <div
                  key={src.id}
                  className="rounded-xl border border-white/8 bg-zinc-900/40 p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="mt-0.5 rounded-lg border border-white/8 bg-zinc-950 p-2 text-emerald-400">
                        <FileJson className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-[13.5px] font-medium text-zinc-100">
                            {src.display_name}
                          </span>
                          <span className="rounded bg-white/6 px-1.5 py-0.5 font-mono text-[10.5px] text-zinc-300">
                            v{src.version}
                          </span>
                          <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10.5px] text-emerald-400">
                            {src.operation_count} ops
                          </span>
                        </div>
                        <div className="mt-1 font-mono text-[11.5px] text-zinc-400">
                          system: {src.system_name} · sha256: {src.spec_hash.slice(0, 12)}…
                        </div>
                        {src.source_url ? (
                          <div className="mt-1 break-all font-mono text-[11px] text-zinc-500">
                            {src.source_url}
                          </div>
                        ) : null}
                      </div>
                    </div>
                    <div className="text-right text-[11.5px] text-zinc-500">
                      Updated {formatRelativeDate(src.updated_at)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
