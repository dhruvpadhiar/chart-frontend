"use client"

import { useRef, forwardRef, useEffect, useState } from "react"
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  type Plugin,
} from "chart.js"
import { Chart } from "react-chartjs-2"
import type { OHLCData } from "@/lib/csv-parser"
import { calculateSMA, calculateEMA } from "@/lib/indicators"
import DrawingCanvas from "./drawing-canvas"

const candlestickPlugin: Plugin = {
  id: "candlestick",
  afterDatasetsDraw(chart: any) {
    const { ctx, data, chartArea, scales } = chart
    if (!data.datasets.length) return

    const dataset = data.datasets[0]
    if (!dataset.candleData) return

    const xScale = scales.x
    const yScale = scales.y
    const candleData = dataset.candleData
    const candleWidth = Math.max((xScale.width / candleData.length) * 0.6, 2)

    candleData.forEach((candle: any, index: number) => {
      const xPos = xScale.getPixelForValue(index)
      const openY = yScale.getPixelForValue(candle.o)
      const closeY = yScale.getPixelForValue(candle.c)
      const highY = yScale.getPixelForValue(candle.h)
      const lowY = yScale.getPixelForValue(candle.l)

      const color = candle.c >= candle.o ? "#22c55e" : "#ef4444"
      const wickColor = candle.c >= candle.o ? "#22c55e" : "#ef4444"

      // Draw wick (high-low line)
      ctx.strokeStyle = wickColor
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(xPos, highY)
      ctx.lineTo(xPos, lowY)
      ctx.stroke()

      // Draw candle body
      ctx.fillStyle = color
      ctx.strokeStyle = color
      ctx.lineWidth = 1
      const bodyTop = Math.min(openY, closeY)
      const bodyBottom = Math.max(openY, closeY)
      const bodyHeight = Math.max(bodyBottom - bodyTop, 1)

      ctx.fillRect(xPos - candleWidth / 2, bodyTop, candleWidth, bodyHeight)
      ctx.strokeRect(xPos - candleWidth / 2, bodyTop, candleWidth, bodyHeight)
    })
  },
}

// Register base plugins
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
  candlestickPlugin,
)

interface ChartDisplayProps {
  data: OHLCData[]
  chartType: "candlestick" | "line" | "area"
  indicators: any
  drawingMode: string | null
}

const ChartDisplay = forwardRef<any, ChartDisplayProps>(({ data, chartType, indicators, drawingMode }, ref) => {
  const canvasRef = useRef<any>(null)
  const containerRef = useRef<any>(null)
  const [zoomPluginLoaded, setZoomPluginLoaded] = useState(false)

  // Load zoom plugin only on client side
  useEffect(() => {
    if (typeof window !== "undefined") {
      import("chartjs-plugin-zoom").then((zoomPlugin) => {
        ChartJS.register(zoomPlugin.default)
        setZoomPluginLoaded(true)
      })
    }
  }, [])

  const getChartData = () => {
    if (!data.length) {
      return { labels: [], datasets: [] }
    }

    const labels = data.map((d) => d.dateStr)
    const datasets: any[] = []

    if (chartType === "candlestick") {
      const candleData = data.map((d) => ({
        o: d.open,
        h: d.high,
        l: d.low,
        c: d.close,
      }))

      const candleDataset = {
        label: "Candlestick",
        data: data.map((d) => d.close), // Close prices for positioning
        candleData: candleData, // Store OHLC data for custom rendering
        borderColor: "transparent",
        backgroundColor: "transparent",
        pointRadius: 0,
        fill: false,
        tension: 0,
      }
      datasets.push(candleDataset)
    } else if (chartType === "line") {
      const lineData = {
        label: "Close Price",
        data: data.map((d) => d.close),
        borderColor: "#ffffff",
        borderWidth: 1.5,
        fill: false,
        pointRadius: 0,
        tension: 0.1,
      }
      datasets.push(lineData)
    } else if (chartType === "area") {
      const areaData = {
        label: "Close Price",
        data: data.map((d) => d.close),
        borderColor: "#ffffff",
        backgroundColor: "rgba(255, 255, 255, 0.1)",
        borderWidth: 1.5,
        fill: true,
        pointRadius: 0,
        tension: 0.1,
      }
      datasets.push(areaData)
    }

    // Add indicators
    if (indicators.sma20) {
      const sma20 = calculateSMA(
        data.map((d) => d.close),
        20,
      )
      datasets.push({
        label: "SMA 20",
        data: sma20,
        borderColor: "#9ca3af",
        borderWidth: 1,
        borderDash: [5, 5],
        fill: false,
        pointRadius: 0,
        tension: 0,
      })
    }

    if (indicators.sma50) {
      const sma50 = calculateSMA(
        data.map((d) => d.close),
        50,
      )
      datasets.push({
        label: "SMA 50",
        data: sma50,
        borderColor: "#6b7280",
        borderWidth: 1,
        borderDash: [5, 5],
        fill: false,
        pointRadius: 0,
        tension: 0,
      })
    }

    if (indicators.ema20) {
      const ema20 = calculateEMA(
        data.map((d) => d.close),
        20,
      )
      datasets.push({
        label: "EMA 20",
        data: ema20,
        borderColor: "#d1d5db",
        borderWidth: 1.5,
        fill: false,
        pointRadius: 0,
        tension: 0,
      })
    }

    return { labels, datasets }
  }

  const chartData = getChartData()

  const options = {
    onHover: (event: any, activeElements: any[]) => {
      // Enable crosshair cursor
      if (event.native && event.native.target) {
        event.native.target.style.cursor = activeElements.length > 0 ? "crosshair" : "default"
      }
    },
    responsive: true,
    maintainAspectRatio: false,
    interaction: {
      mode: "index" as const,
      intersect: false,
    },
    plugins: {
      legend: {
        display: true,
        labels: {
          color: "#e5e7eb",
          usePointStyle: true,
          padding: 15,
          font: { size: 12 },
        },
      },
      tooltip: {
        backgroundColor: "rgba(10, 10, 10, 0.98)",
        titleColor: "#ffffff",
        bodyColor: "#e5e7eb",
        borderColor: "#374151",
        borderWidth: 1,
        padding: 12,
        displayColors: true,
        titleFont: { size: 13, weight: "bold" },
        bodyFont: { size: 12 },
        cornerRadius: 4,
        callbacks: {
          title: (context: any) => {
            const dataIndex = context[0].dataIndex
            if (dataIndex >= 0 && dataIndex < data.length) {
              return data[dataIndex].dateStr
            }
            return ""
          },
          label: (context: any) => {
            const dataIndex = context.dataIndex
            if (dataIndex >= 0 && dataIndex < data.length && chartType === "candlestick") {
              const candle = data[dataIndex]
              const change = candle.close - candle.open
              const changePercent = candle.open > 0 ? ((change / candle.open) * 100).toFixed(2) : "0.00"
              const isPositive = change >= 0
              
              return [
                `Open: $${candle.open.toFixed(2)}`,
                `High: $${candle.high.toFixed(2)}`,
                `Low: $${candle.low.toFixed(2)}`,
                `Close: $${candle.close.toFixed(2)} ${isPositive ? "+" : ""}${change.toFixed(2)} (${isPositive ? "+" : ""}${changePercent}%)`,
                `Volume: ${(candle.volume / 1e6).toFixed(2)}M`,
              ]
            }
            return context.dataset.label + ": $" + context.parsed.y.toFixed(2)
          },
          afterLabel: (context: any) => {
            const dataIndex = context.dataIndex
            if (dataIndex >= 0 && dataIndex < data.length && chartType === "candlestick") {
              return ""
            }
            return ""
          },
        },
      },
      zoom: zoomPluginLoaded
        ? {
            zoom: {
              wheel: {
                enabled: true,
                speed: 0.1,
              },
              pinch: {
                enabled: true,
              },
              mode: "xy" as const,
            },
            pan: {
              enabled: true,
              mode: "xy" as const,
              modifierKey: "ctrl" as const,
            },
          }
        : undefined,
    },
    scales: {
      y: {
        type: "linear" as const,
        position: "right" as const,
        grid: {
          color: "rgba(107, 114, 128, 0.15)",
          drawBorder: false,
          lineWidth: 1,
        },
        ticks: {
          color: "#d1d5db",
          font: { size: 12 },
          callback: (value: any) => `$${value.toFixed(2)}`,
        },
      },
      x: {
        grid: {
          display: false,
          drawBorder: false,
        },
        ticks: {
          color: "#d1d5db",
          font: { size: 11 },
          maxRotation: 45,
          minRotation: 0,
          maxTicksLimit: 20,
        },
      },
    },
  }

  const chartTypeToUse = chartType === "candlestick" ? "line" : "line"

  return (
    <div ref={containerRef} className="flex-1 flex flex-col bg-[#0a0a0a] relative overflow-hidden">
      <div className="flex-1 p-4 relative">
        <Chart ref={canvasRef} type={chartTypeToUse} data={chartData} options={options as any} />
        {drawingMode && <DrawingCanvas containerRef={containerRef} drawingMode={drawingMode} />}
        {drawingMode && (
          <div className="absolute top-4 left-4 bg-[#0d1117] border border-[#1f1f1f] px-3 py-1.5 rounded text-xs text-[#9ca3af] z-10">
            Drawing Mode: <span className="text-white font-medium capitalize">{drawingMode}</span>
            <span className="ml-2 text-[#6b7280]">Press Esc to cancel</span>
          </div>
        )}
      </div>

      {/* Volume Bar Chart */}
      <div className="h-24 bg-[#0a0a0a] border-t border-[#1f1f1f] p-4">
        <VolumeChart data={data} labels={chartData.labels} />
      </div>
    </div>
  )
})

ChartDisplay.displayName = "ChartDisplay"

function VolumeChart({ data, labels }: { data: OHLCData[]; labels: string[] }) {
  const volumeRef = useRef<any>(null)

  const chartData = {
    labels,
    datasets: [
      {
        label: "Volume",
        data: data.map((d) => d.volume),
        backgroundColor: data.map((d, i) => {
          if (i === 0) return "rgba(34, 197, 94, 0.6)"
          return data[i].close >= data[i - 1].close ? "rgba(34, 197, 94, 0.6)" : "rgba(239, 68, 68, 0.6)"
        }),
        borderWidth: 0,
        borderRadius: 2,
      },
    ],
  }

  const options = {
    responsive: true,
    maintainAspectRatio: false,
    interaction: { mode: "index" as const, intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: "rgba(10, 10, 10, 0.95)",
        titleColor: "#ffffff",
        bodyColor: "#e5e7eb",
        borderColor: "#374151",
        borderWidth: 1,
        padding: 8,
        callbacks: {
          label: (context: any) => {
            const volume = context.parsed.y
            return `Volume: ${(volume / 1e6).toFixed(1)}M`
          },
        },
      },
    },
    scales: {
      y: {
        type: "linear" as const,
        position: "right" as const,
        grid: { color: "rgba(107, 114, 128, 0.15)", drawBorder: false, lineWidth: 1 },
        ticks: {
          color: "#9ca3af",
          font: { size: 10 },
          callback: (value: any) => `${(value / 1e6).toFixed(0)}M`,
        },
      },
      x: {
        grid: { display: false, drawBorder: false },
        ticks: { display: false },
      },
    },
  }

  return <Chart ref={volumeRef} type="bar" data={chartData} options={options as any} />
}

export default ChartDisplay
