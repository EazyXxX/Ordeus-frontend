import type { ComponentProps } from 'react'
import { ChevronDown } from 'lucide-react'

export function AccountSelect(props: ComponentProps<'select'>) {
  return (
    <span className="relative block min-w-0">
      <select
        {...props}
        className="h-8 w-full appearance-none rounded-lg border border-input bg-transparent py-0 ps-2 pe-9 text-sm text-foreground"
      />
      <ChevronDown
        aria-hidden
        className="pointer-events-none absolute end-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
      />
    </span>
  )
}
