export type FlightStatus =
  | 'READY'
  | 'COUNTDOWN'
  | 'ASCENT'
  | 'COAST'
  | 'ORBIT'
  | 'ABORTED'
  | 'MISSION FAILED'

export interface VehicleConfig {
  payload: number
  fuel: number
  thrust: number
  launchAngle: number
}

export interface Telemetry {
  time: number
  altitude: number
  velocity: number
  verticalVelocity: number
  downrange: number
  fuel: number
  acceleration: number
  dynamicPressure: number
  status: FlightStatus
  stage: number
}

export interface FlightSample {
  time: number
  altitude: number
  velocity: number
}

export interface MissionEvent {
  time: number
  label: string
  tone: 'neutral' | 'success' | 'warning'
}
