import net from 'node:net'

/**
 * Address ranges the server must never connect to on a user's behalf:
 * loopback, private networks, link-local (including cloud metadata at 169.254.169.254),
 * carrier-grade NAT, multicast, documentation and other reserved ranges.
 */
const blocked = new net.BlockList()
for (const [addr, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) blocked.addSubnet(addr, prefix, 'ipv4')
for (const [addr, prefix] of [
  ['::', 96], // includes ::1, :: and deprecated IPv4-compatible ::a.b.c.d
  ['::ffff:0:0:0', 96], // IPv4-translated
  ['64:ff9b:1::', 48], // local-use NAT64
  ['100::', 64], ['2001::', 32], ['2001:db8::', 32], ['2002::', 16],
  ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8],
]) blocked.addSubnet(addr, prefix, 'ipv6')

/** NAT64 (64:ff9b::a.b.c.d) embeds an IPv4 address that must be checked too. */
function embeddedIPv4(address) {
  const m = address.toLowerCase().match(/^64:ff9b::(?:ffff:)?([0-9a-f]{1,4}):([0-9a-f]{1,4})$/)
  if (m) {
    const hi = parseInt(m[1], 16)
    const lo = parseInt(m[2], 16)
    return `${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`
  }
  const dotted = address.match(/^64:ff9b::(\d+\.\d+\.\d+\.\d+)$/i)
  return dotted?.[1] ?? null
}

export function isPublicAddress(address) {
  const family = net.isIP(address)
  if (!family) return false
  if (blocked.check(address, family === 4 ? 'ipv4' : 'ipv6')) return false
  const v4 = family === 6 && embeddedIPv4(address)
  if (v4 && blocked.check(v4, 'ipv4')) return false
  return true
}

const BLOCKED_HOST_SUFFIXES = ['.localhost', '.local', '.internal', '.localdomain', '.home.arpa']
const ALLOWED_PORTS = new Set(['', '80', '443'])

/**
 * Check a URL before any network activity. Returns an error message or null.
 * DNS answers are checked separately at connect time (see guardedLookup).
 */
export function checkUrl(url, { allowedPorts = ALLOWED_PORTS } = {}) {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'Only http and https addresses can be fetched'
  if (url.username || url.password) return 'Addresses with a username or password are not allowed'
  if (!allowedPorts.has(url.port)) return 'Only standard web ports (80 and 443) are allowed'
  const host = url.hostname.replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '')
  if (!host) return 'The address has no host'
  if (host === 'localhost' || BLOCKED_HOST_SUFFIXES.some((s) => host.endsWith(s))) return 'That address is not allowed'
  if (net.isIP(host) && !isPublicAddress(host)) return 'That address is not allowed'
  if (!net.isIP(host) && !host.includes('.')) return 'That address is not allowed'
  return null
}

/**
 * A dns.lookup replacement for http.request that refuses to connect to non-public
 * addresses. Because the check runs on the exact addresses the socket will use,
 * a hostname cannot pass validation and then resolve somewhere private (DNS rebinding).
 */
export function guardedLookup(resolve, isAllowed = isPublicAddress) {
  return (hostname, options, callback) => {
    resolve(hostname, { ...options, all: true }, (err, addresses) => {
      if (err) return callback(err)
      const list = Array.isArray(addresses) ? addresses : [{ address: addresses, family: options.family || 4 }]
      if (!list.length || list.some((a) => !isAllowed(a.address))) {
        const blockedErr = new Error('That address is not allowed')
        blockedErr.code = 'EBLOCKED'
        return callback(blockedErr)
      }
      if (options.all) return callback(null, list)
      callback(null, list[0].address, list[0].family)
    })
  }
}
