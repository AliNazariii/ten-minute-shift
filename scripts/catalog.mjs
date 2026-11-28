import { catalog, families, loadScenario } from '../src/content/catalog.ts'
import { variants } from '../src/content/variants.ts'
import { sources } from '../src/content/sources.ts'

const cases = await Promise.all(catalog.map(item => loadScenario(item.id)))
const incidents = cases.filter(item => item.report.origin === 'incident')
const eventIds = new Set(incidents.flatMap(item => item.sourceIds.filter(id => sources[id]?.incidentDate)))
console.log(JSON.stringify({
  playable: cases.length,
  adapted: incidents.length,
  distinctIncidents: eventIds.size,
  exercises: cases.length - incidents.length,
  variants: variants.length,
  sources: new Set(cases.flatMap(item => item.sourceIds)).size,
  families: Object.fromEntries(Object.entries(families).map(([id, label]) =>
    [label, cases.filter(item => item.meta.family === id).length])),
  sharedSignals: [...new Set(cases.map(item => item.meta.signal))].map(signal => ({
    signal, cases: cases.filter(item => item.meta.signal === signal).map(item => item.id),
  })).filter(group => group.cases.length > 1),
}, null, 2))
