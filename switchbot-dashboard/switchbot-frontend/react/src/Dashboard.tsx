import { useState, type ReactNode } from 'react'
import { getDisplayName } from './displayNames'
import { MeterChart } from './MeterChart'
import { isStaleMeter } from './meters'
import { useTheme } from './theme'
import type { MeterDevice, TimeScale } from './types'
import { api, describeError, rateLimitMessage, useDashboard } from './useDashboard'

const TIME_RANGES: Record<TimeScale, string> = {
  hour: 'Last Hour',
  day: 'Last 24 Hours',
  week: 'Last 7 Days',
  month: 'Last 30 Days',
  year: 'Last Year',
}

function MeterCard({ meter, stale = false, children }: {
  meter: MeterDevice
  stale?: boolean
  children?: ReactNode
}) {
  const updated = meter.last_updated ? new Date(meter.last_updated) : null

  return (
    <article className="meter-card">
      <header className="meter-heading">
        <h3>{getDisplayName(meter.device_name)}</h3>
        <span className="badge">{meter.device_type}</span>
      </header>
      {stale && <span className="badge warning" lang="ja">7日以上未更新</span>}
      <div className="meter-stats">
        {meter.current_temperature != null && <span className="badge temperature">Temp {meter.current_temperature}°C</span>}
        {meter.current_humidity != null && <span className="badge humidity">Humidity {meter.current_humidity}%</span>}
        {meter.battery != null && <span className="badge success">Battery {meter.battery}%</span>}
      </div>
      {stale ? <p className="meter-meta" lang="ja">履歴データの取得対象外</p> : children}
      {updated && !Number.isNaN(updated.getTime()) ? (
        <p className="meter-meta">Last updated: <time dateTime={updated.toISOString()}>{updated.toLocaleString()}</time></p>
      ) : stale && <p className="meter-meta" lang="ja">値がありません（データ未受信）</p>}
    </article>
  )
}

export function Dashboard() {
  const { theme, toggleTheme } = useTheme()
  const { snapshot, error, reload } = useDashboard()
  const [timeScale, setTimeScale] = useState<TimeScale>('day')
  const [refreshing, setRefreshing] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [refreshError, setRefreshError] = useState<unknown>()
  const [backupError, setBackupError] = useState<unknown>()
  const pollRateLimit = rateLimitMessage(error)
  const refreshRateLimit = rateLimitMessage(refreshError)
  const statusRateLimit = snapshot?.status.is_rate_limited
    ? `SwitchBot API rate limit reached. Retry in ${snapshot.status.backoff_remaining} seconds.`
    : null
  const rateLimit = pollRateLimit ?? statusRateLimit
  const connected = Boolean(snapshot && (error == null || pollRateLimit))
  const active: MeterDevice[] = []
  const stale: MeterDevice[] = []
  for (const meter of snapshot?.meters ?? []) {
    const group = isStaleMeter(meter, snapshot?.refreshedAt.getTime()) ? stale : active
    group.push(meter)
  }

  async function refresh() {
    setRefreshing(true)
    setRefreshError(undefined)
    try {
      await api.triggerRefresh()
    } catch (error) {
      setRefreshError(error)
    } finally {
      await reload(true)
      setRefreshing(false)
    }
  }

  async function download() {
    setDownloading(true)
    setBackupError(undefined)
    try {
      const { blob, filename } = await api.downloadBackup()
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = filename
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (error) {
      setBackupError(error)
    } finally {
      setDownloading(false)
    }
  }

  return (
    <>
      <header className="topbar">
        <nav className="layout nav" aria-label="Dashboard">
          <div className="brand">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M14 14.8V5a2 2 0 1 0-4 0v9.8a4 4 0 1 0 4 0Z" />
              <path d="M12 12v6m4-12h3m-3 4h2" />
            </svg>
            <h1>Temp Master Dashboard</h1>
          </div>
          <div className="nav-actions">
            <span className={`badge connection ${connected ? 'success' : error && !pollRateLimit ? 'temperature' : ''}`}>
              <span aria-hidden="true" className="status-dot" />
              {connected ? 'Connected' : error ? pollRateLimit ? 'Rate limited' : 'Disconnected' : 'Connecting…'}
            </span>
            <button type="button" className="theme-toggle" onClick={toggleTheme} aria-label="Light mode" aria-pressed={theme === 'light'}>
              <span aria-hidden="true">{theme === 'dark' ? '☾' : '☀'}</span> {theme === 'dark' ? 'Dark' : 'Light'}
            </button>
          </div>
        </nav>
      </header>

      <main className="layout dashboard">
        <section className="overview" aria-labelledby="overview-title">
          <div>
            <p className="eyebrow">ENVIRONMENT MONITORING</p>
            <h2 id="overview-title">Meter overview</h2>
            {snapshot && (
              <p className="monitoring">
                Monitoring {snapshot.status.meters_count} {snapshot.status.meters_count === 1 ? 'meter' : 'meters'}
                <span className="refresh-time">Last refresh: {snapshot.refreshedAt.toLocaleTimeString(undefined, { hour12: false })}</span>
              </p>
            )}
          </div>
          <div className="controls">
            <label htmlFor="time-scale">Time range</label>
            <select id="time-scale" value={timeScale} onChange={(event) => setTimeScale(event.currentTarget.value as TimeScale)}>
              {Object.entries(TIME_RANGES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
            <button type="button" className="primary" disabled={refreshing} onClick={refresh}>
              {refreshing ? 'Refreshing…' : 'Refresh Data'}
            </button>
            <button type="button" disabled={downloading} onClick={download}>
              {downloading ? 'Downloading…' : 'Download Backup'}
            </button>
          </div>
        </section>

        {rateLimit && <p className="notice warning" role="status"><strong>Rate limited.</strong> {rateLimit}</p>}
        {refreshRateLimit && !rateLimit && <p className="notice warning" role="status"><strong>Refresh was rate limited.</strong> {refreshRateLimit}</p>}
        {error != null && !pollRateLimit && <p className="notice temperature" role="alert">Failed to load data: {describeError(error)}</p>}
        {refreshError != null && !refreshRateLimit && <p className="notice temperature" role="alert">Failed to refresh: {describeError(refreshError)}</p>}
        {backupError != null && <p className="notice temperature" role="alert">Failed to download backup: {describeError(backupError)}</p>}
        {!snapshot && error == null && <p role="status">Loading temperature data…</p>}
        {snapshot && (
          <section aria-labelledby="active-title" className="meter-section">
            <h2 id="active-title">Active meters <span className="badge">{active.length}</span></h2>
            {active.length === 0 && <p className="meter-meta">No active meters.</p>}
            <div className="meter-grid">
              {active.map((meter) => (
                <MeterCard key={meter.device_id} meter={meter}>
                  <MeterChart deviceId={meter.device_id} name={getDisplayName(meter.device_name)} timeScale={timeScale} refreshedAt={snapshot.refreshedAt} theme={theme} />
                </MeterCard>
              ))}
            </div>
          </section>
        )}
        {stale.length > 0 && (
          <section aria-labelledby="stale-title" className="meter-section stale-section" lang="ja">
            <h2 id="stale-title">未更新のメーター <span className="badge warning">{stale.length}</span></h2>
            <p className="meter-meta">1週間以上更新されていないデバイス</p>
            <div className="meter-grid">
              {stale.map((meter) => <MeterCard key={meter.device_id} meter={meter} stale />)}
            </div>
          </section>
        )}
        <footer>Temp Master Dashboard · Temperature &amp; humidity monitoring</footer>
      </main>
    </>
  )
}
