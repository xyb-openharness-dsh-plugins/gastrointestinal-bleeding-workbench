#!/usr/bin/env node
import { createServer } from 'node:http'
import { readFile, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, extname, join, normalize, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT_DIR = join(ROOT, 'docs', 'screenshots')
const PORT = 8139
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png' }

function findChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH
  return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium'].find((p) => existsSync(p)) || null
}

function serve() {
  return new Promise((res) => {
    const server = createServer(async (req, rsp) => {
      const p = decodeURIComponent((req.url || '/').split('?')[0])
      if (p === '/favicon.ico') { rsp.writeHead(204).end(); return }
      const file = join(ROOT, normalize(p).replace(/^([/\\])+/, ''))
      if (!file.startsWith(ROOT)) { rsp.writeHead(403).end(); return }
      try {
        let body = await readFile(file)
        if (file.endsWith('.html')) {
          const ver = (await readFile(join(ROOT, 'VERSION'), 'utf8')).trim()
          body = body.toString('utf8').replaceAll('__VERSION_DISPLAY__', 'v' + ver).replaceAll('__BUILD_DATE__', '2026-11-29')
        }
        rsp.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' }).end(body)
      } catch {
        rsp.writeHead(404).end('not found')
      }
    })
    server.listen(PORT, '127.0.0.1', () => res(server))
  })
}

async function main() {
  const chrome = findChrome()
  if (!chrome) throw new Error('Chrome not found')
  const require = createRequire('/Users/qinxiaoqiang/.workbuddy/binaries/node/workspace/')
  const puppeteer = require('puppeteer-core')
  await mkdir(OUT_DIR, { recursive: true })
  const server = await serve()
  const base = `http://127.0.0.1:${PORT}/public/index.html`
  const browser = await puppeteer.launch({ executablePath: chrome, headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] })
  const page = await browser.newPage()
  await page.setViewport({ width: 1440, height: 960 })
  try {
    await page.goto(base + '#dashboard', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.prestage-card', { timeout: 8000 })
    await page.evaluate(() => window.GIWorkbench.switchProfile('b'))
    await new Promise((r) => setTimeout(r, 400))
    await page.screenshot({ path: join(OUT_DIR, '01-overview-5step.png') })

    await page.click('[data-action="er-handoff-modal"]')
    await page.waitForSelector('.er-handoff-banner', { timeout: 4000 })
    await new Promise((r) => setTimeout(r, 250))
    await page.screenshot({ path: join(OUT_DIR, '02-er-handoff-30s.png') })
    await page.click('[data-action="close-dialog"]')
    await new Promise((r) => setTimeout(r, 200))

    await page.goto(base + '#metrics/hb', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.flip-grid', { timeout: 8000 })
    await page.evaluate(() => window.GIWorkbench.switchProfile('b'))
    await new Promise((r) => setTimeout(r, 400))
    await page.evaluate(() => {
      const el = document.querySelector('.flip-grid')
      if (el) el.scrollIntoView({ block: 'center' })
    })
    await page.click('[data-flip-card="HB"]')
    await new Promise((r) => setTimeout(r, 550))
    await page.screenshot({ path: join(OUT_DIR, '03-metrics-3d-flip.png') })

    await page.evaluate(() => {
      const el = document.querySelector('.chart-svg')
      if (el) el.scrollIntoView({ block: 'center' })
    })
    await new Promise((r) => setTimeout(r, 300))
    await page.screenshot({ path: join(OUT_DIR, '04-onemap-swimlanes.png') })

    await page.goto(base + '#metrics/score', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.score-card', { timeout: 8000 })
    await page.evaluate(() => window.GIWorkbench.switchProfile('b'))
    await new Promise((r) => setTimeout(r, 400))
    await page.screenshot({ path: join(OUT_DIR, '05-gbs-score-model.png') })

    await page.goto(base + '#emergency/hospitals', { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('.er-hosp-grid', { timeout: 8000 })
    await page.evaluate(() => window.GIWorkbench.switchProfile('b'))
    await new Promise((r) => setTimeout(r, 400))
    await page.screenshot({ path: join(OUT_DIR, '06-emergency-hospitals-crud.png') })
  } finally {
    await browser.close()
    server.close()
  }
  console.log('✓ 4 screenshots captured in docs/screenshots/')
}

main().catch((e) => { console.error(e); process.exit(1) })
