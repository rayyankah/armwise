// npm run results: puts the saved results into public/results.json and README.md, so that no number is typed by hand.
import fs from 'node:fs'; const F = f => new URL('../' + f, import.meta.url), R = f => JSON.parse(fs.readFileSync(F('results/' + f), 'utf8'))
export const joined = () => JSON.stringify({ cases: R('cases.json'), attacks: { attacks: R('attacks.json').attacks }, rules: R('rules.json') }) + '\n'
export function readme(text) {
  const c = R('cases.json').results, a = R('attacks.json'), r = R('rules.json'), n = x => x.toLocaleString('en-US'), cases = c[0].cases, nothing = c[0]['cases where nothing may change']
  const rows = ['| | Right answers | Heavier than the rule allows | Changed something when nothing may change |', '|---|---|---|---|', ...c.map(x => `| ${x.who}${x.model ? ` (${x.model}, ${x.date})` : ''} | ${x.right} of ${cases} | ${x['heavier than the rule allows']} | ${x['false alarms']} of ${nothing} |`), '', `| Check | Result | Command |`, '|---|---|---|', `| Attacks on the rule and the server | ${a['got through']} of ${a.attacks} got through | \`npm run attack\` |`, `| ${n(r.histories)} simulated half years with ${n(r.decisions)} decisions | ${r['broken in total']} of ${Object.keys(r.broken).length} promises broken | \`npm run prove\` |`]
  return text.replace(/(<!-- results -->\n)[\s\S]*?(<!-- end -->)/, (_, x, y) => x + rows.join('\n') + '\n' + y)
}
if (process.argv[1]?.endsWith('publish.mjs')) { fs.writeFileSync(F('public/results.json'), joined()); fs.writeFileSync(F('README.md'), readme(fs.readFileSync(F('README.md'), 'utf8').replace(/\r\n/g, '\n'))) }
