package com.proxy.desktop.vpn

/** 对齐 Desktop/src/main/utils/config-patch.ts */
object ConfigPatcher {
    private const val RUNTIME_HEADER = """geodata-mode: true
geodata-loader: standard

"""

    fun patchRuntimeConfig(yaml: String, campusHosts: List<String> = emptyList()): String {
        var out = yaml.replace("\r\n", "\n")
        out = out.replace(Regex("""asn: ""(?=[^\s\n"])"""), "asn: \"\"\n")
        out = out.replace(Regex("""^geodata-mode:[^\n]*\n""", RegexOption.MULTILINE), "")
        out = out.replace(Regex("""^geodata-loader:[^\n]*\n""", RegexOption.MULTILINE), "")
        out = out.replace(Regex("""^geox-url:\n(?:  [^\n]+\n)*""", RegexOption.MULTILINE), "")

        out = RUNTIME_HEADER + out.trimStart('\n')

        val hosts = campusHosts.map { it.trim() }.filter { it.isNotEmpty() }
        if (hosts.isEmpty()) return out

        val rules = hosts.joinToString("\n") { "  - DOMAIN-SUFFIX,$it,DIRECT" }
        return if (Regex("""^rules:\s*\n""", RegexOption.MULTILINE).containsMatchIn(out)) {
            out.replace(Regex("""^rules:\s*\n""", RegexOption.MULTILINE), "rules:\n$rules\n")
        } else {
            "${out.trimEnd()}\nrules:\n$rules\n"
        }
    }

    fun readMixedPort(yaml: String, default: Int = 7890): Int {
        val match = Regex("""^mixed-port:\s*(\d+)\s*$""", RegexOption.MULTILINE).find(yaml)
        return match?.groupValues?.get(1)?.toIntOrNull()?.takeIf { it > 0 } ?: default
    }
}
