import type { Area } from './areas'
import { CrossFade } from './CrossFade'

/** Which area a plan is for, with a pin. Empty when it is the one in use, which the opening screen already names. */
export function AreaTag({ area, id }: { area?: Area; id?: string }) {
  return (
    <div className="area-tag" id={id}>
      <CrossFade text={area ?? ''} />
    </div>
  )
}
