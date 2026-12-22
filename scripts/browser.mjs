import { chromium } from 'playwright-core'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdir } from 'node:fs/promises'

export const local = file => pathToFileURL(resolve(file)).href

export async function browser() {
  await mkdir('tmp', { recursive: true })
  return chromium.launch({
    channel: process.env.CHROME_CHANNEL || 'chrome',
    headless: true
  })
}
