import type { ReactNode } from 'react'
import { Lightbulb } from 'lucide-react'

export function LessonHelp({ hint, code, children }: { hint: string; code?: string; children?: ReactNode }) {
  return (
    <>
      <details className={code ? 'lessonClue' : 'courseHint'}>
        <summary>
          <Lightbulb /> 힌트 보기
        </summary>
        <p>{hint}</p>
        {!code && children}
      </details>
      {code && (
        <details className="courseHint">
          <summary>예시 코드 보기</summary>
          <pre>{code}</pre>
          {children}
        </details>
      )}
    </>
  )
}
