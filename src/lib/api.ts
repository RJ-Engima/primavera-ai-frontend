export interface ApiSource {
  id: string
  system_name: string
  display_name: string
  version: string
  source_type: string
  source_url: string | null
  spec_hash: string
  operation_count: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface ApiOperationSummary {
  id: string
  source_id: string
  system_name: string
  operation_id: string
  http_method: string
  endpoint_path: string
  summary: string | null
  description: string | null
  tags: string[]
  parameter_count: number
  has_auth_header: boolean
}

export interface OperationParameter {
  name: string
  in: string
  required: boolean
  description?: string | null
  schema?: Record<string, unknown>
  example?: unknown
}

export interface ApiOperationDetail {
  id: string
  source_id: string
  system_name: string
  operation_id: string
  http_method: string
  endpoint_path: string
  summary: string | null
  description: string | null
  parameters: OperationParameter[]
  request_schema: Record<string, unknown> | null
  response_schema: Record<string, unknown> | null
  security: {
    requirements?: unknown[]
    schemes?: string[]
    auth_headers?: Array<{
      name: string
      in: string
      description?: string | null
      required?: boolean
    }>
  }
  tags: string[]
  created_at: string
  updated_at: string
}

export interface OperationsListResponse {
  items: ApiOperationSummary[]
  total: number
  limit: number
  offset: number
}

export interface RegistryStats {
  total_operations: number
  method_counts: Record<string, number>
  tags: Array<{ name: string; count: number }>
}

export interface RuntimeStatus {
  ai_provider: string
  ai_model: string
  ai_key_configured: boolean
  default_ai_profile?: 'cloud' | 'local'
  ai_third_party_enabled?: boolean
  cloud_ai_configured?: boolean
  local_ai_configured?: boolean
  ollama_model?: string
  ai_auto_fallback_local?: boolean
  embedding_provider: string
  embedding_model: string
  embedding_dimensions: number
  execution_mode: string
  live_p6_enabled: boolean
  live_p6_ready: boolean
  p6_base_url_configured: boolean
  p6_auth_type: string
  p6_database_configured?: boolean
  p6_credentials_configured?: boolean
  user_authenticated?: boolean
  auth_mode?: 'p6_user' | 'mock_guest' | 'unauthenticated'
  auth_username?: string | null
  auth_database_name?: string | null
  default_openapi_url: string
  database_connected: boolean
}

export interface AuthSessionState {
  authenticated: boolean
  mode: 'p6_user' | 'mock_guest' | 'unauthenticated'
  username: string | null
  database_name: string | null
  expires_at: string | null
  p6_base_url_configured: boolean
  live_p6_enabled: boolean
  live_p6_login_available: boolean
  default_database_name: string | null
}

export interface EmbeddingStatus {
  embedding_provider: string
  embedding_model: string
  total_operations: number
  embedded_operations: number
  in_sync: boolean
}

export interface SearchHit {
  id: string
  system_name: string
  operation_id: string
  http_method: string
  endpoint_path: string
  summary: string | null
  description: string | null
  tags: string[]
  semantic_score: number
  keyword_score: number
  hybrid_score: number
  matched_by: string[]
}

export interface RetrievalSearchResponse {
  query: string
  mode: string
  results: SearchHit[]
}

export interface CandidateTrace {
  id: string
  operation_id: string
  http_method: string
  endpoint_path: string
  summary: string | null
  semantic_score: number
  keyword_score: number
  hybrid_score: number
}

export interface PlanTrace {
  action: 'execute' | 'clarify' | 'unsupported' | 'chat'
  intent_summary?: string | null
  system_name?: string
  operation_id?: string
  http_method?: string
  endpoint_path?: string
  resolved_path?: string
  path_params?: Record<string, unknown>
  query_params?: Record<string, unknown>
  reason?: string
}

export interface FailedAttemptTrace {
  step: number
  operation_id?: string | null
  http_method?: string
  endpoint_path?: string | null
  query_params?: Record<string, unknown>
  error: string
  error_type?: 'validation' | 'execution'
  will_retry?: boolean
  retry_number?: number | null
}

export interface PlannerDecisionTrace {
  step: number
  action: string
  intent_summary?: string | null
  selected_operation_id?: string | null
  path_params?: Record<string, unknown>
  query_params?: Record<string, unknown>
  continue_chain?: boolean
  reason?: string | null
  profile?: string
  provider?: string
  model?: string
  fallback_used?: boolean
  retry_count?: number
  duration_ms?: number
  estimated_input_tokens?: number
  estimated_output_tokens?: number
  thinking?: string | null
  outcome?: string
  validation_warnings?: string[]
  error?: string | null
}

export interface ContextTraceSummary {
  summary_version: number
  total_stored_messages: number
  history_messages_used: number
  retrieved_older_count: number
  trimmed_units_count: number
  execution_memory_count: number
  estimated_tokens: number
  summary_tokens?: number
  execution_memory_tokens?: number
  history_tokens?: number
  token_budget?: number
  model_context_window?: number
  peak_prompt_tokens?: number
  planner_input_tokens?: number
  planner_output_tokens?: number
  explainer_input_tokens?: number
  explainer_output_tokens?: number
  sys_prompt_tokens?: number
  candidates_tokens?: number
  warnings?: string[]
}

export interface ExplainerTraceSummary {
  provider: string
  model: string
  estimated_input_tokens: number
  estimated_output_tokens: number
  cached_input_tokens?: number
  token_source?: string
  duration_ms: number
}

export interface ObservabilityTurnTrace {
  message_id: string
  conversation_id: string
  conversation_title: string
  created_at: string | null
  user_prompt: string
  assistant_reply: string
  status: string
  active_profile?: string | null
  fallback_used?: boolean
  llm_input_tokens: number
  llm_output_tokens: number
  llm_latency_ms: number
  api_latency_ms: number
  peak_prompt_tokens?: number
  model_context_window?: number
  context_utilization_pct: number
  metadata: MessageMetadata & {
    expanded_queries?: string[]
    explainer_trace?: ExplainerTraceSummary
  }
}

export interface EvalCaseResult {
  case_id: string
  category: string
  prompt: string
  passed: boolean
  difficulty?: string
  status?: string | null
  top_operations?: string[]
  executed_operations?: Array<string | null>
  retries?: number
  tokens: number
  latency_ms: number
  notes: string[]
}

export interface EvalRunSummary {
  id: string
  system_name: string
  eval_mode: 'deterministic' | 'llm_e2e' | string
  profile: string
  model_name: string
  total_cases: number
  passed_cases: number
  pass_rate: number
  avg_tokens_per_case: number
  avg_latency_ms: number
  results: EvalCaseResult[]
  created_at?: string | null
}

export interface ObservabilityMetricsResponse {
  overview: {
    total_turns: number
    total_llm_calls: number
    total_input_tokens: number
    total_output_tokens: number
    total_tokens: number
    avg_llm_latency_ms: number
    p95_llm_latency_ms: number
    total_api_calls: number
    api_success_count: number
    api_failure_count: number
    api_success_rate: number
    avg_api_latency_ms: number
    self_correction_count: number
    fallback_count: number
    avg_context_tokens: number
    avg_context_window?: number
    avg_memory_tokens?: number
    avg_context_utilization_pct: number
  }
  model_breakdown: Array<{
    provider: string
    model: string
    calls: number
    input_tokens: number
    output_tokens: number
    total_tokens: number
    avg_latency_ms: number
    fallback_triggers: number
  }>
  operation_breakdown: Array<{
    operation_id: string
    http_method: string
    endpoint_path: string
    calls: number
    success_count: number
    failure_count: number
    avg_latency_ms: number
  }>
  conversations: Array<{
    id: string
    title: string
    summary_version: number
    updated_at: string | null
  }>
  turns: ObservabilityTurnTrace[]
}

export interface LlmCallLogRecord {
  id: string
  conversation_id: string | null
  provider: string
  model: string
  purpose: string
  message_count: number
  estimated_input_tokens: number
  estimated_output_tokens: number
  summary_version: number
  tool_calls: Array<Record<string, unknown>>
  tool_status: string
  retry_count: number
  error_message: string | null
  duration_ms: number
  created_at: string | null
}

export interface ExecutionTrace {
  step?: number
  execution_id: string
  system_name: string
  operation_id: string
  http_method: string
  endpoint_path: string
  resolved_path: string
  request_url_preview: string
  query_params: Record<string, unknown>
  path_params: Record<string, unknown>
  execution_mode: string
  is_simulated: boolean
  status_code: number
  duration_ms: number
  notice: string | null
  response_data: unknown
}

export interface InteractiveSliceRow {
  oid?: number | string | null
  code: string
  name: string
  wbs: string
  status: string
  float_d?: number
  dur_h?: number
  budget?: number
  actual?: number
  slip_d?: number
  finish?: string
}

export interface InteractiveLinkEdge {
  p: number | string
  s: number | string
  t: string
  lag_h?: number
}

export interface ComputedAnalytics {
  cost_and_sizing?: {
    records_analyzed: number
    evm?: Record<string, number>
    rankings?: Record<string, Array<Record<string, unknown>>>
    scurve?: Array<{
      period: string
      pv: number
      ev: number
      ac: number
      cum_pv: number
      cum_ev: number
      cum_ac: number
    }>
  }
  schedule_health?: {
    total_activities?: number
    open_activities?: number
    status_counts?: Record<string, number>
    hours_per_day?: number
    data_date?: string
    float_profile?: {
      critical_count: number
      negative_float_count: number
      min_float_d: number
      max_float_d: number
      buckets: Record<string, number>
      most_critical?: Array<Record<string, unknown>>
    }
    dcma_checks?: Record<
      string,
      { count?: number; out_of?: number; pct?: number; value?: number; pass: boolean }
    >
    weighted_score?: { points: number; grade: string; evaluated_weight: number }
    out_of_sequence_count?: number
    earliest_deadlines?: Array<Record<string, unknown>>
    largest_baseline_slips?: Array<Record<string, unknown>>
    largest_finish_slips?: Array<Record<string, unknown>>
  }
  forensics?: {
    slip_decomposition?: Array<Record<string, unknown>>
    update_anomalies?: Array<Record<string, unknown>>
    redundant_fs_links?: { count: number; examples: Array<{ from: string; to: string; via: string }> }
    driving_path_summary?: Array<Record<string, unknown>>
    performance_indices?: { cpli?: number; bei?: number }
  }
  cpm_simulation?: {
    baseline_project_duration_d: number
    critical_activity_count: number
    critical_path?: Array<Record<string, unknown>>
    what_if_scenario?: {
      target_activity: { ObjectId: number; ActivityId?: string; Name?: string }
      injected_slip_d: number
      baseline_duration_d: number
      simulated_duration_d: number
      delta_project_days: number
      impacted_activities: number
    }
    monte_carlo_risk?: {
      runs: number
      p10_days: number
      p50_days: number
      p80_days: number
      p95_days: number
      mean_days: number
    }
  }
  interactive_dataset?: {
    entity_type: 'activities' | 'projects'
    total_available: number
    hours_per_day: number
    rows: InteractiveSliceRow[]
    links?: InteractiveLinkEdge[]
  }
  data_dates_seen?: string[]
  data_date_mismatch_warning?: string
}

export interface MessageMetadata {
  intent_summary?: string | null
  candidates?: CandidateTrace[]
  plan?: PlanTrace | null
  execution?: ExecutionTrace | null
  tool_steps?: Array<{ plan: PlanTrace; execution: ExecutionTrace }>
  failed_steps?: FailedAttemptTrace[]
  decision_trace?: PlannerDecisionTrace[]
  validation_warnings?: string[]
  context_trace?: ContextTraceSummary
  computed_analytics?: ComputedAnalytics
  summary_version?: number
  active_profile?: 'cloud' | 'local'
  fallback_used?: boolean
  status?: string
  error?: string
}

export interface ConversationSummary {
  id: string
  title: string
  system_name: string
  created_at: string
  updated_at: string
}

export interface ChatMessageRecord {
  id: string
  conversation_id: string
  role: 'user' | 'assistant' | 'system'
  content: string
  metadata_json: MessageMetadata
  created_at: string
}

export interface ExecutionLogRecord {
  id: string
  system_name: string
  operation_id: string
  http_method: string
  endpoint_path: string
  execution_mode: string
  request_params: Record<string, unknown>
  status_code: number | null
  duration_ms: number | null
  is_simulated: boolean
  success: boolean
  error_message: string | null
  created_at: string
}

export interface ChatStreamHandlers {
  onConversation?: (data: { conversation_id: string; title: string; system_name: string }) => void
  onStage?: (data: { stage: string; label: string }) => void
  onCandidates?: (data: { candidates: CandidateTrace[] }) => void
  onPlan?: (data: PlanTrace) => void
  onExecution?: (data: ExecutionTrace) => void
  onAttemptError?: (data: FailedAttemptTrace) => void
  onToken?: (data: { delta: string }) => void
  onDone?: (data: { message_id: string; metadata: MessageMetadata }) => void
  onError?: (data: { message: string; metadata?: MessageMetadata }) => void
}

async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, { credentials: 'include', ...init })
  if (!res.ok) {
    let detail = `Request failed (${res.status})`
    try {
      const errBody = await res.json()
      if (typeof errBody?.detail === 'string') {
        detail = errBody.detail
      }
    } catch {
      // ignore JSON parse error
    }
    throw new Error(detail)
  }
  if (res.status === 204) {
    return undefined as T
  }
  return res.json() as Promise<T>
}

export const api = {
  getAuthSession: () => apiFetch<AuthSessionState>('/api/auth/session'),

  loginWithP6: (payload: { username: string; password: string; database_name?: string }) =>
    apiFetch<AuthSessionState>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  enterMockGuestMode: () =>
    apiFetch<AuthSessionState>('/api/auth/mock-guest', {
      method: 'POST',
    }),

  logoutAuth: () =>
    apiFetch<{ ok: boolean } & AuthSessionState>('/api/auth/logout', {
      method: 'POST',
    }),

  getRuntimeStatus: () => apiFetch<RuntimeStatus>('/api/settings/status'),

  testP6Connection: () =>
    apiFetch<{
      ok: boolean
      auth_type: string
      message: string
      cookie_names: string[]
    }>('/api/settings/test-p6-connection', { method: 'POST' }),

  listSources: () => apiFetch<ApiSource[]>('/api/sources'),

  ingestFromUrl: (payload: { url?: string; system_name: string; display_name?: string }) =>
    apiFetch<ApiSource>('/api/sources/ingest-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  ingestFromFile: (formData: FormData) =>
    apiFetch<ApiSource>('/api/sources/ingest-file', {
      method: 'POST',
      body: formData,
    }),

  listOperations: (params: {
    system_name?: string
    http_method?: string
    tag?: string
    q?: string
    limit?: number
    offset?: number
  }) => {
    const sp = new URLSearchParams()
    if (params.system_name) sp.set('system_name', params.system_name)
    if (params.http_method) sp.set('http_method', params.http_method)
    if (params.tag) sp.set('tag', params.tag)
    if (params.q) sp.set('q', params.q)
    if (params.limit !== undefined) sp.set('limit', String(params.limit))
    if (params.offset !== undefined) sp.set('offset', String(params.offset))
    return apiFetch<OperationsListResponse>(`/api/operations?${sp.toString()}`)
  },

  getRegistryStats: (system_name?: string) => {
    const sp = new URLSearchParams()
    if (system_name) sp.set('system_name', system_name)
    const qs = sp.toString()
    return apiFetch<RegistryStats>(`/api/operations/stats${qs ? `?${qs}` : ''}`)
  },

  getOperationDetail: (id: string) => apiFetch<ApiOperationDetail>(`/api/operations/${id}`),

  getEmbeddingStatus: (system_name?: string) => {
    const sp = new URLSearchParams()
    if (system_name) sp.set('system_name', system_name)
    const qs = sp.toString()
    return apiFetch<EmbeddingStatus>(`/api/retrieval/status${qs ? `?${qs}` : ''}`)
  },

  syncEmbeddings: (payload?: { source_id?: string; system_name?: string; force?: boolean }) =>
    apiFetch<{ model_name: string; total: number; embedded: number; skipped: number }>(
      '/api/retrieval/sync-embeddings',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload ?? {}),
      },
    ),

  hybridSearch: (params: {
    q: string
    mode?: 'hybrid' | 'semantic' | 'keyword'
    http_method?: string
    limit?: number
  }) => {
    const sp = new URLSearchParams()
    sp.set('q', params.q)
    if (params.mode) sp.set('mode', params.mode)
    if (params.http_method) sp.set('http_method', params.http_method)
    if (params.limit !== undefined) sp.set('limit', String(params.limit))
    return apiFetch<RetrievalSearchResponse>(`/api/retrieval/search?${sp.toString()}`)
  },

  listConversations: () => apiFetch<ConversationSummary[]>('/api/conversations'),

  getConversation: (id: string) =>
    apiFetch<{ conversation: ConversationSummary; messages: ChatMessageRecord[] }>(
      `/api/conversations/${id}`,
    ),

  deleteConversation: (id: string) =>
    apiFetch<void>(`/api/conversations/${id}`, { method: 'DELETE' }),

  getExecutionLogs: (limit = 25) =>
    apiFetch<ExecutionLogRecord[]>(`/api/execution/logs?limit=${limit}`),

  getLlmLogs: (limit = 25) =>
    apiFetch<LlmCallLogRecord[]>(`/api/settings/llm-logs?limit=${limit}`),

  exportStudyTraces: (limit = 25) =>
    apiFetch<Record<string, unknown>>(`/api/settings/study-export?limit=${limit}`),

  getObservabilityMetrics: (params?: { conversation_id?: string; limit?: number }) => {
    const sp = new URLSearchParams()
    if (params?.conversation_id) sp.set('conversation_id', params.conversation_id)
    if (params?.limit !== undefined) sp.set('limit', String(params.limit))
    const qs = sp.toString()
    return apiFetch<ObservabilityMetricsResponse>(`/api/settings/metrics${qs ? `?${qs}` : ''}`)
  },

  getEvalHistory: (limit = 15) =>
    apiFetch<{ cases: Array<Record<string, unknown>>; runs: EvalRunSummary[] }>(
      `/api/settings/evals?limit=${limit}`,
    ),

  runGoldenEval: (payload: {
    mode: 'deterministic' | 'llm_e2e'
    profile?: 'local' | 'auto' | 'cloud'
    limit?: number
  }) =>
    apiFetch<EvalRunSummary>('/api/settings/evals/run', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  async streamChat(
    payload: {
      message: string
      conversation_id?: string | null
      system_name?: string
      execution_mode?: 'mock' | 'live'
      ai_profile?: 'auto' | 'cloud' | 'local'
    },
    handlers: ChatStreamHandlers,
    signal?: AbortSignal,
  ) {
    const res = await fetch('/api/chat/stream', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'text/event-stream',
      },
      body: JSON.stringify(payload),
      signal,
    })
    if (!res.ok || !res.body) {
      throw new Error(`Chat stream failed (${res.status})`)
    }

    const reader = res.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    const dispatchBlock = (rawBlock: string) => {
      let eventName = 'message'
      const dataLines: string[] = []
      for (const line of rawBlock.split('\n')) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim()
        } else if (line.startsWith('data:')) {
          dataLines.push(line.slice(5).trim())
        }
      }
      if (dataLines.length === 0) return
      const parsed = JSON.parse(dataLines.join('\n'))
      switch (eventName) {
        case 'conversation':
          handlers.onConversation?.(parsed)
          break
        case 'stage':
          handlers.onStage?.(parsed)
          break
        case 'candidates':
          handlers.onCandidates?.(parsed)
          break
        case 'plan':
          handlers.onPlan?.(parsed)
          break
        case 'execution':
          handlers.onExecution?.(parsed)
          break
        case 'attempt_error':
          handlers.onAttemptError?.(parsed)
          break
        case 'token':
          handlers.onToken?.(parsed)
          break
        case 'done':
          handlers.onDone?.(parsed)
          break
        case 'error':
          handlers.onError?.(parsed)
          break
      }
    }

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true }).replaceAll('\r\n', '\n')

      let boundary = buffer.indexOf('\n\n')
      while (boundary !== -1) {
        const rawBlock = buffer.slice(0, boundary)
        buffer = buffer.slice(boundary + 2)
        boundary = buffer.indexOf('\n\n')
        if (rawBlock.trim()) {
          dispatchBlock(rawBlock)
        }
      }
    }

    if (buffer.trim()) {
      dispatchBlock(buffer)
    }
  },
}
