import type { MouseEvent, ReactNode } from 'react'

interface ButtonProps {
  children: string
  onClick: () => void
  back?: boolean
}

// 連打の2回目が遷移先のボタンに当たっても先に進めない。キーボード操作は0。
function singleClick(onClick: () => void) {
  return (event: MouseEvent<HTMLButtonElement>) => {
    if (event.detail <= 1) onClick()
  }
}

export function GameButton({ children, onClick, back = false }: ButtonProps) {
  return (
    <button type="button" className="game-button" onClick={singleClick(onClick)}>
      {children}
      <svg
        className={back ? 'absolute left-5 size-5 rotate-180' : 'absolute right-5 size-5'}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        <path d="M3 12h17m-7-7 7 7-7 7" />
      </svg>
    </button>
  )
}

export function TitleButton({ onClick }: { onClick: () => void }) {
  return (
    <BackButton onClick={onClick}>
      <svg
        className="size-4"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        <path d="M17 10H3m6-6-6 6 6 6" />
      </svg>
      タイトルに戻る
    </BackButton>
  )
}

export function BackButton({
  children,
  onClick,
  className = '',
  disabled = false,
}: {
  children: ReactNode
  onClick: () => void
  className?: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      className={`back-button ${className}`}
      onClick={singleClick(onClick)}
      disabled={disabled}
    >
      {children}
    </button>
  )
}
