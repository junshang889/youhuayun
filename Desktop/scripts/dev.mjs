#!/usr/bin/env node
/**
 * 启动开发服务器。Cursor/部分 CI 环境会设置 ELECTRON_RUN_AS_NODE=1，
 * 导致 require('electron') 返回路径字符串而非 API，主进程崩溃。
 */
import { spawn } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.dirname(fileURLToPath(import.meta.url))
const bin = path.join(root, '..', 'node_modules', 'electron-vite', 'bin', 'electron-vite.js')

const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE

const child = spawn(process.execPath, [bin, 'dev'], {
  cwd: path.join(root, '..'),
  env,
  stdio: 'inherit'
})

child.on('close', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  process.exit(code ?? 0)
})
