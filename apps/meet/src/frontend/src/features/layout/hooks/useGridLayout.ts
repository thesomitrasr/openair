import { GRID_LAYOUTS, selectGridLayout } from '@livekit/components-core'
import type {
  GridLayoutDefinition,
  GridLayoutInfo,
} from '@livekit/components-core'
import * as React from 'react'
import { useSize } from '@/features/rooms/livekit/hooks/useResizeObserver'

// The original shows two people at a time on a phone. Up to eight fit, in two columns.
const NARROW = 560
const PHONE_LAYOUTS: GridLayoutDefinition[] = [
  { columns: 1, rows: 1 },
  { columns: 1, rows: 2, orientation: 'portrait' },
  { columns: 2, rows: 1, orientation: 'landscape' },
  { columns: 1, rows: 3, minHeight: 420, orientation: 'portrait' },
  { columns: 2, rows: 2 },
  { columns: 2, rows: 3, minHeight: 360 },
  { columns: 2, rows: 4, minHeight: 480 },
]

/**
 * The `useGridLayout` hook tries to select the best layout to fit all tiles.
 * If the available screen space is not enough, it will reduce the number of maximum visible
 * tiles and select a layout that still works visually within the given limitations.
 * As the order of tiles changes over time, the hook tries to keep visual updates to a minimum
 * while trying to display important tiles such as speaking participants or screen shares.
 *
 * @example
 * ```tsx
 * const { layout } = useGridLayout(gridElement, trackCount);
 * ```
 * @public
 */
export function useGridLayout(
  /** HTML element that contains the grid. */
  gridElement: React.RefObject<HTMLDivElement>,
  /** Count of tracks that should get laid out */
  trackCount: number,
  options: {
    gridLayouts?: GridLayoutDefinition[]
  } = {}
): { layout: GridLayoutInfo; containerWidth: number; containerHeight: number } {
  const { width, height } = useSize(gridElement)
  const gridLayouts =
    options.gridLayouts ??
    (width > 0 && width < NARROW ? PHONE_LAYOUTS : GRID_LAYOUTS)
  const layout = selectGridLayout(gridLayouts, trackCount, width, height)

  React.useEffect(() => {
    if (gridElement.current && layout) {
      gridElement.current.style.setProperty(
        '--lk-col-count',
        layout?.columns.toString()
      )
      gridElement.current.style.setProperty(
        '--lk-row-count',
        layout?.rows.toString()
      )
    }
  }, [gridElement, layout])

  return {
    layout,
    containerWidth: width,
    containerHeight: height,
  }
}
