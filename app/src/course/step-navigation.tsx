import { useState } from 'react'
import { ChevronLeft, ChevronRight, CornerUpRight, RotateCcw } from 'lucide-react'

// Browsing lessons never changes the saved completion count.
export function useCourseNavigation(completed: number, selectFile?: (index: number) => void) {
  const [review, setReview] = useState<number>()
  const [outline, setOutline] = useState(false)
  const index = review ?? completed
  function goTo(target: number) {
    if (target < 0 || target > completed) return
    setReview(target === completed ? undefined : target)
    setOutline(false)
    selectFile?.(target)
  }
  return { index, completed, reviewing: index < completed, outline, setOutline, goTo }
}

export function StepNavigation({
  navigation: { index, completed, reviewing, outline, goTo },
  total,
  restart,
  title,
  titleAt,
}: {
  navigation: ReturnType<typeof useCourseNavigation>
  total: number
  restart?: () => void
  title: string
  titleAt: (index: number) => string
}) {
  if (outline) return null
  const finish = completed === total
  const destination = (i: number) => (i === total ? '완료 화면' : `${i + 1}단계 · ${titleAt(i)}`)
  return (
    <div className="courseSteps" role="navigation" aria-label="수업 단계 이동">
      <div className="stepControls">
        {(index > 0 || reviewing) && (
          <button
            disabled={index === 0}
            title={index > 0 ? destination(index - 1) : undefined}
            onClick={() => goTo(index - 1)}
          >
            <ChevronLeft /> 이전 단계
          </button>
        )}
        <div className="courseCount" aria-live="polite">
          {reviewing ? '복습' : title} · {index === total ? '완료' : `${index + 1} / ${total}단계`}
        </div>
        {!reviewing && !finish && restart && (
          <button
            className="restartStep"
            title="이번 단계 처음부터 다시 하기"
            aria-label="이번 단계 처음부터 다시 하기"
            onClick={restart}
          >
            <RotateCcw /> 다시 하기
          </button>
        )}
        {reviewing && (
          <button title={destination(index + 1)} onClick={() => goTo(index + 1)}>
            {index + 1 === total ? '완료 화면' : '다음 단계'} <ChevronRight />
          </button>
        )}
      </div>
      <div className="courseTrack" aria-hidden>
        {Array.from({ length: total }, (_, i) => (
          <i key={i} className={i === index ? 'now' : i < completed ? 'done' : ''} />
        ))}
      </div>
      {reviewing && (
        <button className="resumeCourse" title={destination(completed)} onClick={() => goTo(completed)}>
          <CornerUpRight /> 현재 진도로 돌아가기
          <span aria-hidden>{finish ? '완료' : `${completed + 1}단계`}</span>
        </button>
      )}
    </div>
  )
}
