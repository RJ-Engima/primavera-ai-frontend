import { cn } from '@/lib/utils'

const METHOD_STYLES: Record<string, string> = {
  GET: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
  POST: 'bg-sky-500/10 text-sky-400 border-sky-500/20',
  PUT: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
  PATCH: 'bg-violet-500/10 text-violet-400 border-violet-500/20',
  DELETE: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
}

export function MethodBadge({
  method,
  className,
}: {
  method: string
  className?: string
}) {
  const upper = method.toUpperCase()
  const style =
    METHOD_STYLES[upper] ?? 'bg-zinc-500/10 text-zinc-400 border-zinc-500/20'

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase select-none',
        style,
        className,
      )}
    >
      {upper}
    </span>
  )
}
