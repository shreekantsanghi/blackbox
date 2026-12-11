import { createContext, useContext, useLayoutEffect, useRef, type ReactNode } from 'react'
import { useThree } from '@react-three/fiber'
import { Group, Matrix4 } from 'three'
import { pick } from './Stage'
import type { XYZ } from './Geometry'

export interface Placement {
  mount: XYZ
  position: XYZ
  scale: number
}
export const InstrumentLayout = createContext<{
  placements: Record<string, Placement>
  select: (part: string) => void
} | null>(null)

/** In a Lab the meshes retain their original parent, material, animation and handlers. */
export function InstrumentPart({ id, children }: { id: string; children: ReactNode }) {
  const layout = useContext(InstrumentLayout)
  if (!layout) return <>{children}</>
  return (
    <Positioned placement={layout.placements[id]} select={() => layout.select(id)}>
      {children}
    </Positioned>
  )
}

function Positioned({
  placement,
  select,
  children,
}: {
  placement: Placement
  select: () => void
  children: ReactNode
}) {
  const group = useRef<Group>(null)
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    const obj = group.current
    if (!obj?.parent) return
    // A part may span nested groups (e.g. the lift ram). Move it about its physical
    // mounting point in bench coordinates, regardless of its original local origin.
    obj.parent.updateWorldMatrix(true, false)
    const parent = obj.parent.matrixWorld
    const {
      mount: [x, y, z],
      position,
      scale,
    } = placement
    obj.matrix
      .copy(parent)
      .invert()
      .multiply(new Matrix4().makeTranslation(...position))
      .multiply(new Matrix4().makeScale(scale, scale, scale))
      .multiply(new Matrix4().makeTranslation(-x, -y, -z))
      .multiply(parent)
    obj.matrixWorldNeedsUpdate = true
    invalidate()
  }, [placement, invalidate])
  return (
    <group ref={group} matrixAutoUpdate={false} onClick={(e) => pick(e, select)}>
      {children}
    </group>
  )
}
