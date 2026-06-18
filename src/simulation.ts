import type { MissionEvent, Telemetry, VehicleConfig } from './types'

export const DEFAULT_CONFIG: VehicleConfig = {
  payload: 12_000,
  fuel: 380_000,
  thrust: 7.8,
  launchAngle: 88,
}

export const createInitialTelemetry = (
  config: VehicleConfig,
): Telemetry => ({
  time: 0,
  altitude: 0,
  velocity: 0,
  verticalVelocity: 0,
  downrange: 0,
  fuel: config.fuel,
  acceleration: 0,
  dynamicPressure: 0,
  status: 'READY',
  stage: 1,
})

export interface SimulationResult {
  telemetry: Telemetry
  events: MissionEvent[]
}

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max)

export const stepSimulation = (
  current: Telemetry,
  config: VehicleConfig,
  dt: number,
): SimulationResult => {
  const events: MissionEvent[] = []
  const next = { ...current }
  next.time += dt

  if (current.status === 'COUNTDOWN') {
    if (next.time >= 5) {
      next.status = 'ASCENT'
      next.time = 0
      events.push({ time: 0, label: 'Liftoff confirmed', tone: 'success' })
    }
    return { telemetry: next, events }
  }

  if (!['ASCENT', 'COAST'].includes(current.status)) {
    return { telemetry: next, events }
  }

  const altitudeM = current.altitude * 1_000
  const dryMass = 82_000 + config.payload
  const totalMass = dryMass + current.fuel
  const throttle =
    current.status === 'COAST'
      ? 0
      : current.dynamicPressure > 32
        ? 0.72
        : current.time < 3
          ? 0.88
          : 1
  const burnRate = config.thrust * 190 * throttle
  const fuelBurn = Math.min(current.fuel, burnRate * dt)
  next.fuel = Math.max(0, current.fuel - fuelBurn)

  if (current.fuel > 0 && next.fuel === 0) {
    next.status = 'COAST'
    events.push({
      time: next.time,
      label: 'Main engine cutoff',
      tone: 'warning',
    })
  }

  const guidanceProgress = clamp((current.time - 12) / 190, 0, 1)
  const targetAngle = 6
  const guidanceAngle =
    config.launchAngle + (targetAngle - config.launchAngle) * guidanceProgress
  const angleRad = (guidanceAngle * Math.PI) / 180
  const gravity = 9.80665 * Math.pow(6_371_000 / (6_371_000 + altitudeM), 2)
  const density = 1.225 * Math.exp(-altitudeM / 8_500)
  const dragForce = 0.5 * density * current.velocity ** 2 * 0.3 * 18
  const dragAcceleration = dragForce / Math.max(totalMass, 1)
  const thrustAcceleration =
    current.fuel > 0 && current.status === 'ASCENT'
      ? (config.thrust * 1_000_000 * throttle) / totalMass
      : 0

  const verticalAcceleration =
    thrustAcceleration * Math.sin(angleRad) -
    gravity -
    dragAcceleration * (current.verticalVelocity >= 0 ? 1 : -1)
  const horizontalAcceleration =
    thrustAcceleration * Math.cos(angleRad) -
    dragAcceleration *
      (current.velocity > 0
        ? Math.sqrt(
            Math.max(
              0,
              1 -
                Math.pow(
                  current.verticalVelocity / Math.max(current.velocity, 1),
                  2,
                ),
            ),
          )
        : 0)

  const previousHorizontalVelocity = Math.sqrt(
    Math.max(0, current.velocity ** 2 - current.verticalVelocity ** 2),
  )
  next.verticalVelocity = current.verticalVelocity + verticalAcceleration * dt
  const horizontalVelocity = Math.max(
    0,
    previousHorizontalVelocity + horizontalAcceleration * dt,
  )
  next.velocity = Math.sqrt(
    next.verticalVelocity ** 2 + horizontalVelocity ** 2,
  )
  next.altitude = Math.max(
    0,
    current.altitude +
      ((current.verticalVelocity + next.verticalVelocity) / 2 / 1_000) * dt,
  )
  next.downrange =
    current.downrange + (horizontalVelocity / 1_000) * dt
  next.acceleration = Math.sqrt(
    verticalAcceleration ** 2 + horizontalAcceleration ** 2,
  ) / 9.80665
  next.dynamicPressure = (0.5 * density * next.velocity ** 2) / 1_000

  if (current.stage === 1 && next.time >= 68) {
    next.stage = 2
    events.push({
      time: next.time,
      label: 'Stage separation',
      tone: 'success',
    })
  }

  if (current.altitude < 80 && next.altitude >= 80) {
    events.push({
      time: next.time,
      label: 'Kármán line approach',
      tone: 'neutral',
    })
  }

  if (
    next.altitude >= 180 &&
    horizontalVelocity >= 6_700 &&
    next.verticalVelocity > -250
  ) {
    next.status = 'ORBIT'
    next.acceleration = 0
    events.push({
      time: next.time,
      label: 'Stable orbit achieved',
      tone: 'success',
    })
  } else if (
    next.altitude <= 0 &&
    next.time > 15 &&
    next.verticalVelocity < 0
  ) {
    next.status = 'MISSION FAILED'
    next.velocity = 0
    next.verticalVelocity = 0
    events.push({
      time: next.time,
      label: 'Vehicle impact detected',
      tone: 'warning',
    })
  } else if (next.time > 360) {
    next.status = 'MISSION FAILED'
    events.push({
      time: next.time,
      label: 'Orbital insertion window missed',
      tone: 'warning',
    })
  }

  return { telemetry: next, events }
}
