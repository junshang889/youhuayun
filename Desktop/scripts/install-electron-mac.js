#!/usr/bin/env node
/**
 * 强制下载完整 macOS Electron 二进制（解决 npm postinstall 未执行 / extract-zip 解压不完整）
 */
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const { downloadArtifact } = require('@electron/get')

const root = path.join(__dirname, '..')
const electronDir = path.join(root, 'node_modules', 'electron')
const pkg = require(path.join(electronDir, 'package.json'))
const version = pkg.version.replace(/^v/, '')

const platformPath = 'Electron.app/Contents/MacOS/Electron'
const distPath = path.join(electronDir, 'dist')
const pathFile = path.join(electronDir, 'path.txt')

function extractZip(zipPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true })
  execFileSync('unzip', ['-oq', zipPath, '-d', destDir], { stdio: 'inherit' })
}

async function main() {
  const platform = process.platform === 'darwin' ? 'darwin' : process.platform
  const mirror =
    process.env.ELECTRON_MIRROR ||
    process.env.npm_config_electron_mirror ||
    'https://npmmirror.com/mirrors/electron/'
  console.log(`[install-electron] 下载 Electron ${version} (${platform}/${process.arch})...`)
  console.log('[install-electron] 镜像:', mirror)

  if (fs.existsSync(distPath)) fs.rmSync(distPath, { recursive: true, force: true })
  if (fs.existsSync(pathFile)) fs.rmSync(pathFile, { force: true })

  const zipPath = await downloadArtifact({
    version,
    artifactName: 'electron',
    platform,
    arch: process.arch,
    force: true,
    mirrorOptions: mirror ? { mirror } : undefined
  })

  const zipStat = fs.statSync(zipPath)
  console.log(`[install-electron] 已下载 ${(zipStat.size / 1024 / 1024).toFixed(1)} MB`)

  console.log('[install-electron] 解压中 (unzip)...')
  extractZip(zipPath, distPath)

  const typeDefSrc = path.join(distPath, 'electron.d.ts')
  const typeDefDst = path.join(electronDir, 'electron.d.ts')
  if (fs.existsSync(typeDefSrc)) fs.renameSync(typeDefSrc, typeDefDst)

  fs.writeFileSync(pathFile, platformPath, 'utf8')
  fs.writeFileSync(path.join(distPath, 'version'), version, 'utf8')

  const execPath = path.join(distPath, platformPath)
  const framework = path.join(
    distPath,
    'Electron.app/Contents/Frameworks/Electron Framework.framework/Electron Framework'
  )

  if (!fs.existsSync(execPath)) {
    throw new Error(`Electron 可执行文件不存在: ${execPath}`)
  }
  if (!fs.existsSync(framework)) {
    throw new Error(`Electron Framework 不完整: ${framework}`)
  }

  const appSize = execFileSync('du', ['-sh', path.join(distPath, 'Electron.app')], {
    encoding: 'utf8'
  }).trim()
  console.log(`[install-electron] 完成 (${appSize}): ${execPath}`)
}

main().catch((err) => {
  console.error('[install-electron] 失败:', err instanceof Error ? err.message : err)
  process.exit(1)
})
