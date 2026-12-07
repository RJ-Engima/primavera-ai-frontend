import { Check, Copy } from 'lucide-react'
import { useState } from 'react'
import { cn } from '@/lib/utils'

export function JsonViewer({
  data,
  title,
  maxHeightClass = 'max-h-72',
  className,
}: {
  data: unknown
  title?: string
  maxHeightClass?: string
  className?: string
}) {
  const [copied, setCopied] = useState(false)
  const formatted = JSON.stringify(data, null, 2)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(formatted)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // clipboard unavailable
    }
  }

  return (
    <div
      className={cn(
        'overflow-hidden rounded-lg border border-white/8 bg-zinc-950/80',
        className,
      )}
    >
      <div className="flex items-center justify-between border-b border-white/6 bg-zinc-900/50 px-3 py-1.5">
        <span className="font-mono text-[11px] text-zinc-400">
          {title ?? 'JSON'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 transition-colors hover:bg-white/6 hover:text-zinc-200"
        >
          {copied ? (
            <>
              <Check className="h-3 w-3 text-emerald-400" />
              <span className="text-emerald-400">Copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3 w-3" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre
        className={cn(
          'overflow-auto p-3 font-mono text-[12px] leading-relaxed text-zinc-300 break-words whitespace-pre-wrap',
          maxHeightClass,
        )}
      >
        {formatted}
      </pre>
    </div>
  )
}
