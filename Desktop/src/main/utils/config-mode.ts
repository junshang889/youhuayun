import fs from 'node:fs'
import { getConfigFilePath } from './paths'

export async function patchConfigMode(mode: 'rule' | 'global'): Promise<void> {
  const configPath = getConfigFilePath()
  if (!fs.existsSync(configPath)) return
  const raw = await fs.promises.readFile(configPath, 'utf8')
  const patched = raw.match(/^mode:\s/m)
    ? raw.replace(/^mode:\s*\S+/m, `mode: ${mode}`)
    : `mode: ${mode}\n${raw}`
  if (patched !== raw) {
    await fs.promises.writeFile(configPath, patched, 'utf8')
  }
}
