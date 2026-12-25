import { useLayoutEffect, useRef, useState } from 'react'

type Props = {
  text: string
  /** The part of the text to stress, if it has one. */
  emphasis?: RegExp
}

/**
 * Text that fades from its old words to its new ones when it changes. If it
 * changes again mid-fade, every word on screen carries on from the strength it
 * has reached, so nothing jumps.
 */
export function CrossFade({ text, emphasis }: Props) {
  const root = useRef<HTMLSpanElement>(null)
  // Everything still visible: the current words and any that are fading out.
  const [layers, setLayers] = useState([text])
  if (!layers.includes(text)) setLayers([...layers, text])

  // Once every fade has finished, only the current words stay on the page.
  useLayoutEffect(() => {
    let changedAgain = false
    const fades = root.current!.getAnimations({ subtree: true })
    Promise.allSettled(fades.map((fade) => fade.finished)).then(() => {
      if (!changedAgain) setLayers((current) => (current.length === 1 ? current : [text]))
    })
    return () => {
      changedAgain = true
    }
  }, [text])

  return (
    <span className="cross-fade" ref={root}>
      {layers.map((layer) =>
        layer === text ? (
          <span key={layer}>{stress(layer, emphasis)}</span>
        ) : (
          <span key={layer} className="leaving" aria-hidden="true">
            {stress(layer, emphasis)}
          </span>
        ),
      )}
    </span>
  )
}

function stress(text: string, emphasis?: RegExp) {
  const part = emphasis && text.match(emphasis)?.[0]
  if (!part) return text
  const [before, after] = text.split(part)
  return (
    <>
      {before}
      <strong>{part}</strong>
      {after}
    </>
  )
}
