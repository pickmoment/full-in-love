import type { Command, Signal } from './protocol.ts'
export interface Link {
  postMessage(command: Command, transfer?: Transferable[]): void
  onmessage: ((event: MessageEvent<Signal>) => void) | null
  onerror: ((message: string) => void) | null
  terminate(): void
}
export function connect(): Link {
  const url = new URL(import.meta.env.VITE_RUNNER_URL || 'http://localhost:4175/runner/')
  if (url.origin === location.origin) throw Error('실행기와 편집기의 출처가 같아 실행할 수 없습니다.')
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.className = 'relay'
  const { port1, port2 } = new MessageChannel()
  const timeout = setTimeout(() => link.onerror?.('실행기 연결 시간 초과'), 5000)
  function ready(event: MessageEvent) {
    if (event.source !== frame.contentWindow || event.origin !== url.origin || event.data !== 'relay-ready')
      return
    window.removeEventListener('message', ready)
    clearTimeout(timeout)
    frame.contentWindow!.postMessage('bind', url.origin, [port2])
  }
  const link: Link = {
    onmessage: null,
    onerror: null,
    postMessage: (command, transfer = []) => port1.postMessage(command, transfer),
    terminate() {
      clearTimeout(timeout)
      window.removeEventListener('message', ready)
      port1.close()
      frame.remove()
    },
  }
  port1.onmessage = (e) => link.onmessage?.(e)
  port1.onmessageerror = () => link.onerror?.('실행기 메시지 오류')
  window.addEventListener('message', ready)
  frame.src = url.href
  document.body.append(frame)
  return link
}
