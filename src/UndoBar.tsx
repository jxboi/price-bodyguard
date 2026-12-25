import { useEffect, useEffectEvent, useState, type RefObject } from 'react'
import { CrossFade } from './CrossFade'

/** How long a cancelled or replaced plan can be brought back, in milliseconds. */
const undoDuration = 6000

type Props = {
  /** What was cancelled or replaced. A new one each time, which starts the wait again. Without one the bar hides. */
  cancelled?: { notice: string }
  undoButton: RefObject<HTMLButtonElement | null>
  onUndo: () => void
  /** The moment to undo has gone. */
  onEnd: () => void
}

/** Says what was cancelled or replaced, and offers to bring it back for a moment. */
export function UndoBar({ cancelled, undoButton, onUndo, onEnd }: Props) {
  // The last words stay while the bar fades away. Each time it comes back it starts
  // with its new words, and only words that change while it is up fade over.
  const [shown, setShown] = useState({ notice: '', isOpen: false, visit: 0 })
  const isOpen = cancelled !== undefined
  if (isOpen !== shown.isOpen || (cancelled && cancelled.notice !== shown.notice)) {
    setShown({
      notice: cancelled?.notice ?? shown.notice,
      isOpen,
      visit: isOpen && !shown.isOpen ? shown.visit + 1 : shown.visit,
    })
  }

  const end = useEffectEvent(onEnd)
  useEffect(() => {
    if (!cancelled) return
    let timer: number
    const wait = () => {
      timer = window.setTimeout(() => {
        // It never goes away under someone who is on it by keyboard.
        if (undoButton.current!.matches(':focus-visible')) wait()
        else end()
      }, undoDuration)
    }
    wait()
    return () => clearTimeout(timer)
  }, [cancelled, undoButton])

  return (
    <footer className="undo-bar" inert={!cancelled}>
      <p id="undo-notice">
        <CrossFade key={shown.visit} text={shown.notice} />
      </p>
      <button className="text-button" type="button" aria-describedby="undo-notice" ref={undoButton} onClick={onUndo}>
        <span>Undo</span>
      </button>
    </footer>
  )
}
