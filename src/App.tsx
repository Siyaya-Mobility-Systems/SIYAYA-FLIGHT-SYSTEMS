import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity,
  ArrowUpRight,
  CircleGauge,
  Clock3,
  Flame,
  Gauge,
  Menu,
  Orbit,
  Pause,
  Play,
  RotateCcw,
  Rocket,
  ShieldAlert,
  Sparkles,
  Target,
  Weight,
  X,
} from 'lucide-react'
import {
  createInitialTelemetry,
  DEFAULT_CONFIG,
  stepSimulation,
} from './simulation'
import type {
  FlightSample,
  MissionEvent,
  Telemetry,
  VehicleConfig,
} from './types'

const formatTime = (seconds: number) => {
  const mins = Math.floor(seconds / 60)
  const secs = Math.floor(seconds % 60)
  const tenths = Math.floor((seconds % 1) * 10)
  return `${mins.toString().padStart(2, '0')}:${secs
    .toString()
    .padStart(2, '0')}.${tenths}`
}

const formatNumber = (value: number, digits = 0) =>
  new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(value)

interface RangeFieldProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  unit: string
  icon: React.ReactNode
  onChange: (value: number) => void
}

function RangeField({
  label,
  value,
  min,
  max,
  step,
  unit,
  icon,
  onChange,
}: RangeFieldProps) {
  const progress = ((value - min) / (max - min)) * 100

  return (
    <label className="range-field">
      <span className="field-label">
        <span>{icon}</span>
        {label}
      </span>
      <div className="range-value">
        <strong>{formatNumber(value, step < 1 ? 1 : 0)}</strong>
        <span>{unit}</span>
      </div>
      <input
        aria-label={label}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--range-progress': `${progress}%` } as React.CSSProperties}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <div className="range-limits">
        <span>{formatNumber(min)}</span>
        <span>{formatNumber(max)}</span>
      </div>
    </label>
  )
}

interface MetricCardProps {
  label: string
  value: string
  detail: string
  icon: React.ReactNode
  progress?: number
}

function MetricCard({
  label,
  value,
  detail,
  icon,
  progress,
}: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-head">
        <span>{label}</span>
        <div className="metric-icon">{icon}</div>
      </div>
      <strong>{value}</strong>
      <div className="metric-foot">
        <span>{detail}</span>
        {progress !== undefined && (
          <div className="micro-progress">
            <span style={{ width: `${Math.max(0, progress)}%` }} />
          </div>
        )}
      </div>
    </article>
  )
}

interface MiniChartProps {
  label: string
  value: string
  data: number[]
  color: 'orange' | 'navy'
}

function MiniChart({ label, value, data, color }: MiniChartProps) {
  const width = 300
  const height = 72
  const max = Math.max(...data, 1)
  const points = data
    .map((point, index) => {
      const x = (index / Math.max(data.length - 1, 1)) * width
      const y = height - (point / max) * (height - 8)
      return `${x},${y}`
    })
    .join(' ')

  return (
    <div className="mini-chart">
      <div className="chart-copy">
        <span>{label}</span>
        <strong>{value}</strong>
      </div>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        aria-label={`${label} history chart`}
        role="img"
      >
        <defs>
          <linearGradient id={`fill-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={color === 'orange' ? '#f47721' : '#17233d'}
              stopOpacity=".28"
            />
            <stop
              offset="100%"
              stopColor={color === 'orange' ? '#f47721' : '#17233d'}
              stopOpacity="0"
            />
          </linearGradient>
        </defs>
        <line x1="0" y1="71" x2="300" y2="71" className="chart-axis" />
        {data.length > 1 && (
          <>
            <polygon
              points={`0,72 ${points} 300,72`}
              fill={`url(#fill-${color})`}
            />
            <polyline
              points={points}
              className={`chart-line ${color}`}
              vectorEffect="non-scaling-stroke"
            />
          </>
        )}
      </svg>
    </div>
  )
}

interface FlightViewProps {
  telemetry: Telemetry
  config: VehicleConfig
}

function FlightView({ telemetry, config }: FlightViewProps) {
  const active = ['COUNTDOWN', 'ASCENT', 'COAST'].includes(telemetry.status)
  const ascentProgress = Math.min(1, telemetry.altitude / 200)
  const rocketBottom = 14 + ascentProgress * 61
  const rocketLeft = 19 + ascentProgress * 53
  const rocketRotation =
    telemetry.status === 'READY' || telemetry.status === 'COUNTDOWN'
      ? 0
      : Math.min(66, Math.max(0, (telemetry.time - 8) * 0.6))

  return (
    <div className="flight-view">
      <div className="space-glow" />
      <div className="stars stars-a" />
      <div className="stars stars-b" />
      <div className="trajectory-line" />
      <div
        className={`rocket-vehicle ${active ? 'is-active' : ''} ${
          telemetry.status === 'ORBIT' ? 'is-orbiting' : ''
        }`}
        style={{
          bottom: `${rocketBottom}%`,
          left: `${rocketLeft}%`,
          transform: `rotate(${rocketRotation}deg)`,
        }}
      >
        <div className="rocket-nose" />
        <div className="rocket-body">
          <span>SFS</span>
          <i />
        </div>
        <div className="rocket-fin left" />
        <div className="rocket-fin right" />
        {active && telemetry.status !== 'COUNTDOWN' && (
          <div className="engine-flame" />
        )}
      </div>
      <div className="earth">
        <div className="earth-atmosphere" />
        <div className="earth-land land-one" />
        <div className="earth-land land-two" />
      </div>
      <div className="view-hud top-left">
        <span>SIYAYA X1</span>
        <strong>STAGE {telemetry.stage}</strong>
      </div>
      <div className="view-hud top-right">
        <span>AZIMUTH</span>
        <strong>{formatNumber(config.launchAngle, 1)}°</strong>
      </div>
      <div className="view-hud bottom-right">
        <span>DOWNRANGE</span>
        <strong>{formatNumber(telemetry.downrange, 1)} KM</strong>
      </div>
      <div className="altitude-scale">
        <span>200 KM</span>
        <span>100 KM</span>
        <span>SEA LEVEL</span>
      </div>
      {telemetry.status === 'COUNTDOWN' && (
        <div className="countdown">
          <span>T–</span>
          <strong>{Math.max(0, Math.ceil(5 - telemetry.time))}</strong>
        </div>
      )}
      {telemetry.status === 'ORBIT' && (
        <div className="orbit-banner">
          <Orbit size={18} />
          Orbital insertion complete
        </div>
      )}
    </div>
  )
}

function App() {
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [telemetry, setTelemetry] = useState(() =>
    createInitialTelemetry(DEFAULT_CONFIG),
  )
  const [history, setHistory] = useState<FlightSample[]>([])
  const [events, setEvents] = useState<MissionEvent[]>([
    { time: 0, label: 'Flight computer online', tone: 'neutral' },
    { time: 0, label: 'Vehicle configuration loaded', tone: 'success' },
  ])
  const [speed, setSpeed] = useState(1)
  const [paused, setPaused] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const historyTimer = useRef(0)
  const telemetryRef = useRef(telemetry)

  const isRunning = ['COUNTDOWN', 'ASCENT', 'COAST'].includes(
    telemetry.status,
  )
  const isTerminal = ['ORBIT', 'ABORTED', 'MISSION FAILED'].includes(
    telemetry.status,
  )

  const updateConfig = useCallback(
    (key: keyof VehicleConfig, value: number) => {
      if (telemetry.status !== 'READY') return
      setConfig((current) => ({ ...current, [key]: value }))
      const nextTelemetry = {
        ...telemetryRef.current,
        fuel: key === 'fuel' ? value : telemetryRef.current.fuel,
      }
      telemetryRef.current = nextTelemetry
      setTelemetry(nextTelemetry)
    },
    [telemetry.status],
  )

  useEffect(() => {
    if (!isRunning || paused) return

    let last = performance.now()
    const interval = window.setInterval(() => {
      const now = performance.now()
      const realDt = Math.min((now - last) / 1_000, 0.1)
      last = now

      const result = stepSimulation(
        telemetryRef.current,
        config,
        realDt * speed,
      )
      telemetryRef.current = result.telemetry
      setTelemetry(result.telemetry)

      if (result.events.length) {
        setEvents((existing) => [...result.events, ...existing].slice(0, 12))
      }

      historyTimer.current += realDt * speed
      if (historyTimer.current >= 0.75) {
        historyTimer.current = 0
        setHistory((samples) =>
          [
            ...samples,
            {
              time: result.telemetry.time,
              altitude: result.telemetry.altitude,
              velocity: result.telemetry.velocity,
            },
          ].slice(-80),
        )
      }
    }, 50)

    return () => window.clearInterval(interval)
  }, [config, isRunning, paused, speed])

  const launch = () => {
    if (isTerminal) {
      resetMission()
      return
    }
    if (telemetry.status !== 'READY') return
    const nextTelemetry: Telemetry = {
      ...telemetryRef.current,
      status: 'COUNTDOWN',
      time: 0,
    }
    telemetryRef.current = nextTelemetry
    setTelemetry(nextTelemetry)
    setHistory([])
    setEvents((current) => [
      { time: 0, label: 'Launch sequence initiated', tone: 'warning' },
      ...current,
    ])
  }

  const abort = () => {
    if (!isRunning) return
    const nextTelemetry: Telemetry = {
      ...telemetryRef.current,
      status: 'ABORTED',
    }
    telemetryRef.current = nextTelemetry
    setTelemetry(nextTelemetry)
    setEvents((current) => [
      {
        time: telemetry.time,
        label: 'Flight terminated by operator',
        tone: 'warning',
      },
      ...current,
    ])
  }

  const resetMission = useCallback(() => {
    const nextTelemetry = createInitialTelemetry(config)
    telemetryRef.current = nextTelemetry
    setTelemetry(nextTelemetry)
    setHistory([])
    setPaused(false)
    historyTimer.current = 0
    setEvents([
      { time: 0, label: 'Simulation reset', tone: 'neutral' },
      { time: 0, label: 'Vehicle ready for launch', tone: 'success' },
    ])
  }, [config])

  const altitudeData = useMemo(
    () => history.map((sample) => sample.altitude),
    [history],
  )
  const velocityData = useMemo(
    () => history.map((sample) => sample.velocity / 1_000),
    [history],
  )
  const fuelPercent = (telemetry.fuel / config.fuel) * 100
  const statusClass = telemetry.status.toLowerCase().replace(' ', '-')

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Siyaya Flight Systems home">
          <span className="brand-mark">
            <Rocket size={21} strokeWidth={2.3} />
          </span>
          <span>
            <strong>SIYAYA</strong>
            <small>FLIGHT SYSTEMS</small>
          </span>
        </a>
        <nav className={menuOpen ? 'nav-open' : ''}>
          <a
            className="active"
            href="#simulator"
            onClick={() => setMenuOpen(false)}
          >
            Simulator
          </a>
          <a href="#telemetry" onClick={() => setMenuOpen(false)}>
            Telemetry
          </a>
          <a href="#mission" onClick={() => setMenuOpen(false)}>
            Mission log
          </a>
          <button
            className="nav-close"
            onClick={() => setMenuOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </nav>
        <div className="header-actions">
          <span className="system-status">
            <i />
            Systems nominal
          </span>
          <button
            className="menu-button"
            onClick={() => setMenuOpen(true)}
            aria-label="Open navigation"
          >
            <Menu size={22} />
          </button>
        </div>
      </header>

      <main id="top">
        <section className="hero" id="simulator">
          <div className="eyebrow">
            <span />
            Interactive flight lab
          </div>
          <div className="hero-heading">
            <div>
              <h1>
                Build. Launch.
                <br />
                Reach <em>orbit.</em>
              </h1>
              <p>
                Configure your vehicle, run the ascent profile, and watch every
                critical flight parameter in real time.
              </p>
            </div>
            <div className="mission-summary">
              <div>
                <span>MISSION</span>
                <strong>SFS-001</strong>
              </div>
              <div>
                <span>LOCAL TIME</span>
                <strong>{formatTime(telemetry.time)}</strong>
              </div>
              <div>
                <span>STATUS</span>
                <strong className={statusClass}>{telemetry.status}</strong>
              </div>
            </div>
          </div>
        </section>

        <section className="control-panel">
          <div className="section-title">
            <div>
              <span>01 / Vehicle</span>
              <h2>Launch configuration</h2>
            </div>
            <p>Adjust parameters before committing to launch.</p>
          </div>
          <div
            className={`configuration-grid ${
              telemetry.status !== 'READY' ? 'locked' : ''
            }`}
          >
            <RangeField
              label="Payload mass"
              value={config.payload}
              min={2_000}
              max={24_000}
              step={500}
              unit="kg"
              icon={<Weight size={16} />}
              onChange={(value) => updateConfig('payload', value)}
            />
            <RangeField
              label="Propellant"
              value={config.fuel}
              min={240_000}
              max={520_000}
              step={5_000}
              unit="kg"
              icon={<Flame size={16} />}
              onChange={(value) => updateConfig('fuel', value)}
            />
            <RangeField
              label="Engine thrust"
              value={config.thrust}
              min={5}
              max={11}
              step={0.1}
              unit="MN"
              icon={<Gauge size={16} />}
              onChange={(value) => updateConfig('thrust', value)}
            />
            <RangeField
              label="Launch angle"
              value={config.launchAngle}
              min={72}
              max={90}
              step={0.5}
              unit="deg"
              icon={<Target size={16} />}
              onChange={(value) => updateConfig('launchAngle', value)}
            />
          </div>
        </section>

        <section className="mission-grid">
          <article className="trajectory-card">
            <div className="card-header">
              <div>
                <span>02 / Flight path</span>
                <h2>Trajectory</h2>
              </div>
              <div className={`live-status ${isRunning ? 'active' : ''}`}>
                <i />
                {isRunning ? 'Live simulation' : 'Awaiting launch'}
              </div>
            </div>
            <FlightView telemetry={telemetry} config={config} />
          </article>

          <aside className="launch-console">
            <div className="console-kicker">
              <Sparkles size={16} />
              Mission control
            </div>
            <h2>{isTerminal ? 'Mission complete' : 'Ready for ignition'}</h2>
            <p>
              {telemetry.status === 'READY'
                ? 'Flight computer is green. Finalize the vehicle profile and initiate the launch sequence.'
                : telemetry.status === 'COUNTDOWN'
                  ? 'Automated launch sequence running. All systems are being polled.'
                  : telemetry.status === 'ORBIT'
                    ? 'Vehicle has reached a stable orbital trajectory.'
                    : 'Guidance is actively shaping the ascent profile.'}
            </p>
            <div className="console-stats">
              <div>
                <span>TWR</span>
                <strong>
                  {(
                    (config.thrust * 1_000_000) /
                    ((82_000 + config.payload + config.fuel) * 9.80665)
                  ).toFixed(2)}
                </strong>
              </div>
              <div>
                <span>MAX-Q</span>
                <strong>{formatNumber(telemetry.dynamicPressure, 1)} kPa</strong>
              </div>
              <div>
                <span>STAGE</span>
                <strong>{telemetry.stage} / 2</strong>
              </div>
            </div>
            <button
              className="launch-button"
              onClick={launch}
              disabled={isRunning}
            >
              {isTerminal ? <RotateCcw size={19} /> : <Rocket size={19} />}
              {isTerminal ? 'Reset mission' : 'Initiate launch'}
              <ArrowUpRight size={18} />
            </button>
            <div className="console-controls">
              <button
                onClick={() => setPaused((current) => !current)}
                disabled={!isRunning}
                title={paused ? 'Resume simulation' : 'Pause simulation'}
              >
                {paused ? <Play size={17} /> : <Pause size={17} />}
                {paused ? 'Resume' : 'Pause'}
              </button>
              <button
                onClick={abort}
                disabled={!isRunning}
                title="Abort mission"
              >
                <ShieldAlert size={17} />
                Abort
              </button>
              <button
                onClick={() =>
                  setSpeed((current) =>
                    current === 1 ? 2 : current === 2 ? 4 : 1,
                  )
                }
                disabled={!isRunning}
                title="Change simulation speed"
              >
                <Clock3 size={17} />
                {speed}×
              </button>
            </div>
          </aside>
        </section>

        <section className="telemetry-section" id="telemetry">
          <div className="section-title">
            <div>
              <span>03 / Live data</span>
              <h2>Flight telemetry</h2>
            </div>
            <p>Real-time vehicle performance and environmental loads.</p>
          </div>
          <div className="metrics-grid">
            <MetricCard
              label="Altitude"
              value={`${formatNumber(telemetry.altitude, 1)} km`}
              detail="Target 200 km"
              icon={<ArrowUpRight size={18} />}
              progress={(telemetry.altitude / 200) * 100}
            />
            <MetricCard
              label="Velocity"
              value={`${formatNumber(telemetry.velocity / 1_000, 2)} km/s`}
              detail="Orbital 7.80 km/s"
              icon={<Activity size={18} />}
              progress={(telemetry.velocity / 7_800) * 100}
            />
            <MetricCard
              label="Propellant"
              value={`${formatNumber(fuelPercent, 1)}%`}
              detail={`${formatNumber(telemetry.fuel)} kg remaining`}
              icon={<Flame size={18} />}
              progress={fuelPercent}
            />
            <MetricCard
              label="Acceleration"
              value={`${formatNumber(telemetry.acceleration, 2)} g`}
              detail="Crew limit 4.50 g"
              icon={<CircleGauge size={18} />}
              progress={(telemetry.acceleration / 4.5) * 100}
            />
          </div>

          <div className="data-grid">
            <article className="chart-card">
              <div className="card-header">
                <div>
                  <span>Performance</span>
                  <h3>Ascent profile</h3>
                </div>
                <div className="chart-legend">
                  <span className="orange">Altitude</span>
                  <span className="navy">Velocity</span>
                </div>
              </div>
              <div className="charts">
                <MiniChart
                  label="Altitude"
                  value={`${formatNumber(telemetry.altitude, 1)} km`}
                  data={altitudeData}
                  color="orange"
                />
                <MiniChart
                  label="Velocity"
                  value={`${formatNumber(telemetry.velocity / 1_000, 2)} km/s`}
                  data={velocityData}
                  color="navy"
                />
              </div>
            </article>

            <article className="event-card" id="mission">
              <div className="card-header">
                <div>
                  <span>Sequence</span>
                  <h3>Mission events</h3>
                </div>
                <RotateCcw size={17} />
              </div>
              <div className="event-list">
                {events.slice(0, 5).map((event, index) => (
                  <div className="event-row" key={`${event.label}-${index}`}>
                    <i className={event.tone} />
                    <span>{formatTime(event.time)}</span>
                    <strong>{event.label}</strong>
                  </div>
                ))}
              </div>
            </article>
          </div>
        </section>
      </main>

      <footer>
        <div className="brand footer-brand">
          <span className="brand-mark">
            <Rocket size={18} />
          </span>
          <span>
            <strong>SIYAYA</strong>
            <small>FLIGHT SYSTEMS</small>
          </span>
        </div>
        <p>
          Educational simulation. Flight dynamics are simplified for
          interactive use.
        </p>
        <span>SFS / SIM v1.0</span>
      </footer>
    </div>
  )
}

export default App
