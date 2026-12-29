// Everyday things and roughly what they weigh, lightest first. `two` means it takes both arms.
// The rare ones are only used in the sum at the end of a workout. split: how to share the weight between both arms. Shapes are drawn on a 24 by 24 square in one colour.
const line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`
const full = d => `<path d="${d}" fill="currentColor"/>`
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="currentColor"/>`

export const THINGS = [
  { id: 'apple', rare: true, name: 'a large apple', w: { lb: 0.5, kg: 0.25 }, art: full('M12 8.2c-2-1.7-7-1.3-7 4.3 0 4.2 2.7 8.5 5 8.5.8 0 1.3-.4 2-.4s1.2.4 2 .4c2.3 0 5-4.3 5-8.5 0-5.6-5-6-7-4.3z') + line('M12 7.5c0-2 .8-3.5 2.6-4.3') },
  { id: 'soup', name: 'a tin of soup', w: { lb: 1, kg: 0.5 }, art: '<path fill="currentColor" fill-rule="evenodd" d="M6 2.6h12a1.3 1.3 0 0 1 1.3 1.3v16.2a1.3 1.3 0 0 1-1.3 1.3H6a1.3 1.3 0 0 1-1.3-1.3V3.9A1.3 1.3 0 0 1 6 2.6zM4.7 5.2v1.2h14.6V5.2zM4.7 17.6v1.2h14.6v-1.2zM12 8.7a3.3 3.3 0 1 0 0 6.6 3.3 3.3 0 0 0 0-6.6z"/>' },
  { id: 'mug', name: 'a full mug', w: { lb: 1.5, kg: 0.75 }, art: full('M4 6h12.5v11a3.5 3.5 0 0 1-3.5 3.5H7.5A3.5 3.5 0 0 1 4 17z') + line('M16.8 9h1.7a2.5 2.5 0 0 1 2.5 2.5v1.5a2.5 2.5 0 0 1-2.5 2.5h-1.7') },
  { id: 'water', rare: true, name: 'a litre of water', w: { lb: 2.2, kg: 1 }, art: full('M9.5 5.8h5c0 2.2 2.5 3 2.5 5.7v9a1.5 1.5 0 0 1-1.5 1.5h-7A1.5 1.5 0 0 1 7 20.5v-9c0-2.7 2.5-3.5 2.5-5.7z') + full('M9.3 2h5.4v2.6H9.3z') },
  { id: 'pan', name: 'a small saucepan', w: { lb: 3, kg: 1.5 }, art: full('M2 9h13.5v7.5a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z') + line('M16.2 11h6.3') + line('M3.2 6.2h11') },
  { id: 'melon', rare: true, name: 'a melon', w: { lb: 4, kg: 1.75 }, art: dot(12, 13, 8.6) + line('M12 4.2c0-1.2.5-2 1.6-2.5') },
  { id: 'kettle', name: 'a full kettle', w: { lb: 5, kg: 2.25 }, art: full('M5.2 21.2h12.2l.8-9.7A5.6 5.6 0 0 0 12.6 5.5h-2.2a5.6 5.6 0 0 0-5.6 6z') + full('M5.2 10.2 1.4 8.6l4 7z') + line('M18 9h1.3a2.6 2.6 0 0 1 2.6 2.6v3.3a2.6 2.6 0 0 1-2.6 2.6h-1.2') + dot(11.5, 3.7, 1.5) },
  { id: 'newborn', name: 'a newborn baby', split: 'With both arms', w: { lb: 7.5, kg: 3.5 }, art: dot(6.8, 9.2, 4) + full('M9.3 13.5c1-2.6 3.4-3.7 6-3 4 1 7 3.7 7 6.3 0 2.4-2 3.7-5 3.7H7.5c-3 0-4.3-2.4-3.2-5.2 1.3 1 3.8.6 5-1.8z') },
  { id: 'bag', name: 'a bag of shopping', split: 'In two bags', w: { lb: 9, kg: 4 }, art: full('M4 8.5h16l1.2 12.3a1 1 0 0 1-1 1.2H3.8a1 1 0 0 1-1-1.2z') + line('M8.2 11V6.2a3.8 3.8 0 0 1 7.6 0V11') },
  { id: 'case', rare: true, name: 'a packed cabin bag', w: { lb: 15, kg: 7 }, art: full('M6.5 7h11A1.5 1.5 0 0 1 19 8.5v10a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 18.5v-10A1.5 1.5 0 0 1 6.5 7z') + line('M9.3 6.5V2.8h5.4v3.7M8 21.8h.01M16 21.8h.01') },
  { id: 'child', name: 'a three-year-old', w: { lb: 31, kg: 14 }, two: true, art: dot(12, 5.2, 3.7) + full('M12 9.8c3 0 5 1.9 5.3 4.7l.4 3h-2.3l-.6 4.5h-5.6l-.6-4.5H6.3l.4-3c.3-2.8 2.3-4.7 5.3-4.7z') },
]
const OWN = line('M12 5v14M5 12h14')
export const art = (id, extra = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${extra}>${THINGS.find(t => t.id === id)?.art || OWN}</svg>`
export const perArm = (t, unit) => (typeof t.w === 'object' ? t.w[unit] : t.w) / (t.two ? 2 : 1)

// What a finished workout comes to: the heaviest thing she matched, and how many times.
export function equals(all, unit) {
  const sets = all.filter(x => x.w !== null) // the legs have no weight
  const top = Math.max(0, ...sets.map(x => x.w)), t = THINGS.filter(t => !t.two && perArm(t, unit) <= top + 1e-6).at(-1), reps = l => l.reduce((n, x) => n + x.reps, 0)
  return t ? { id: t.id, name: t.name, times: reps(sets.filter(x => x.w >= perArm(t, unit) - 1e-6)) } : { id: null, name: null, times: reps(sets) }
}

// Dumbbells are rarely sold in half pounds. The trial used half-pound wrist weights for the steps in between (PMC2730488).
export function hold(w, unit) {
  const size = unit === 'lb' ? 1 : 0.5, bell = Math.floor(w / size + 1e-6) * size, small = unit === 'lb' ? 'half-pound' : '250 g'
  if (w - bell < 1e-6) return ''
  return bell ? `Hold a ${bell} ${unit} dumbbell and wear a ${small} wrist weight.` : `Wear a ${small} wrist weight. You don't need a dumbbell yet.`
}
