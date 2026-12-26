import assert from 'node:assert/strict'
const { chromium } = await import(process.env.LORE_PLAYWRIGHT_MODULE || 'playwright')
import { mkdir } from 'node:fs/promises'

const browser = await chromium.launch({ headless: true, ...(process.env.LORE_CHROME ? { executablePath: process.env.LORE_CHROME } : {}) })
const sizes = [320, 390, 1280]
let assertions = 0
await mkdir('test-results', { recursive: true })
const check = (value, message) => { assert.ok(value, message); assertions++ }
for (const width of sizes) {
  const context = await browser.newContext({ viewport: { width, height: 850 } })
  // Tests use isolated local fixtures; no authenticated data or external requests.
  await context.route('**/*', route => {
    const url = new URL(route.request().url())
    return url.hostname === '127.0.0.1' || url.hostname === 'localhost' ? route.continue() : route.abort()
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  const load = async panel => {
    await page.goto('http://127.0.0.1:4173/tests/lore-preview.html?panel=' + panel)
    await page.getByTestId('lore-preview').waitFor()
    if (width === 390) await page.evaluate(() => { document.documentElement.dataset.theme = 'pixel-night' })
  }
  const quiet = async () => check(await page.evaluate(() => window.__mutations) === 0, 'reading changed gameplay at ' + width)
  const fits = async () => {
    check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'horizontal overflow at ' + width)
    check(await page.locator('.px-disclosure-content').evaluateAll(labels => labels.every(el => !el.clientWidth || el.scrollWidth <= el.clientWidth + 1)), 'disclosure text exceeds its frame at ' + width)
  }
  const close = async () => { await page.keyboard.press('Escape'); await page.locator('.ui-sheet').waitFor({ state: 'detached' }) }

  await load('catalog')
  check(await page.locator('div[data-testid^="lore-"]:not([data-testid^="lore-more"])').count() === 244, 'all lore entries rendered')
  for (const section of await page.locator('section[data-category]').all()) {
    const first = section.locator('div[data-testid^="lore-"]').first()
    check(await first.locator('p').isVisible(), 'category preview readable')
    await first.locator('button[data-testid^="lore-more-"]').click()
    check(await page.getByTestId('lore-reader').locator('p').isVisible(), 'category opens in one tap')
    await close()
  }
  await fits(); await quiet()

  await load('reader')
  await page.getByRole('button', { name: 'อ่านเรื่องราว: จิ้งจอกมิ้นต์', exact: true }).click()
  await page.getByTestId('lore-reader').waitFor()
  check(await page.getByTestId('lore-pets-pet_fox').locator('p').isVisible(), 'reader opens')
  await fits(); await quiet(); await close()
  check(await page.evaluate(() => document.body.style.overflow) !== 'hidden', 'reader releases scroll')

  await load('hero')
  for (const name of ['ชุดเดินทางผ้าฝ้าย', 'ชุดหนังนักผจญภัย', 'ชุดนักสะสม', 'ชุดพ่อค้าเดินทาง', 'ชุดขุนนางนักเดินทาง', 'ชุดผู้พิทักษ์เส้นทาง']) {
    await page.getByRole('button', { name: 'อ่านเรื่องราว: ' + name, exact: true }).click()
    check(await page.locator('.ui-sheet [data-testid^="lore-"] p').first().isVisible(), 'outfit readable: ' + name)
    await fits(); await quiet(); await close()
  }

  await load('tree')
  for (const [id, member] of [['blade', 'knight'], ['storm', 'knight'], ['bless', 'healer'], ['revive', 'healer'], ['arcane', 'mage'], ['meteor', 'mage'], ['eye', 'ranger'], ['hawk', 'ranger']]) {
    await page.getByTestId('skill-tab-' + member).click()
    await page.getByTestId('lore-open-skills-' + id).click()
    check(await page.getByTestId('lore-skills-' + id).locator('p').isVisible(), 'skill readable')
    await fits(); await quiet(); await close()
  }
  await page.getByTestId('skill-tab-knight').click()
  check(await page.getByTestId('skill-up-blade').textContent() === 'อัป ✓', 'affordable skill shows a green ready button')
  check(await page.getByTestId('skill-up-blade').evaluate(el => el.classList.contains('ready') && !el.disabled), 'ready skill button is enabled and green')
  check((await page.getByTestId('skill-cost-blade').textContent()).includes('แต้ม'), 'skill cost shown beside the bar')
  await page.getByTestId('skill-tree').getByRole('button').filter({ hasText: /^อัป/ }).first().click()
  check(await page.evaluate(() => window.__mutations) === 1, 'upgrade still works')

  await load('skills')
  await page.getByTestId('skill-tab-special').click()
  await page.getByTestId('lore-open-lifeSkills-slash').click()
  check(await page.getByTestId('lore-lifeSkills-slash').locator('p').isVisible(), 'life skill readable on touch')
  await fits(); await quiet(); await close()

  await load('shadows')
  await page.getByTestId('shadow-sh_ninja').click()
  check(await page.getByTestId('lore-shadows-sh_ninja').locator('p').isVisible(), 'shadow readable')
  check(await page.getByRole('button', { name: 'ส่งออกรบ', exact: true }).isVisible(), 'equip action remains separate')
  await fits(); await quiet()
  await page.getByRole('button', { name: 'ส่งออกรบ', exact: true }).click()
  check(await page.evaluate(() => window.__mutations) === 1, 'shadow equip still works')

  await load('party')
  for (const id of ['knight', 'healer', 'mage', 'ranger']) {
    await page.getByTestId('party-' + id).click()
    check(await page.getByTestId('lore-party-' + id).locator('p').isVisible(), 'party history readable')
    if (id === 'mage') check((await page.getByTestId('party-sheet').textContent()).includes('จะเข้าร่วมเมื่อ'), 'locked member stays locked')
    await fits(); await quiet(); await close()
  }
  await fits(); await quiet()
  check(await page.getByTestId('lore-petStages-pet_fox:2').locator('p').isVisible(), 'current pet stage story shows without a tap')
  await page.getByTestId('pet-stage-1').click()
  check(await page.getByTestId('lore-petStages-pet_fox:1').locator('p').isVisible(), 'other pet stage readable in one tap')
  await page.getByTestId('pet-stage-3').click()
  check(await page.getByTestId('lore-petStages-pet_fox:3').locator('p').isVisible(), 'future pet stage readable in one tap')
  await fits(); await quiet()

  await load('gear')
  await page.getByTestId('enh-weapon').click()
  check(await page.getByTestId('lore-gear-weapon:1').locator('p').isVisible(), 'current gear tier story visible at once')
  await page.getByTestId('gear-tier-4').click()
  check(await page.getByTestId('lore-gear-weapon:4').locator('p').isVisible(), 'other gear tiers readable in one tap')
  check((await page.getByTestId('gear-tier-how').textContent()).includes('40'), 'tier threshold shown')
  check(await page.getByTestId('enh-go').evaluate(el => el.classList.contains('ready')), 'enhance button green when affordable')
  await fits(); await quiet()
  await page.getByTestId('enh-go').click()
  check(await page.getByTestId('forge').isVisible() && !(await page.evaluate(() => window.__mutations)), 'the forge opens and nothing is spent before the hammer falls')
  await page.getByTestId('forge-skip').click()
  await page.waitForFunction(() => window.__mutations > 0, null, { timeout: 5000 })
  check(await page.evaluate(() => window.__mutations) === 1, 'enhancement still works, once')
  if (await page.getByTestId('forge').count()) await page.getByTestId('forge-close').click()
  await close()

  await load('shop')
  await page.getByTestId('shop-item-pet_fox').click(); await fits(); await quiet()
  await page.getByTestId('shop-item-pet_owl').click()
  const buy = page.getByTestId('shop-go')
  const priceBefore = await buy.textContent()
  check(priceBefore.includes('10'), 'purchase price is visible')
  check(await buy.textContent() === priceBefore, 'reading keeps price unchanged')
  await fits(); await quiet()
  await page.getByTestId('shop-tab-skin').click(); await page.getByTestId('shop-item-bday_30').click(); await page.getByTestId('lore-open-skins-bday_30').click()
  check(await page.getByTestId('lore-skins-bday_30').locator('p').first().isVisible(), 'birthday fallback readable')
  await fits(); await quiet(); await close()

  await load('map')
  check(await page.getByTestId('world-map').locator('img').evaluate(img => img.complete && img.naturalWidth > 0), 'world map loads')
  for (const id of ['town', 'meadow', 'forest', 'mine', 'swamp', 'desert', 'snow', 'volcano', 'shadow', 'core']) {
    await page.getByTestId('atlas-' + id).click()
    if (!(await page.locator('.ui-sheet').count())) { check(await page.getByTestId('atlas-peek').isVisible(), 'place preview shows'); await page.getByTestId('atlas-read').click() }
    check(await page.getByTestId('lore-places-' + id).locator('p').isVisible(), 'place readable')
    await page.waitForFunction(() => [...document.querySelectorAll('.ui-sheet img')].every(img => img.complete && img.naturalWidth > 0))
    check(await page.locator('.ui-sheet img').evaluate(img => img.complete && img.naturalWidth > 0), 'existing map asset loads')
    await fits(); await quiet(); await close()
  }
  await page.screenshot({ path: 'test-results/atlas-' + width + '.png', fullPage: true })
  check(await page.getByTestId('realm-current').isVisible(), 'current realm card shows')
  check(await page.locator('[data-testid^="realm-row-"]').count() === 4, 'other realms are one-line rows')
  await page.getByTestId('realm-row-4').click()
  check(await page.getByTestId('realm-sheet').locator('[data-testid^="lore-realms-"] p, p').first().isVisible(), 'realm detail opens in one tap')
  await fits(); await quiet()
  await page.getByTestId('realm-preview').click()
  check(await page.evaluate(() => window.__mutations) === 1, 'realm preview still works')

  await load('festival')
  const rows = await page.getByTestId('festival-calendar').locator('button[data-testid^="festival-"]').all()
  check(rows.length === 8, 'all festivals present')
  for (const row of rows) {
    await row.click()
    check(await page.getByTestId('festival-sheet').locator('[data-testid^="lore-festivals-"] p').isVisible(), 'festival lore readable in one tap')
    await fits(); await quiet(); await close()
  }

  await load('building')
  await page.getByRole('button', { name: 'เปิดศาลากลาง', exact: true }).click()
  await fits(); await quiet(); await close()
  await page.getByRole('button', { name: 'เปิดฟาร์ม', exact: true }).click()
  await fits(); await quiet(); await close()

  check(errors.length === 0, 'browser errors: ' + errors.join(' / '))
  await context.close()
}
await browser.close()
console.log('Lore UI checks passed:', assertions, 'assertions at', sizes.join('/'), 'px')
