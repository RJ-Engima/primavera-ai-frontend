import { Check, Copy } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { cn } from '@/lib/utils'

function CodeBlock({
  language,
  code,
}: {
  language?: string
  code: string
}) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // ignore
    }
  }

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-white/10 bg-zinc-950/90">
      <div className="flex items-center justify-between border-b border-white/8 bg-zinc-900/70 px-3 py-1.5">
        <span className="font-mono text-[11px] text-zinc-400">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-zinc-400 transition-colors hover:bg-white/8 hover:text-zinc-100"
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
      <pre className="overflow-x-auto p-3 font-mono text-[12px] leading-relaxed text-zinc-200">
        <code>{code}</code>
      </pre>
    </div>
  )
}

export function MarkdownMessage({
  content,
  streaming = false,
  className,
}: {
  content: string
  streaming?: boolean
  className?: string
}) {
  return (
    <div
      className={cn(
        'text-[13.5px] leading-[1.65] text-zinc-200 break-words',
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => (
            <h1 className="mb-2 mt-3 first:mt-0 text-[16px] font-semibold tracking-tight text-zinc-100">
              {children}
            </h1>
          ),
          h2: ({ children }) => (
            <h2 className="mb-2 mt-3 first:mt-0 text-[14.5px] font-semibold tracking-tight text-zinc-100">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mb-1.5 mt-2.5 first:mt-0 text-[13.5px] font-medium text-zinc-100">
              {children}
            </h3>
          ),
          p: ({ children }) => <p className="mb-2.5 last:mb-0">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-zinc-100">{children}</strong>
          ),
          em: ({ children }) => (
            <em className="italic text-zinc-300">{children}</em>
          ),
          ul: ({ children }) => (
            <ul className="mb-2.5 last:mb-0 list-disc space-y-1 pl-5 marker:text-emerald-400/70">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="mb-2.5 last:mb-0 list-decimal space-y-1 pl-5 marker:text-zinc-400">
              {children}
            </ol>
          ),
          li: ({ children }) => <li className="leading-relaxed">{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-2.5 border-l-2 border-emerald-500/40 pl-3 text-zinc-300">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-3 border-white/10" />,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-emerald-400 underline decoration-emerald-500/40 underline-offset-2 hover:text-emerald-300"
            >
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="my-3 overflow-x-auto rounded-lg border border-white/10 bg-zinc-950/60">
              <table className="w-full border-collapse text-left text-[12.5px]">
                {children}
              </table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="border-b border-white/10 bg-zinc-900/70 text-[11.5px] font-medium text-zinc-300 uppercase tracking-wider">
              {children}
            </thead>
          ),
          tbody: ({ children }) => (
            <tbody className="divide-y divide-white/6">{children}</tbody>
          ),
          tr: ({ children }) => (
            <tr className="transition-colors hover:bg-white/[0.02]">{children}</tr>
          ),
          th: ({ children }) => <th className="px-3 py-2">{children}</th>,
          td: ({ children }) => (
            <td className="px-3 py-2 text-zinc-300">{children}</td>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className: codeClassName, children }) => {
            const rawText = extractText(children).replace(/\n$/, '')
            const match = /language-(\w+)/.exec(codeClassName || '')
            const isBlock = Boolean(match) || rawText.includes('\n')
            if (isBlock) {
              return <CodeBlock language={match?.[1]} code={rawText} />
            }
            return (
              <code className="rounded border border-white/10 bg-white/[0.06] px-1.5 py-0.5 font-mono text-[12px] text-emerald-300">
                {children}
              </code>
            )
          },
        }}
      >
        {content}
      </ReactMarkdown>
      {streaming ? <span aria-hidden="true" className="streaming-caret" /> : null}
    </div>
  )
}

function extractText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') {
    return String(node)
  }
  if (Array.isArray(node)) {
    return node.map(extractText).join('')
  }
  if (node && typeof node === 'object' && 'props' in node) {
    const props = (node as { props?: { children?: ReactNode } }).props
    return extractText(props?.children)
  }
  return ''
}
