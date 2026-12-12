import { useMemo } from 'react'
import { modelBenches, type ModelBench } from '../lesson'
import { Block, Cable, Tag, type XYZ } from './Geometry'
import { InstrumentLayout, type Placement } from './InstrumentPart'
import { BulbScene, SolarScene } from './EnergyScenes'
import { GearRig, LiftRig, SwingRig } from './MechanicsScenes'
import Stage, { pick } from './Stage'
import type { InstrumentView } from './types'

// Mount centres on the original model, in bench coordinates at the inspection pose.
const mounts: Record<ModelBench, Record<string, XYZ>> = {
  pendulum: { pivot: [0, 3.24, 0], string: [0, 2.58, 0], bob: [0, 1.92, 0] },
  gears: { driver: [-2.016, 1.96, 0], idler: [-0.864, 1.96, 0], driven: [1.152, 1.96, 0] },
  hydraulics: { pump: [-1.48, 1.1, 0], hose: [-0.2, 0.3, 0.7], ram: [1.18, 1.3, 0] },
  bulb: { base: [-0.55, 0.68, 0], filament: [-0.55, 1.8, 0], glass: [-0.55, 2.08, 0] },
  solar: { frame: [0, 1.52, 0], cells: [0, 1.59, 0], junction: [0.38, 1.58, -0.53] },
}

function Instrument({ topic }: { topic: ModelBench }) {
  switch (topic) {
    case 'pendulum':
      return <SwingRig settings={{ length_m: 1, mass_g: 150, angle_deg: 0, world: 'earth' }} />
    case 'gears':
      return (
        <GearRig settings={{ driver: 12, driven: 36, idler: true, rpm: 0, torque_nm: 0.5 }} steps={0} />
      )
    case 'hydraulics':
      return <LiftRig settings={{ input_cm2: 2, ram_cm2: 20, volume_ml: 0, effort_n: 0, load_kg: 5 }} />
    case 'bulb':
      return <BulbScene volts={0} powered={false} glass reading={null} />
    case 'solar':
      return (
        <SolarScene
          settings={{ tilt: 25, elevation: 65, irradiance: 0, cell_c: 25, shade: 0 }}
          watts={null}
        />
      )
  }
}

function lead(start: XYZ, end: XYZ): XYZ[] {
  return [
    start,
    [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2, (start[2] + end[2]) / 2 + 0.15],
    end,
  ]
}

export default function InstrumentScene({
  topic,
  parts,
  spread,
  selected,
  onSelect,
  build,
}: InstrumentView) {
  const slots = build?.slots
  const placements = useMemo(() => {
    const result: Record<string, Placement> = {}
    parts.forEach(({ id }, i) => {
      const mount = mounts[topic][id]
      const slot = slots?.indexOf(id) ?? -1
      let position: XYZ = [
        mount[0] + (i - 1) * spread,
        mount[1] + (i === 1 ? spread * 0.65 : 0),
        mount[2],
      ]
      if (slots) position = slot < 0 ? [(i - 1) * 2.7, 0.95, 2.1] : mounts[topic][parts[slot].id]
      result[id] = { mount, position, scale: slots && slot < 0 ? 0.58 : 1 }
    })
    return result
  }, [topic, parts, slots, spread])
  return (
    <Stage
      view="instrument"
      title={`3D · ${modelBenches[topic].name}`}
      hint={
        build
          ? build.linking
            ? 'Tap two occupied stations or their components to add or remove a connection. Green lines show your connections.'
            : 'Select a part, then tap a numbered station to fit it. Use Link fitted parts to make connections.'
          : 'Tap a component to inspect it. Separate the parts to reach components inside the model.'
      }
    >
      <InstrumentLayout.Provider value={{ placements, select: onSelect }}>
        <Instrument topic={topic} />
      </InstrumentLayout.Provider>
      {parts.map((part, i) => {
        const [x, y, z] = placements[part.id].position
        const dock: XYZ = [(i - 1) * 2.7, 3.8, 0.45]
        return (
          <group key={part.id}>
            <group onClick={(e) => pick(e, () => onSelect(part.id))}>
              {(build || selected === part.id || spread > 0.4) && (
                <Tag
                  text={part.name}
                  at={[x, y + 0.4, z + 0.42]}
                  width={1.45}
                  display={selected === part.id}
                />
              )}
            </group>
            {build && (
              <>
                <Block size={[2.4, 0.09, 1.75]} at={[(i - 1) * 2.7, 0.1, 2.1]} color="#8d9e9d" />
                <Cable points={lead(dock, mounts[topic][part.id])} radius={0.012} color="#6d8990" />
                <group onClick={(e) => pick(e, () => build.place(i))}>
                  <Tag text={`${i + 1} · ${part.station}`} at={dock} width={2.25} />
                </group>
              </>
            )}
          </group>
        )
      })}
      {build?.connections.map(([a, b]) => (
        <Cable
          key={`${a}:${b}`}
          points={lead(placements[a].position, placements[b].position)}
          radius={0.035}
          color="#00835a"
        />
      ))}
    </Stage>
  )
}
