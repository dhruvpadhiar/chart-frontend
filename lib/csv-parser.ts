export interface OHLCData {
  date: Date
  dateStr: string
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export function parseCSVData(csv: string): OHLCData[] {
  const lines = csv.trim().split("\n")
  if (lines.length < 2) throw new Error("Invalid CSV")

  const header = lines[0].split(",").map((h) => h.trim().toLowerCase())
  const dateIdx = header.indexOf("date")
  const openIdx = header.indexOf("open")
  const highIdx = header.indexOf("high")
  const lowIdx = header.indexOf("low")
  const closeIdx = header.indexOf("close")
  const volumeIdx = header.indexOf("volume")

  if (dateIdx === -1 || openIdx === -1 || highIdx === -1 || lowIdx === -1 || closeIdx === -1 || volumeIdx === -1) {
    throw new Error("Missing required columns")
  }

  const data: OHLCData[] = []

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim()
    if (!line) continue

    const parts = line.split(",").map((p) => p.trim())

    try {
      const dateStr = parts[dateIdx]
      const date = parseDate(dateStr)

      data.push({
        date,
        dateStr: date.toLocaleDateString(),
        open: Number.parseFloat(parts[openIdx]),
        high: Number.parseFloat(parts[highIdx]),
        low: Number.parseFloat(parts[lowIdx]),
        close: Number.parseFloat(parts[closeIdx]),
        volume: Number.parseFloat(parts[volumeIdx]),
      })
    } catch (e) {
      console.warn(`Skipping invalid row: ${line}`)
    }
  }

  return data.sort((a, b) => a.date.getTime() - b.date.getTime())
}

function parseDate(dateStr: string): Date {
  // Try multiple date formats: MM-DD-YYYY, YYYY-MM-DD, MM/DD/YYYY
  const formats = [
    /^(\d{2})-(\d{2})-(\d{4})$/, // MM-DD-YYYY
    /^(\d{4})-(\d{2})-(\d{2})$/, // YYYY-MM-DD
    /^(\d{2})\/(\d{2})\/(\d{4})$/, // MM/DD/YYYY
  ]

  for (const format of formats) {
    const match = dateStr.match(format)
    if (match) {
      if (format === formats[0] || format === formats[2]) {
        // MM-DD-YYYY or MM/DD/YYYY
        return new Date(Number.parseInt(match[3]), Number.parseInt(match[1]) - 1, Number.parseInt(match[2]))
      } else {
        // YYYY-MM-DD
        return new Date(Number.parseInt(match[1]), Number.parseInt(match[2]) - 1, Number.parseInt(match[3]))
      }
    }
  }

  throw new Error(`Cannot parse date: ${dateStr}`)
}
