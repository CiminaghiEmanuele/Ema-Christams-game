import { expect, test } from '@playwright/test'

test('se l’API non è raggiungibile, la classifica avvisa e il gioco continua offline', async ({ page }) => {
  const posted: string[] = []
  await page.route('**/api/arcade/**', async route => {
    if (route.request().method() === 'POST') posted.push(new URL(route.request().url()).pathname)
    await route.fulfill({ status: 503, json: { code: 'store_unavailable', message: 'Archivio non disponibile.' } })
  })
  await page.goto('/?gioco=christmas-memory')
  await page.getByRole('button', { name: 'Classifica', exact: true }).click()
  await expect(page.getByText('Classifica non raggiungibile. I record locali restano disponibili.')).toBeVisible()
  await page.getByRole('button', { name: 'Chiudi', exact: true }).click()
  await page.getByRole('button', { name: 'Gioca', exact: true }).click()
  await page.getByRole('textbox', { name: 'Il tuo nickname' }).fill('FollettoRosa')
  await page.getByRole('button', { name: 'Inizia la partita' }).click()
  await expect(page.getByTestId('memory-stage')).toBeVisible()
  await expect(page.getByText('Rete non disponibile:', { exact: false })).toBeVisible()
  expect(posted).toEqual(['/api/arcade/players'])
})

test('giocare in locale e consultare la classifica non trasmette il nickname', async ({ page }) => {
  const requests: string[] = []
  await page.route('**/api/arcade/**', async route => {
    requests.push(`${route.request().method()} ${new URL(route.request().url()).pathname}`)
    await route.fulfill({ status: 200, json: { rows: [] } })
  })
  await page.goto('/?gioco=christmas-memory')
  await page.getByRole('button', { name: 'Gioca', exact: true }).click()
  await page.getByRole('textbox', { name: 'Il tuo nickname' }).fill('FollettoNeve')
  await page.getByRole('checkbox', { name: 'Partecipa alla classifica pubblica' }).uncheck()
  await page.getByRole('button', { name: 'Inizia la partita' }).click()
  await expect(page.getByTestId('memory-stage')).toBeVisible()
  await page.getByRole('button', { name: 'Pausa', exact: true }).click()
  await page.getByRole('button', { name: 'Torna al villaggio' }).click()
  await page.getByRole('button', { name: 'Classifica', exact: true }).click()
  await expect.poll(() => requests).toEqual(['GET /api/arcade/leaderboard'])
})

test('il podio mostra solo i primi tre record e conserva la posizione fuori dal podio', async ({ page }) => {
  const rows = ['Aurora', 'Campanella', 'Fiocco', 'Cometa'].map((nickname, i) => ({
    id: `player-${i}`, nickname, rank: i + 1, score: 8400 - i * 100, date: '2026-12-20',
  }))
  await page.route(url => url.pathname === '/api/arcade/leaderboard', async route => {
    const total = new URL(route.request().url()).searchParams.get('game') === 'total'
    await route.fulfill({ json: total ? { rows, mine: rows[3] } : { rows: rows.slice(0, 1) } })
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Classifica', exact: true }).click()
  const podium = page.getByRole('list', { name: 'Primi classificati' }).getByRole('listitem')
  await expect(podium).toHaveCount(3)
  await expect(podium).toContainText(['Aurora', 'Campanella', 'Fiocco'])
  await expect(page.getByText('La tua posizione: 4')).toBeVisible()
  await expect(page.locator('.board-list')).toContainText('Cometa')
  await page.getByLabel('Gioco').selectOption('christmas-memory')
  await expect(podium).toHaveCount(1)
  await expect(podium).toContainText(['Aurora'])
})
