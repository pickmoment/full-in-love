import { useRef, useLayoutEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Modal({
  children,
  close,
  wide = false,
  labelledBy,
}: {
  children: ReactNode
  close: () => void
  wide?: boolean
  labelledBy?: string
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      className={wide ? 'wide' : ''}
      aria-labelledby={labelledBy}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <button className="close" aria-label="닫기" onClick={close}>
        <X />
      </button>
      {children}
    </dialog>
  )
}
