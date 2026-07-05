import { useEffect, useState } from 'react'
import { Observable } from 'rxjs'

/**
 * Day 3 mental model: React needs snapshots, RxJS gives timelines.
 *
 * An Observable is not a React state value. It is a source that may emit many
 * values over time. This hook is the bridge:
 *
 * 1. Subscribe when the component mounts.
 * 2. Copy each emitted value into React state.
 * 3. Unsubscribe when the component unmounts.
 *
 * Alpha mobile usually uses @react-rxjs/core bind/state for this job. This demo
 * uses a tiny hook so the subscription mechanics stay visible while learning.
 */
export const useObservable = <T,>(observable$: Observable<T>, initialValue: T): T => {
  const [value, setValue] = useState(initialValue)

  useEffect(() => {
    const subscription = observable$.subscribe(setValue)

    return () => subscription.unsubscribe()
  }, [observable$])

  return value
}
