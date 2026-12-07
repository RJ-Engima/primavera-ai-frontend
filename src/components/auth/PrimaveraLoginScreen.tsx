import {
  AlertCircle,
  ArrowRight,
  Database,
  Eye,
  EyeOff,
  FlaskConical,
  Loader2,
  Lock,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { api, type AuthSessionState } from '@/lib/api'

interface PrimaveraLoginScreenProps {
  initialSession: AuthSessionState
  onAuthenticated: (next: AuthSessionState) => void
  onEnterMockMode: (next: AuthSessionState) => void
  onBackToWorkspace?: () => void
  allowBackToWorkspace?: boolean
}

export function PrimaveraLoginScreen({
  initialSession,
  onAuthenticated,
  onEnterMockMode,
  onBackToWorkspace,
  allowBackToWorkspace = false,
}: PrimaveraLoginScreenProps) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [databaseName, setDatabaseName] = useState(initialSession.default_database_name ?? '')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [enteringMock, setEnteringMock] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const usernameRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    usernameRef.current?.focus()
  }, [])

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!username.trim() || !password) {
      setError('Enter both your Primavera P6 username and password.')
      return
    }
    setSubmitting(true)
    setError(null)
    try {
      const next = await api.loginWithP6({
        username: username.trim(),
        password,
        database_name: databaseName.trim() || undefined,
      })
      setPassword('')
      onAuthenticated(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in to Primavera P6.')
    } finally {
      setSubmitting(false)
    }
  }

  async function handleContinueMock() {
    setEnteringMock(true)
    setError(null)
    try {
      const next = await api.enterMockGuestMode()
      onEnterMockMode(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start Mock mode.')
    } finally {
      setEnteringMock(false)
    }
  }

  return (
    <div className="flex min-h-screen w-screen items-center justify-center bg-zinc-950 px-4 py-10 text-zinc-100">
      <div className="w-full max-w-md space-y-6">
        {/* Brand lockup */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-zinc-900 text-emerald-400 shadow-inner">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h1 className="text-[16px] font-medium tracking-tight text-zinc-100">
                Primavera AI
              </h1>
              <p className="text-[12px] text-zinc-500">
                Oracle Primavera P6 Discovery & Execution
              </p>
            </div>
          </div>

          {allowBackToWorkspace && onBackToWorkspace ? (
            <button
              type="button"
              onClick={onBackToWorkspace}
              className="rounded-lg border border-white/10 bg-zinc-900/70 px-2.5 py-1 text-[11.5px] text-zinc-300 transition-colors hover:border-white/20 hover:text-zinc-100"
            >
              Back
            </button>
          ) : null}
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-6 shadow-2xl">
          <div className="space-y-1.5">
            <h2 className="text-[15px] font-medium text-zinc-100">
              Sign in with Primavera P6
            </h2>
            <p className="text-[12.5px] leading-relaxed text-zinc-400">
              Authenticate with your P6 EPPM account to execute read-only Live queries with your own database session.
            </p>
          </div>

          {!initialSession.live_p6_login_available ? (
            <div className="mt-4 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3.5 py-2.5 text-[12px] text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <span>
                {!initialSession.p6_base_url_configured
                  ? 'Live P6 server URL (P6_BASE_URL) is not configured yet on the backend. You can still explore in Mock Mode.'
                  : 'Live P6 mode is disabled (P6_LIVE_ENABLED=false). Continue in Mock Mode or enable Live P6 in server config.'}
              </span>
            </div>
          ) : null}

          <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="p6-username" className="block text-[12px] font-medium text-zinc-300">
                Primavera username
              </label>
              <input
                ref={usernameRef}
                id="p6-username"
                name="username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. admin"
                disabled={submitting || !initialSession.live_p6_login_available}
                className="w-full rounded-xl border border-white/10 bg-zinc-950/80 px-3.5 py-2.5 text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="p6-password" className="block text-[12px] font-medium text-zinc-300">
                Password
              </label>
              <div className="relative">
                <input
                  id="p6-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your P6 password"
                  disabled={submitting || !initialSession.live_p6_login_available}
                  className="w-full rounded-xl border border-white/10 bg-zinc-950/80 py-2.5 pl-3.5 pr-10 text-[13px] text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute inset-y-0 right-2.5 flex items-center px-1 text-zinc-500 hover:text-zinc-200"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="p6-database" className="block text-[12px] font-medium text-zinc-300">
                  Database name
                </label>
                <span className="text-[11px] text-zinc-500">Optional</span>
              </div>
              <div className="relative">
                <Database className="pointer-events-none absolute left-3.5 top-3 h-3.5 w-3.5 text-zinc-500" />
                <input
                  id="p6-database"
                  name="database_name"
                  type="text"
                  value={databaseName}
                  onChange={(e) => setDatabaseName(e.target.value)}
                  placeholder="orcl"
                  disabled={submitting || !initialSession.live_p6_login_available}
                  className="w-full rounded-xl border border-white/10 bg-zinc-950/80 py-2.5 pl-9 pr-3.5 font-mono text-[12.5px] text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/50 focus:outline-none disabled:opacity-50"
                />
              </div>
            </div>

            {error ? (
              <div
                role="alert"
                aria-live="polite"
                className="flex items-start gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-[12px] text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            ) : null}

            <button
              type="submit"
              disabled={submitting || !initialSession.live_p6_login_available}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-[13px] font-medium text-zinc-950 transition-all hover:bg-emerald-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-40"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Signing in to Primavera P6...
                </>
              ) : (
                <>
                  Sign in with Primavera P6
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>

          {/* Divider + Mock Mode option */}
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-white/8" />
            <span className="text-[11px] uppercase tracking-wider text-zinc-500">or</span>
            <div className="h-px flex-1 bg-white/8" />
          </div>

          <button
            type="button"
            disabled={enteringMock || submitting}
            onClick={() => void handleContinueMock()}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-950/70 px-4 py-2.5 text-[12.5px] font-medium text-zinc-200 transition-colors hover:border-amber-500/35 hover:bg-amber-500/8 hover:text-amber-200 disabled:opacity-50"
          >
            {enteringMock ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FlaskConical className="h-3.5 w-3.5 text-amber-400" />
            )}
            Continue in Mock Mode (no P6 login required)
          </button>

          {/* Honest server-side session security note */}
          <div className="mt-5 flex items-start gap-2 rounded-xl border border-white/6 bg-zinc-950/60 px-3 py-2.5 text-[11.5px] leading-relaxed text-zinc-500">
            <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400/80" />
            <span>
              Your P6 <code className="font-mono text-zinc-400">JSESSIONID</code> is kept in an{' '}
              <code className="font-mono text-zinc-400">HttpOnly</code> server-side session and is never stored in browser storage or shared with AI models.
            </span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-1.5 text-[11px] text-zinc-600">
          <ShieldCheck className="h-3.5 w-3.5 text-zinc-500" />
          Read-only GET allowlist enforced across all live API calls
        </div>
      </div>
    </div>
  )
}
