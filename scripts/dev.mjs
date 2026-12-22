import { context } from 'esbuild'
import { settings } from './build.mjs'

const dev = await context({ ...settings, minify: false, sourcemap: 'inline' })
await dev.watch()
const { port } = await dev.serve({ servedir: '.', host: '127.0.0.1', port: 5173 })
console.log('Local preview at http://127.0.0.1:' + port)
