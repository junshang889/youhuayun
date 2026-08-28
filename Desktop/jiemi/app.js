/**
 * 远程配置管理 + AES-256-GCM 加解密
 * 与 Desktop/scripts/encrypt-config.mjs、Clients App 算法一致
 */
(function () {
  'use strict'

  const NONCE_LEN = 16
  const TAG_LEN = 16
  const KEY_BYTES = 32
  const STORAGE_KEY = 'proxy_config_workbench_v1'

  const DEFAULT_MAIN_CONFIG = {
    Authentication: '',
    logo: '',
    description: '',
    host_source: '',
    Customer: '',
    chatType: 'none',
    chatLink: '',
    InviteLink: '',
    UpdateUrl: '',
    notice: 0,
    exchange: 0,
    panel_type: 'v2board',
    api_prefix: '/api/v1',
    TrafficDetails: 0,
    OnlineTicket: 0,
    dns_txt_domains: [],
    fallback_proxies: [],
    hosts: [],
    Carousel: [{ Carouselimages: '' }],
    campusHosts: [],
    prefer_encrypt: false
  }

  const DEFAULT_UPDATE_CONFIG = {
    version: '1.0.0',
    body: '修复已知问题，优化体验',
    download_url: '',
    force_update: false
  }

  let state = loadState()
  let editingId = null

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (raw) return JSON.parse(raw)
    } catch (_) { /* ignore */ }
    return {
      encryptionKey: '',
      configs: []
    }
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }

  function uid() {
    return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
  }

  function b64ToBytes(b64) {
    const bin = atob(b64.replace(/\s/g, ''))
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
  }

  function bytesToB64(bytes) {
    let s = ''
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
    return btoa(s)
  }

  function validateKeyB64(keyB64) {
    if (!keyB64?.trim()) return { ok: false, msg: '未输入密钥' }
    try {
      const bytes = b64ToBytes(keyB64.trim())
      if (bytes.length !== KEY_BYTES) {
        return { ok: false, msg: `密钥长度 ${bytes.length} 字节，需要 ${KEY_BYTES} 字节` }
      }
      return { ok: true, bytes }
    } catch {
      return { ok: false, msg: '密钥不是有效的 Base64' }
    }
  }

  async function importAesKey(keyBytes) {
    return crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt'])
  }

  function normalizeJsonText(raw) {
    const text = String(raw || '').trim()
    if (!text) throw new Error('JSON 内容为空')
    return JSON.stringify(JSON.parse(text))
  }

  async function encryptPlaintext(normalizedJson, keyBytes) {
    const iv = crypto.getRandomValues(new Uint8Array(NONCE_LEN))
    const key = await importAesKey(keyBytes)
    const encoded = new TextEncoder().encode(normalizedJson)
    const cipherWithTag = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv, tagLength: TAG_LEN * 8 }, key, encoded)
    )
    const wire = new Uint8Array(NONCE_LEN + cipherWithTag.length)
    wire.set(iv, 0)
    wire.set(cipherWithTag, NONCE_LEN)
    return bytesToB64(wire)
  }

  async function decryptCiphertext(cipherB64, keyBytes) {
    const wire = b64ToBytes(cipherB64)
    if (wire.length < NONCE_LEN + TAG_LEN) throw new Error(`密文过短（${wire.length} 字节）`)
    const iv = wire.slice(0, NONCE_LEN)
    const cipherWithTag = wire.slice(NONCE_LEN)
    const key = await importAesKey(keyBytes)
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv, tagLength: TAG_LEN * 8 },
      key,
      cipherWithTag
    )
    const text = new TextDecoder().decode(plainBuf)
    JSON.parse(text)
    return text
  }

  function showStatus(el, type, message) {
    if (!el) return
    el.className = `status show ${type}`
    el.textContent = message
  }

  function hideStatus(el) {
    if (!el) return
    el.className = 'status'
  }

  async function copyText(text) {
    await navigator.clipboard.writeText(text)
  }

  function parseLines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
  }

  function linesToTextarr(arr) {
    return (arr || []).join('\n')
  }

  function formToMainConfig() {
    const get = (id) => document.getElementById(id)?.value?.trim() ?? ''
    const hosts = parseLines(document.getElementById('f_hosts')?.value)
    const dns = parseLines(document.getElementById('f_dns_txt_domains')?.value)
    const fallback = parseLines(document.getElementById('f_fallback_proxies')?.value)
    const campus = parseLines(document.getElementById('f_campusHosts')?.value)
    const carouselRaw = parseLines(document.getElementById('f_carousel')?.value)
    const carousel = carouselRaw.map((url) => ({ Carouselimages: url }))

    return {
      Authentication: get('f_Authentication'),
      logo: get('f_logo'),
      description: get('f_description'),
      host_source: get('f_host_source'),
      Customer: get('f_Customer'),
      chatType: document.getElementById('f_chatType')?.value || 'none',
      chatLink: get('f_chatLink'),
      InviteLink: get('f_InviteLink'),
      UpdateUrl: get('f_UpdateUrl'),
      notice: document.getElementById('f_notice')?.checked ? 1 : 0,
      exchange: document.getElementById('f_exchange')?.checked ? 1 : 0,
      panel_type: document.getElementById('f_panel_type')?.value || 'v2board',
      api_prefix: get('f_api_prefix') || '/api/v1',
      TrafficDetails: document.getElementById('f_TrafficDetails')?.checked ? 1 : 0,
      OnlineTicket: document.getElementById('f_OnlineTicket')?.checked ? 1 : 0,
      dns_txt_domains: dns,
      fallback_proxies: fallback,
      hosts,
      Carousel: carousel.length ? carousel : [{ Carouselimages: '' }],
      campusHosts: campus,
      prefer_encrypt: document.getElementById('f_prefer_encrypt')?.checked === true
    }
  }

  function mainConfigToForm(data) {
    const d = { ...DEFAULT_MAIN_CONFIG, ...data }
    const set = (id, val) => {
      const el = document.getElementById(id)
      if (el) el.value = val ?? ''
    }
    set('f_Authentication', d.Authentication)
    set('f_logo', d.logo)
    set('f_description', d.description)
    set('f_host_source', d.host_source)
    set('f_Customer', d.Customer)
    set('f_chatLink', d.chatLink)
    set('f_InviteLink', d.InviteLink)
    set('f_UpdateUrl', d.UpdateUrl)
    set('f_api_prefix', d.api_prefix || '/api/v1')
    document.getElementById('f_chatType').value = d.chatType || 'none'
    document.getElementById('f_panel_type').value = d.panel_type || 'v2board'
    document.getElementById('f_notice').checked = Number(d.notice) === 1
    document.getElementById('f_exchange').checked = Number(d.exchange) === 1
    document.getElementById('f_TrafficDetails').checked = Number(d.TrafficDetails) === 1
    document.getElementById('f_OnlineTicket').checked = Number(d.OnlineTicket) === 1
    document.getElementById('f_prefer_encrypt').checked = d.prefer_encrypt === true
    document.getElementById('f_hosts').value = linesToTextarr(d.hosts)
    document.getElementById('f_dns_txt_domains').value = linesToTextarr(d.dns_txt_domains)
    document.getElementById('f_fallback_proxies').value = linesToTextarr(d.fallback_proxies)
    document.getElementById('f_campusHosts').value = linesToTextarr(d.campusHosts)
    document.getElementById('f_carousel').value = linesToTextarr(
      (d.Carousel || []).map((c) => c.Carouselimages || c.imageUrl || '').filter(Boolean)
    )
    document.getElementById('jsonPreview').value = JSON.stringify(d, null, 2)
  }

  function renderConfigList() {
    const list = document.getElementById('configList')
    if (!list) return
    if (!state.configs.length) {
      list.innerHTML = '<div class="empty">暂无配置，点击上方「主配置」新建</div>'
      return
    }
    list.innerHTML = state.configs
      .slice()
      .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
      .map((c) => {
        const date = c.updatedAt ? new Date(c.updatedAt).toLocaleString('zh-CN') : '—'
        const typeLabel = { main: '主配置', update: '更新信息', campus: '校园网' }[c.type] || c.type
        return `
          <div class="config-item" data-id="${c.id}">
            <div class="config-item-main">
              <div class="config-item-name">${escapeHtml(c.name)}</div>
              <div class="config-item-meta">${typeLabel} · 更新于 ${date}</div>
            </div>
            <div class="config-item-actions">
              <button type="button" class="btn" data-action="edit" data-id="${c.id}">编辑</button>
              <button type="button" class="btn" data-action="export" data-id="${c.id}">导出</button>
              <button type="button" class="btn" data-action="encrypt" data-id="${c.id}">加密</button>
              <button type="button" class="btn danger" data-action="delete" data-id="${c.id}">删除</button>
            </div>
          </div>`
      })
      .join('')
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
  }

  function switchView(viewId) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'))
    document.querySelectorAll('.nav-item').forEach((n) => n.classList.remove('active'))
    document.getElementById(viewId)?.classList.add('active')
    document.querySelector(`.nav-item[data-view="${viewId}"]`)?.classList.add('active')
    const titles = {
      viewHome: '配置',
      viewEditor: '编辑主配置',
      viewEncrypt: '加密输出',
      viewDecrypt: '解码工具',
      viewBootstrap: 'Bootstrap 配置',
      viewGuide: '使用说明'
    }
    const titleEl = document.getElementById('pageTitle')
    if (titleEl) titleEl.textContent = titles[viewId] || '配置'
  }

  function openEditor(config) {
    editingId = config?.id || null
    document.getElementById('editorTitle').textContent = config?.name
      ? `编辑：${config.name}`
      : '新建主配置'
    mainConfigToForm(config?.data || DEFAULT_MAIN_CONFIG)
    switchView('viewEditor')
  }

  function saveCurrentConfig() {
    const nameInput = document.getElementById('configName')
    const name = nameInput?.value?.trim() || '未命名配置'
    const data = formToMainConfig()
    const now = new Date().toISOString()
    if (editingId) {
      const idx = state.configs.findIndex((c) => c.id === editingId)
      if (idx >= 0) {
        state.configs[idx] = { ...state.configs[idx], name, data, updatedAt: now }
      }
    } else {
      state.configs.push({ id: uid(), name, type: 'main', data, updatedAt: now })
      editingId = state.configs[state.configs.length - 1].id
    }
    saveState()
    renderConfigList()
    document.getElementById('jsonPreview').value = JSON.stringify(data, null, 2)
    showStatus(document.getElementById('editorStatus'), 'ok', '已保存到「我的配置」')
  }

  function getKeyFromUi() {
    return document.getElementById('encryptionKey')?.value?.trim() || state.encryptionKey || ''
  }

  function persistKey() {
    const key = getKeyFromUi()
    state.encryptionKey = key
    saveState()
    updateKeyMeta()
  }

  function updateKeyMeta() {
    const meta = document.getElementById('keyMeta')
    if (!meta) return
    const v = validateKeyB64(getKeyFromUi())
    meta.textContent = v.ok ? '密钥有效（32 字节）' : v.msg
    meta.style.color = v.ok ? 'var(--ok)' : 'var(--err)'
  }

  async function doEncryptFromJson(jsonText, outputEl, statusEl) {
    hideStatus(statusEl)
    const keyCheck = validateKeyB64(getKeyFromUi())
    if (!keyCheck.ok) {
      showStatus(statusEl, 'err', keyCheck.msg)
      return null
    }
    try {
      const normalized = normalizeJsonText(jsonText)
      const cipher = await encryptPlaintext(normalized, keyCheck.bytes)
      if (outputEl) outputEl.value = cipher
      showStatus(statusEl, 'ok', `加密成功，密文 ${cipher.length} 字符。整行上传到 OSS，勿换行。`)
      return cipher
    } catch (e) {
      showStatus(statusEl, 'err', e.message || String(e))
      return null
    }
  }

  function buildBootstrapJson() {
    const sources = []
    const url1 = document.getElementById('bs_url1')?.value?.trim()
    const url2 = document.getElementById('bs_url2')?.value?.trim()
    const key = getKeyFromUi()
    if (url1) sources.push({ url: url1, encryption_key: key || undefined })
    if (url2) sources.push({ url: url2, encryption_key: key || undefined })
    const fb = parseLines(document.getElementById('bs_fallback')?.value)
    const out = { sources }
    if (fb.length) out.fallback_proxies = fb
    return JSON.stringify(out, null, 2)
  }

  function bindEvents() {
    document.querySelectorAll('.nav-item[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view))
    })

    document.getElementById('tileMain')?.addEventListener('click', () => {
      document.getElementById('configName').value = ''
      openEditor(null)
    })

    document.getElementById('btnSaveConfig')?.addEventListener('click', saveCurrentConfig)

    document.getElementById('btnPreviewJson')?.addEventListener('click', () => {
      const data = formToMainConfig()
      document.getElementById('jsonPreview').value = JSON.stringify(data, null, 2)
    })

    document.getElementById('btnLoadExample')?.addEventListener('click', () => {
      fetch('../Clients/config/remote_app_config.json.example')
        .then((r) => r.text())
        .then((t) => mainConfigToForm(JSON.parse(t)))
        .catch(() => mainConfigToForm({
          ...DEFAULT_MAIN_CONFIG,
          Authentication: '你的品牌名',
          description: '应用描述文案',
          hosts: ['https://api.example.com/api/v1'],
          api_prefix: '/api/v1'
        }))
    })

    document.getElementById('encryptionKey')?.addEventListener('input', () => {
      persistKey()
    })

    document.getElementById('btnGenKey')?.addEventListener('click', () => {
      const bytes = crypto.getRandomValues(new Uint8Array(KEY_BYTES))
      const key = bytesToB64(bytes)
      document.getElementById('encryptionKey').value = key
      document.getElementById('encryptionKey').type = 'text'
      persistKey()
      showStatus(document.getElementById('keyStatus'), 'ok', '已生成新密钥，请写入 bootstrap.json 的 encryption_key')
    })

    document.getElementById('btnCopyKey')?.addEventListener('click', async () => {
      const key = getKeyFromUi()
      if (!key) return
      await copyText(key)
      showStatus(document.getElementById('keyStatus'), 'info', '密钥已复制')
    })

    document.getElementById('btnEncryptEditor')?.addEventListener('click', async () => {
      persistKey()
      const json = document.getElementById('jsonPreview').value || JSON.stringify(formToMainConfig(), null, 2)
      const cipher = await doEncryptFromJson(
        json,
        document.getElementById('encryptOutput'),
        document.getElementById('encryptStatus')
      )
      if (cipher) switchView('viewEncrypt')
    })

    document.getElementById('btnEncryptQuick')?.addEventListener('click', async () => {
      persistKey()
      const json = document.getElementById('encryptInputJson')?.value
      await doEncryptFromJson(json, document.getElementById('encryptOutput'), document.getElementById('encryptStatus'))
    })

    document.getElementById('btnCopyCipher')?.addEventListener('click', async () => {
      const t = document.getElementById('encryptOutput')?.value?.trim()
      if (!t) return
      await copyText(t)
      showStatus(document.getElementById('encryptStatus'), 'info', '密文已复制，可粘贴到 OSS')
    })

    document.getElementById('btnDecrypt')?.addEventListener('click', async () => {
      hideStatus(document.getElementById('decryptStatus'))
      const keyCheck = validateKeyB64(getKeyFromUi())
      if (!keyCheck.ok) {
        showStatus(document.getElementById('decryptStatus'), 'err', keyCheck.msg)
        return
      }
      try {
        const plain = await decryptCiphertext(document.getElementById('decryptInput').value, keyCheck.bytes)
        document.getElementById('decryptOutput').value = JSON.stringify(JSON.parse(plain), null, 2)
        showStatus(document.getElementById('decryptStatus'), 'ok', '解密成功，可导入到编辑器')
      } catch (e) {
        showStatus(document.getElementById('decryptStatus'), 'err', '解密失败：' + (e.message || String(e)))
      }
    })

    document.getElementById('btnImportDecrypt')?.addEventListener('click', () => {
      try {
        const data = JSON.parse(document.getElementById('decryptOutput').value)
        document.getElementById('configName').value = '导入配置'
        openEditor({ data })
        showStatus(document.getElementById('decryptStatus'), 'ok', '已载入编辑器')
      } catch (e) {
        showStatus(document.getElementById('decryptStatus'), 'err', 'JSON 无效')
      }
    })

    document.getElementById('btnVerify')?.addEventListener('click', async () => {
      hideStatus(document.getElementById('decryptStatus'))
      const keyCheck = validateKeyB64(getKeyFromUi())
      if (!keyCheck.ok) {
        showStatus(document.getElementById('decryptStatus'), 'err', keyCheck.msg)
        return
      }
      try {
        const expected = normalizeJsonText(document.getElementById('verifyJson').value)
        const decrypted = normalizeJsonText(
          await decryptCiphertext(document.getElementById('verifyCipher').value, keyCheck.bytes)
        )
        if (expected === decrypted) {
          showStatus(document.getElementById('decryptStatus'), 'ok', 'Verify OK：密文与 JSON 一致')
        } else {
          showStatus(document.getElementById('decryptStatus'), 'err', '校验失败：解密结果与 JSON 不一致')
        }
      } catch (e) {
        showStatus(document.getElementById('decryptStatus'), 'err', e.message || String(e))
      }
    })

    document.getElementById('btnBuildBootstrap')?.addEventListener('click', () => {
      document.getElementById('bootstrapOutput').value = buildBootstrapJson()
      showStatus(document.getElementById('bootstrapStatus'), 'ok', '已生成 bootstrap.json，复制到 Desktop/resources/config/')
    })

    document.getElementById('btnCopyBootstrap')?.addEventListener('click', async () => {
      const t = document.getElementById('bootstrapOutput')?.value
      if (!t) return
      await copyText(t)
      showStatus(document.getElementById('bootstrapStatus'), 'info', '已复制')
    })

    document.getElementById('btnImportFile')?.addEventListener('click', () => {
      document.getElementById('importFile')?.click()
    })

    document.getElementById('importFile')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0]
      if (!file) return
      try {
        const text = await file.text()
        const data = JSON.parse(text)
        document.getElementById('configName').value = file.name.replace(/\.json$/i, '')
        openEditor({ data })
      } catch {
        alert('无法解析 JSON 文件')
      }
      e.target.value = ''
    })

    document.getElementById('configList')?.addEventListener('click', async (e) => {
      const btn = e.target.closest('button[data-action]')
      if (!btn) return
      const id = btn.dataset.id
      const cfg = state.configs.find((c) => c.id === id)
      if (!cfg) return
      if (btn.dataset.action === 'edit') {
        document.getElementById('configName').value = cfg.name
        openEditor(cfg)
      } else if (btn.dataset.action === 'delete') {
        if (!confirm(`删除配置「${cfg.name}」？`)) return
        state.configs = state.configs.filter((c) => c.id !== id)
        saveState()
        renderConfigList()
      } else if (btn.dataset.action === 'export') {
        const blob = new Blob([JSON.stringify(cfg.data, null, 2)], { type: 'application/json' })
        const a = document.createElement('a')
        a.href = URL.createObjectURL(blob)
        a.download = `${cfg.name}.json`
        a.click()
        URL.revokeObjectURL(a.href)
      } else if (btn.dataset.action === 'encrypt') {
        persistKey()
        document.getElementById('encryptInputJson').value = JSON.stringify(cfg.data, null, 2)
        switchView('viewEncrypt')
        await doEncryptFromJson(
          JSON.stringify(cfg.data),
          document.getElementById('encryptOutput'),
          document.getElementById('encryptStatus')
        )
      }
    })

    document.getElementById('modalRename')?.addEventListener('click', () => {
      document.getElementById('renameModal')?.classList.add('open')
    })
  }

  function init() {
    if (state.encryptionKey) {
      document.getElementById('encryptionKey').value = state.encryptionKey
    } else {
      document.getElementById('encryptionKey').value = 'poo7QKxG6DRrlRZeG+Qq/VPA2Qn4y5ZgKNYYrfKIGgE='
    }
    document.getElementById('bs_url1').value = 'http://8.210.55.200:52099/config.yaml'
    document.getElementById('bs_url2').value = 'https://kk-kaixin520.oss-cn-beijing.aliyuncs.com/config.yaml'
    updateKeyMeta()
    renderConfigList()
    bindEvents()
    switchView('viewHome')
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})()
