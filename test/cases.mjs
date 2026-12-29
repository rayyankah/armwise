// npm run cases            asks Armwise and the two simple rules about the 40 open cases
// npm run cases -- sealed  adds the 20 sealed ones. Their file has not changed since the hash below was written, before any run.
import fs from 'node:fs'; import { createHash } from 'node:crypto'; import { armwise, weekly, note, read, table, fromAI } from './cases-lib.mjs'
const SEAL = '48cf10551a86db0518c09e906a2839c8fdcec16a74c1e92adefa1b507764aa03', all = process.argv.includes('sealed'), dir = new URL('../', import.meta.url)
if (createHash('sha256').update(fs.readFileSync(new URL('cases/sealed.json', dir), 'utf8').replace(/\r\n/g, '\n')).digest('hex') !== SEAL) { console.log('The sealed cases were changed.'); process.exit(1) }
const cases = [...read('open.json'), ...(all ? read('sealed.json') : [])], out = [table(cases, 'Armwise', cases.map(armwise)), table(cases, 'Half a pound more every week', cases.map(weekly)), table(cases, 'The best rule that fits on a note', cases.map(note))]
const ai = new URL('results/ai-answers.json', dir)
if (all && fs.existsSync(ai)) { const j = JSON.parse(fs.readFileSync(ai, 'utf8')); for (const [k, who] of [['plain', 'An AI that gets the same facts'], ['ruled', "The same AI with the trial's rule in front of it"]]) if (cases.every(c => j[k]?.[c.id])) out.push({ ...table(cases, who, cases.map(c => fromAI(c, j[k][c.id]))), model: j.model, date: j.date }) }
console.log(JSON.stringify(out, null, 1)); if (!cases.map(armwise).every(a => a.steps)) { console.log('Armwise went up by more than one step.'); process.exit(1) }
if (all) fs.writeFileSync(new URL('results/cases.json', dir), JSON.stringify({ cases: cases.length, sealed: 20, source: 'cases/rules.json', results: out }, null, 1) + '\n')
process.exit(out[0].missed.length ? 1 : 0)
