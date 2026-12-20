import { Component, Suspense, type ReactNode } from 'react'

// Keep the rest of the workspace mounted when a panel is loading or fails.
export class Feature extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed)
      return (
        <p className="error" role="alert">
          화면을 열지 못했습니다. 저장 상태와 연결을 확인한 뒤 새로고침하세요.
        </p>
      )
    return <Suspense fallback={<p role="status">불러오는 중…</p>}>{this.props.children}</Suspense>
  }
}
