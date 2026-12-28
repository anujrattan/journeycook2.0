// Runs the real server code in functions/ against a made-up database and mail service. Nothing leaves this computer.
// Vite brings rolldown with it, so there is nothing extra to install.
import { rolldown } from 'rolldown'
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { join, relative } from 'node:path'
import * as db from './db.mjs'
const root = fileURLToPath(new URL('../functions', import.meta.url)), dir = fileURLToPath(new URL('../node_modules/.cache/journeycook-tests', import.meta.url))
mkdirSync(dir, { recursive: true })
const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : [] })
export const env = { SUPABASE_URL: 'https://mock.supabase', SUPABASE_SERVICE_ROLE_KEY: 'service', SUPABASE_ANON_KEY: 'anon', CRM_SESSION_SECRET: 'local-only-secret-0123456789abcdef', CRM_EMAIL: 'owner@example.test', CRM_PASSWORD: 'Owner-pass-1', RESEND_API_KEY: 'mock', RAZORPAY_KEY_ID: 'rzp_test_mock', RAZORPAY_KEY_SECRET: 'mocksecret', RAZORPAY_WEBHOOK_SECRET: 'hooksecret' }
export async function load() {
  const list = walk(root); const tag = `-${process.pid}`; const entry = join(dir, `entry${tag}.mjs`)
  writeFileSync(entry, list.map((f, i) => `import * as m${i} from ${JSON.stringify(f)}`).join('\n') + `\nexport default {${list.map((f, i) => `${JSON.stringify('/' + relative(root, f).replace(/\.ts$/, '').replace(/\/index$/, ''))}: m${i}`).join(',')}}`)
  const b = await rolldown({ input: entry, platform: 'node', logLevel: 'silent' }); await b.write({ file: join(dir, `bundle${tag}.mjs`), format: 'esm' }); await b.close()
  const routes = (await import(pathToFileURL(join(dir, `bundle${tag}.mjs`)).href)).default
  rmSync(entry); rmSync(join(dir, `bundle${tag}.mjs`))
  return routes
}
export async function handle(routes, request) {
  const mod = routes[new URL(request.url).pathname]
  const m = request.method, name = 'onRequest' + m[0] + m.slice(1).toLowerCase()
  if (!mod) return new Response('no route', { status: 404 })
  const fn = mod[name] ?? mod.onRequest; if (!fn) return new Response('no method', { status: 405 })
  const waits = []; const response = await fn({ request, env, params: {}, waitUntil: (p) => waits.push(p), next: () => new Response('next'), data: {} })
  await Promise.all(waits); return response
}
export { db }
