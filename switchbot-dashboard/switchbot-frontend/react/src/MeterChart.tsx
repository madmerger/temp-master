import { Chart, CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js'
import { useEffect, useRef, useState } from 'react'
import { formatTimestamp } from './meters'
import type { MeterReading, TimeScale } from './types'
import type { Theme } from './theme'
import { api, describeError, rateLimitMessage } from './useDashboard'

Chart.register(CategoryScale, Filler, LinearScale, LineController, LineElement, PointElement, Tooltip)

const palettes = {
  dark: { line: '#fb927d', fill: '#fb927d24', text: '#a7bac9', grid: '#a7bac924', panel: '#26394b', border: '#40566b', tooltip: '#f0f5fa' },
  light: { line: '#bd442c', fill: '#bd442c18', text: '#4e6072', grid: '#4e607223', panel: '#f6f8fc', border: '#ced9e4', tooltip: '#172b3f' },
}

const EMPTY_HISTORY: MeterReading[] = []

interface Props {
  deviceId: string
  name: string
  timeScale: TimeScale
  refreshedAt: Date
  theme: Theme
}

export function MeterChart({ deviceId, name, timeScale, refreshedAt, theme }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [result, setResult] = useState<{ timeScale: TimeScale; readings: MeterReading[] }>()
  const [issue, setIssue] = useState<{ timeScale: TimeScale; message: string }>()
  const readings = result?.timeScale === timeScale ? result.readings : EMPTY_HISTORY
  const message = issue?.timeScale === timeScale ? issue.message : undefined

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    api.fetchHistory(deviceId, timeScale, signal).then(
      ({ history }) => {
        setResult({ timeScale, readings: history })
        setIssue(undefined)
      },
      (error: unknown) => {
        if (!signal.aborted) {
          setIssue({ timeScale, message: rateLimitMessage(error) ?? describeError(error) })
        }
      },
    )
    return () => controller.abort()
  }, [deviceId, timeScale, refreshedAt])

  useEffect(() => {
    if (!canvas.current) return
    const colors = palettes[theme]
    const chart = new Chart(canvas.current, {
      type: 'line',
      data: {
        labels: readings.map(({ timestamp }) => formatTimestamp(timestamp, timeScale)),
        datasets: [{
          label: 'Temperature (°C)',
          data: readings.map(({ temperature }) => temperature),
          borderColor: colors.line,
          backgroundColor: colors.fill,
          borderWidth: 2,
          pointRadius: 2,
          pointHoverRadius: 5,
          pointBackgroundColor: colors.line,
          fill: true,
          tension: 0.4,
        }],
      },
      options: {
        animation: false,
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          tooltip: {
            backgroundColor: colors.panel,
            borderColor: colors.border,
            borderWidth: 1,
            titleColor: colors.tooltip,
            bodyColor: colors.tooltip,
            callbacks: { label: ({ parsed }) => parsed.y === null ? '' : `${parsed.y.toFixed(1)}°C` },
          },
        },
        scales: {
          x: { grid: { color: colors.grid }, border: { color: colors.grid }, ticks: { color: colors.text, maxTicksLimit: 8, maxRotation: 0, font: { size: 10 } } },
          y: { grid: { color: colors.grid }, border: { color: colors.grid }, ticks: { color: colors.text, font: { size: 10 }, callback: (value) => `${value}°` } },
        },
      },
    })
    return () => chart.destroy()
  }, [readings, theme, timeScale])

  return (
    <div className="chart">
      <canvas ref={canvas} role="img" aria-label={`Temperature history for ${name}`} />
      {readings.length === 0 && (
        <p className="chart-message">
          {message ?? (result?.timeScale === timeScale ? 'No readings in this time range.' : 'Loading history…')}
        </p>
      )}
      {readings.length > 0 && message && <p className="chart-message">{message}</p>}
    </div>
  )
}
