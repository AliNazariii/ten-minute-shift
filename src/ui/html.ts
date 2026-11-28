export function escape(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!)
}

const icons: Record<string, string> = {
  logo: '<path d="M2.5 12h4l2.3-5 3.1 10 2.8-6h6.8"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  board: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 10h16m-11 0v9"/>',
  archive: '<path d="M5 9v11h14V9M4 4h16v5H4zm5 9h6"/>',
  bars: '<path d="M5 19h14M7 15v-3m5 3V8m5 7V5"/>',
  help: '<circle cx="12" cy="12" r="8"/><path d="M10 9.5a2 2 0 1 1 3 1.7c-.8.5-1 1-1 2.1m0 2.8h.01"/>',
  alert: '<path d="m12 4 9 16H3L12 4zm0 5.5v4.5m0 3h.01"/>',
  play: '<path d="m9 5 10 7-10 7z"/>',
  pause: '<path d="M9 5v14m6-14v14"/>',
  step: '<path d="m6 6 8 6-8 6zM17 6v12"/>',
  search: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 4 4"/>',
  terminal: '<rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  network: '<circle cx="12" cy="5" r="2"/><circle cx="6" cy="18" r="2"/><circle cx="18" cy="18" r="2"/><path d="M12 7v6m-6 3v-3h12v3"/>',
  bolt: '<path d="m13.5 3-8 10h6l-1 8 8-11h-6l1-7z"/>',
  chat: '<path d="M5 5h14v10h-7l-4 4v-4H5z"/>',
  check: '<path d="m5 12 4 4 10-9"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  branch: '<circle cx="6" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M6 7v10m12-10v2a4 4 0 0 1-4 4h-2a6 6 0 0 0-6 6"/>',
  download: '<path d="M12 4v10m-4-4 4 4 4-4M5 16v4h14v-4"/>',
  upload: '<path d="M12 15V5m-4 4 4-4 4 4M5 16v4h14v-4"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5zm-9 9 9 5 9-5m-18 4 9 5 9-5"/>',
  grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
}

export function icon(name: string, size = 20) {
  return `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name] ?? icons.layers}</svg>`
}

export const fa = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 1 })
export const latin = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2, useGrouping: false })
export const number = (value: number) => fa.format(value)
export const technical = (value: number | undefined, unit = '') =>
  typeof value === 'number' && Number.isFinite(value)
    ? `<bdi class="mono" dir="ltr">${latin.format(value)}${unit ? ' ' + escape(unit) : ''}</bdi>`
    : '<span>—</span>'
export function time(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  return `${String(minutes).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
