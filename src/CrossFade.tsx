import { useState } from 'react'

/** Text that fades from its old words to its new ones when it changes. */
export function CrossFade({ text }: { text: string }) {
  const [shown, setShown] = useState<{ text: string; leaving?: string }>({ text })
  if (text !== shown.text) setShown({ text, leaving: shown.text })

  return (
    <span className="cross-fade">
      {shown.leaving !== undefined && (
        <span
          key={`leaving ${shown.leaving}`}
          className="leaving"
          aria-hidden="true"
          onAnimationEnd={() => setShown({ text })}
        >
          {shown.leaving}
        </span>
      )}
      <span key={text} className={shown.leaving === undefined ? undefined : 'arriving'}>
        {text}
      </span>
    </span>
  )
}
