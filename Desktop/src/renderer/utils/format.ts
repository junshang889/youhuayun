export function formatSpeedCompact(bytes: number): string {
  if (bytes < 1024) return `${bytes.toFixed(2)}B`
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(2)}K`
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(2)}M`
  return `${(bytes / 1024 ** 3).toFixed(2)}G`
}
