import { Spinner } from '../../shared/ui'

export function FullScreenSpinner({ label }: { label: string }) {
  return (
    <div className="flex h-full min-h-screen flex-col items-center justify-center gap-3 text-muted">
      <Spinner label={label} className="h-6 w-6" />
      <p aria-hidden className="text-sm">
        {label}
      </p>
    </div>
  )
}
