// node run.mjs <modelsDir> <out.json>: Khronos glTF-Validator over every GLB
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const validator = require('gltf-validator')
const [dir, out] = process.argv.slice(2)
const res = {}
for (const f of readdirSync(dir).filter((f) => f.endsWith('.glb')).sort()) {
  const r = await validator.validateBytes(new Uint8Array(readFileSync(`${dir}/${f}`)), { maxIssues: 50 })
  const codes = {}
  for (const m of r.issues.messages) codes[`${['E', 'W', 'I', 'H'][m.severity]}:${m.code}`] = (codes[`${['E', 'W', 'I', 'H'][m.severity]}:${m.code}`] ?? 0) + 1
  res[f] = { errors: r.issues.numErrors, warnings: r.issues.numWarnings, infos: r.issues.numInfos, hints: r.issues.numHints, codes, validator: r.validatorVersion, tris: r.info?.totalTriangleCount }
  console.log(f, r.issues.numErrors, r.issues.numWarnings, r.issues.numInfos, JSON.stringify(codes))
}
writeFileSync(out, JSON.stringify(res, null, 1))
