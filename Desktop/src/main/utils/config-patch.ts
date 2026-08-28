/**
 * 写入 Core 前修补订阅 YAML
 * geodata-mode: true + geodata-loader: standard → 使用本地 GEOIP.dat / GEOSITE.dat
 * 勿设置空 geox-url，否则会触发 Get "" 下载失败
 */
const RUNTIME_HEADER = `geodata-mode: true
geodata-loader: standard

`

function injectCampusRules(yaml: string, campusHosts: string[]): string {
  const hosts = campusHosts.map((h) => h.trim()).filter(Boolean)
  if (hosts.length === 0) return yaml

  const rules = hosts.map((h) => `  - DOMAIN-SUFFIX,${h},DIRECT`).join('\n')
  if (/^rules:\s*\n/m.test(yaml)) {
    return yaml.replace(/^rules:\s*\n/m, `rules:\n${rules}\n`)
  }
  return `${yaml.trimEnd()}\nrules:\n${rules}\n`
}

export function patchRuntimeConfigYaml(yaml: string, campusHosts: string[] = []): string {
  let out = yaml.replace(/\r\n/g, '\n')

  out = out.replace(/asn: ""(?=[^\s\n"])/g, 'asn: ""\n')
  out = out.replace(/^geodata-mode:[^\n]*\n?/m, '')
  out = out.replace(/^geodata-loader:[^\n]*\n?/m, '')
  out = out.replace(/^geox-url:\n(?:  [^\n]+\n)*/m, '')

  out = RUNTIME_HEADER + out.replace(/^\n+/, '')
  return injectCampusRules(out, campusHosts)
}
