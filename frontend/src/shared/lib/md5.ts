/** MD5 en hexadecimal. El CMS exige el hash MD5 de la contraseña (`encryptPwd`); no es una medida de seguridad propia. */
export function md5(input: string): string {
  const bytes = new TextEncoder().encode(input)
  const n = bytes.length
  const total = (((n + 8) >>> 6) + 1) << 4
  const words = new Int32Array(total)
  for (let i = 0; i < n; i++) words[i >> 2] = (words[i >> 2] ?? 0) | ((bytes[i] ?? 0) << ((i % 4) * 8))
  words[n >> 2] = (words[n >> 2] ?? 0) | (0x80 << ((n % 4) * 8))
  words[total - 2] = (n * 8) | 0
  words[total - 1] = Math.floor((n * 8) / 4294967296)

  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0)
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21]
  let a0 = 0x67452301
  let b0 = 0xefcdab89 | 0
  let c0 = 0x98badcfe | 0
  let d0 = 0x10325476
  const rol = (x: number, c: number) => (x << c) | (x >>> (32 - c))

  for (let off = 0; off < total; off += 16) {
    let a = a0
    let b = b0
    let c = c0
    let d = d0
    for (let i = 0; i < 64; i++) {
      let f: number
      let g: number
      if (i < 16) {
        f = (b & c) | (~b & d)
        g = i
      } else if (i < 32) {
        f = (d & b) | (~d & c)
        g = (5 * i + 1) % 16
      } else if (i < 48) {
        f = b ^ c ^ d
        g = (3 * i + 5) % 16
      } else {
        f = c ^ (b | ~d)
        g = (7 * i) % 16
      }
      const tmp = d
      d = c
      c = b
      b = (b + rol((a + f + (K[i] ?? 0) + (words[off + g] ?? 0)) | 0, S[(i >> 4) * 4 + (i % 4)] ?? 0)) | 0
      a = tmp
    }
    a0 = (a0 + a) | 0
    b0 = (b0 + b) | 0
    c0 = (c0 + c) | 0
    d0 = (d0 + d) | 0
  }
  const hex = (x: number) =>
    [0, 8, 16, 24].map((s) => ((x >>> s) & 0xff).toString(16).padStart(2, '0')).join('')
  return hex(a0) + hex(b0) + hex(c0) + hex(d0)
}
