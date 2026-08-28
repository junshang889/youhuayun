export function formatCentsDisplay(cents: number | undefined, symbol = '¥'): string {
  if (cents == null) return `${symbol}0.00`
  return `${symbol}${(cents / 100).toFixed(2)}`
}
