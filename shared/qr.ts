/** A small QR code maker (text up to about 400 characters), so payment codes need no outside service. */

const EC_LENGTH = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24]
const EC_BLOCKS = [0, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10]
const MAX_VERSION = 15

function rawModules(version: number): number {
  let result = (16 * version + 128) * version + 64
  if (version >= 2) {
    const align = Math.floor(version / 7) + 2
    result -= (25 * align - 10) * align - 55
    if (version >= 7) result -= 36
  }
  return result
}

const dataLength = (version: number) => Math.floor(rawModules(version) / 8) - EC_LENGTH[version]! * EC_BLOCKS[version]!

function multiply(x: number, y: number): number {
  let z = 0
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d)
    z ^= ((y >>> i) & 1) * x
  }
  return z
}

function divisor(degree: number): number[] {
  const result = [...Array<number>(degree - 1).fill(0), 1]
  let root = 1
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      result[j] = multiply(result[j]!, root)
      if (j + 1 < degree) result[j]! ^= result[j + 1]!
    }
    root = multiply(root, 2)
  }
  return result
}

function remainder(data: number[], by: number[]): number[] {
  const result = by.map(() => 0)
  for (const byte of data) {
    const factor = byte ^ result.shift()!
    result.push(0)
    by.forEach((value, i) => (result[i]! ^= multiply(value, factor)))
  }
  return result
}

function codewords(bytes: Uint8Array, version: number): number[] {
  const bits: number[] = []
  const push = (value: number, length: number) => {
    for (let i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1)
  }
  push(4, 4)
  push(bytes.length, version < 10 ? 8 : 16)
  bytes.forEach((byte) => push(byte, 8))
  const capacity = dataLength(version) * 8
  push(0, Math.min(4, capacity - bits.length))
  push(0, (8 - (bits.length % 8)) % 8)
  for (let pad = 0xec; bits.length < capacity; pad ^= 0xec ^ 0x11) push(pad, 8)
  const data: number[] = []
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((sum, bit) => (sum << 1) | bit, 0))

  const blocks = EC_BLOCKS[version]!
  const ecLength = EC_LENGTH[version]!
  const total = Math.floor(rawModules(version) / 8)
  const shortBlocks = blocks - (total % blocks)
  const shortLength = Math.floor(total / blocks)
  const by = divisor(ecLength)
  const parts: number[][] = []
  for (let i = 0, at = 0; i < blocks; i++) {
    const part = data.slice(at, at + shortLength - ecLength + (i < shortBlocks ? 0 : 1))
    at += part.length
    const ec = remainder(part, by)
    if (i < shortBlocks) part.push(-1)
    parts.push([...part, ...ec])
  }
  const result: number[] = []
  for (let i = 0; i < parts[0]!.length; i++) for (const part of parts) if (part[i] !== -1) result.push(part[i]!)
  return result
}

/** Rows of dark (true) and light modules. */
export function qrMatrix(text: string): boolean[][] | null {
  const bytes = new TextEncoder().encode(text)
  let version = 1
  while (version <= MAX_VERSION && bytes.length * 8 + 4 + (version < 10 ? 8 : 16) > dataLength(version) * 8) version++
  if (version > MAX_VERSION) return null

  const size = version * 4 + 17
  const grid = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const fixed = Array.from({ length: size }, () => Array<boolean>(size).fill(false))
  const set = (x: number, y: number, dark: boolean) => {
    grid[y]![x] = dark
    fixed[y]![x] = true
  }

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0)
    set(i, 6, i % 2 === 0)
  }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]] as const) {
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        const far = Math.max(Math.abs(dx), Math.abs(dy))
        const [x, y] = [cx + dx, cy + dy]
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, far !== 2 && far !== 4)
      }
    }
  }
  const align: number[] = []
  if (version > 1) {
    const count = Math.floor(version / 7) + 2
    const step = Math.floor((version * 8 + count * 3 + 5) / (count * 4 - 4)) * 2
    for (let i = 0, at = size - 7; i < count - 1; i++, at -= step) align.unshift(at)
    align.unshift(6)
  }
  align.forEach((cx, i) =>
    align.forEach((cy, j) => {
      const last = align.length - 1
      if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1)
    }),
  )
  if (version >= 7) {
    let rem = version
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25)
    const bits = (version << 12) | rem
    for (let i = 0; i < 18; i++) {
      const dark = ((bits >>> i) & 1) === 1
      const a = size - 11 + (i % 3)
      const b = Math.floor(i / 3)
      set(a, b, dark)
      set(b, a, dark)
    }
  }
  function format(mask: number) {
    // Level M is 0, so only the mask is in the data bits.
    let rem = mask
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537)
    const bits = ((mask << 10) | rem) ^ 0x5412
    const bit = (i: number) => ((bits >>> i) & 1) === 1
    for (let i = 0; i <= 5; i++) set(8, i, bit(i))
    set(8, 7, bit(6))
    set(8, 8, bit(7))
    set(7, 8, bit(8))
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i))
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i))
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i))
    set(8, size - 8, true)
  }
  format(0)

  const data = codewords(bytes, version)
  let at = 0
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5
    for (let vertical = 0; vertical < size; vertical++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j
        const y = ((right + 1) & 2) === 0 ? size - 1 - vertical : vertical
        if (fixed[y]![x] || at >= data.length * 8) continue
        grid[y]![x] = ((data[at >>> 3]! >>> (7 - (at & 7))) & 1) === 1
        at++
      }
    }
  }

  const masks: ((x: number, y: number) => boolean)[] = [
    (x, y) => (x + y) % 2 === 0,
    (_, y) => y % 2 === 0,
    (x) => x % 3 === 0,
    (x, y) => (x + y) % 3 === 0,
    (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
    (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
    (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
    (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
  ]
  const flip = (mask: number) => {
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (!fixed[y]![x] && masks[mask]!(x, y)) grid[y]![x] = !grid[y]![x]
  }
  let best = 0
  let lowest = Infinity
  for (let mask = 0; mask < 8; mask++) {
    flip(mask)
    format(mask)
    const score = roughness(grid)
    if (score < lowest) [best, lowest] = [mask, score]
    flip(mask)
  }
  flip(best)
  format(best)
  return grid
}

/** Long runs and solid blocks are harder to scan. */
function roughness(grid: boolean[][]): number {
  const size = grid.length
  let score = 0
  let dark = 0
  for (let a = 0; a < size; a++) {
    for (const read of [(b: number) => grid[a]![b]!, (b: number) => grid[b]![a]!]) {
      let run = 1
      for (let b = 1; b <= size; b++) {
        if (b < size && read(b) === read(b - 1)) run++
        else {
          if (run >= 5) score += run - 2
          run = 1
        }
      }
    }
    for (let b = 0; b < size; b++) {
      if (grid[a]![b]) dark++
      if (a > 0 && b > 0 && grid[a]![b] === grid[a - 1]![b] && grid[a]![b] === grid[a]![b - 1] && grid[a]![b] === grid[a - 1]![b - 1]) score += 3
    }
  }
  return score + Math.floor(Math.abs((dark / (size * size)) * 20 - 10)) * 10
}

export function qrSvg(text: string, label: string): string {
  const grid = qrMatrix(text)
  if (!grid) return ''
  const size = grid.length + 8
  const path = grid.flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x + 4} ${y + 4}h1v1h-1z` : []))).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label.replaceAll('"', '')}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
}
