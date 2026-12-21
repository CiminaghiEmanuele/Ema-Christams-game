import { devices, expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { gameIds } from '../../src/types/arcade'
import type { GameId } from '../../src/types/arcade'

async function start(page: Page, game: GameId) {
  await page.goto(`/?gioco=${game}`)
  await page.getByRole('button', { name: 'Gioca', exact: true }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('textbox', { name: 'Il tuo nickname' }).fill('FollettoBlu')
  await dialog.getByRole('button', { name: 'Inizia la partita' }).click()
}

for (const id of gameIds) {
  test(`${id} carica il campo e accetta input senza errori`, async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', error => errors.push(error.message))
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()) })
    await start(page, id)
    if (id === 'christmas-memory') {
      await expect(page.getByTestId('memory-stage')).toBeVisible()
      await page.getByRole('button', { name: 'Carta 1 coperta' }).click()
      await expect(page.locator('.memory-card[data-open=true]')).toHaveCount(1)
    } else if (id === 'azure-outage') {
      await expect(page.getByTestId('outage-stage')).toBeVisible()
      await expect(page.getByRole('meter')).toHaveCount(4)
      await page.keyboard.press('1')
      await expect(page.getByRole('link', { name: 'Microsoft Learn' })).toBeVisible()
    } else {
      const canvas = page.getByTestId('phaser-stage').locator('canvas')
      await expect(canvas).toBeVisible()
      await expect.poll(() => canvas.evaluate((element: HTMLCanvasElement) => element.getContext('2d')?.getImageData(480, 280, 1, 1).data[3] ?? 0)).toBe(255)
      const key = id === 'frozen-escape' ? 'ArrowRight' : 'Space'
      await page.keyboard.press(key)
      await canvas.click()
      await expect(page.getByRole('img', { name: 'Ritratto di Ema' })).toBeVisible()
    }
    expect(errors).toEqual([])
  })
}

test('sospende un gioco quando la pagina è nascosta e riparte su richiesta', async ({ page }) => {
  await start(page, 'christmas-run')
  await expect(page.getByTestId('phaser-stage').locator('canvas')).toBeVisible()
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
  })
  const dialog = page.getByRole('dialog', { name: 'Partita in pausa' })
  await expect(dialog).toBeVisible()
  const time = await page.locator('.hud span').nth(1).innerText()
  await page.waitForTimeout(1100)
  expect(await page.locator('.hud span').nth(1).innerText()).toBe(time)
  await page.evaluate(() => { Reflect.deleteProperty(document, 'hidden'); document.dispatchEvent(new Event('visibilitychange')) })
  await dialog.getByRole('button', { name: 'Riprendi' }).click()
  await expect.poll(() => page.locator('.hud span').nth(1).innerText()).not.toBe(time)
  await page.getByRole('button', { name: 'Pausa', exact: true }).click()
  await dialog.getByRole('button', { name: 'Ricomincia' }).click()
  await expect(page.locator('.hud span').nth(1)).toHaveText('2:00')
})

test('porta a termine una partita, salva il record e scarica le due cartoline', async ({ page }) => {
  test.setTimeout(60000)
  await page.addInitScript(() => {
    const random = crypto.getRandomValues.bind(crypto)
    crypto.getRandomValues = ((array: Uint32Array) => {
      if (array instanceof Uint32Array && array.length === 1) { array[0] = 42; return array }
      return random(array)
    }) as typeof crypto.getRandomValues
  })
  const { memoryDeck } = await import('../../src/games/christmas-memory/rules')
  await start(page, 'christmas-memory')
  const deck = memoryDeck(42, 6)
  const cards = page.locator('.memory-card')
  const pairs = [...new Set(deck)].map(face => [deck.indexOf(face), deck.lastIndexOf(face)])
  for (const [a, b] of pairs) {
    await cards.nth(a).click()
    await cards.nth(b).click()
    await expect(cards.nth(a)).toHaveAttribute('data-matched', 'true')
    if (a !== pairs.at(-1)?.[0]) await expect(cards.nth(pairs.at(-1)![0])).toHaveAttribute('aria-disabled', 'false')
  }
  await expect(page.getByRole('heading', { name: 'Che Natale!' })).toBeVisible()
  await expect(page.getByText('Memoria Fotografica', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Apri anteprima' }).click()
  const preview = page.getByRole('img', { name: /Anteprima della cartolina/ })
  for (const format of ['square', 'story']) {
    await page.getByLabel('Formato').selectOption(format)
    await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(format === 'story' ? 1920 : 1080)
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Scarica risultato' }).click()])
    const fs = await import('node:fs/promises')
    const bytes = await fs.readFile((await download.path())!)
    expect(bytes.readUInt32BE(16)).toBe(1080)
    expect(bytes.readUInt32BE(20)).toBe(format === 'story' ? 1920 : 1080)
  }
  await page.getByRole('button', { name: 'Chiudi anteprima' }).click()
  await expect(preview).toHaveCount(0)
  await page.getByRole('button', { name: 'Apri anteprima' }).click()
  await expect.poll(() => preview.evaluate((image: HTMLImageElement) => image.naturalHeight)).toBe(1920)
  await page.reload()
  await page.getByRole('button', { name: 'Classifica', exact: true }).click()
  await expect(page.getByText('La tua posizione: 1')).toBeVisible()
  await page.getByLabel('Risultati').selectOption('100')
  await expect(page.getByText('FollettoBlu', { exact: false })).toBeVisible()
})

test('il villaggio mobile si scorre senza overflow della pagina', async ({ browser }) => {
  const page = await browser.newPage(devices['Pixel 7'])
  await page.goto('/')
  const viewport = page.locator('.village-viewport')
  await expect(page.getByText('Scorri per esplorare il villaggio')).toBeVisible()
  const before = await viewport.evaluate(element => element.scrollLeft)
  await page.getByRole('button', { name: 'Attrazione successiva' }).click()
  await expect.poll(() => viewport.evaluate(element => element.scrollLeft)).not.toBe(before)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await expect(page.getByRole('heading', { name: 'Christmas Memory' })).toBeVisible()
  await page.close()
})

test('l’installazione PWA conserva anche i giochi a caricamento differito', async ({ page, context, baseURL }) => {
  await page.goto('/?gioco=christmas-memory')
  await page.evaluate(() => navigator.serviceWorker.ready)
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  const manifest = await (await page.request.get('/manifest.webmanifest')).json()
  expect(manifest.display).toBe('standalone')
  for (const icon of manifest.icons) expect((await page.request.get(icon.src)).ok()).toBe(true)
  await context.setOffline(true)
  await start(page, 'christmas-memory')
  await expect(page.getByTestId('memory-stage')).toBeVisible()
  await page.getByRole('button', { name: 'Pausa', exact: true }).click()
  await page.getByRole('button', { name: 'Torna al villaggio' }).click()
  const offlinePage = await page.goto(`${baseURL}/?gioco=save-christmas`)
  expect(offlinePage?.fromServiceWorker()).toBe(true)
  await page.getByRole('button', { name: 'Gioca', exact: true }).click()
  await expect(page.getByTestId('phaser-stage').locator('canvas')).toBeVisible()
})

test('un asset di gioco mancante genera un messaggio esplicito', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  const page = await context.newPage()
  await page.route('**/ema/pose/corsa-2.png', route => route.fulfill({ status: 404, body: 'Asset non disponibile' }))
  await start(page, 'christmas-run')
  await expect(page.getByRole('alert')).toContainText('illustrazioni non sono disponibili')
  await context.close()
})
