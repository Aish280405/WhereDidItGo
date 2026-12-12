/**
 * Detect the real file type from its first bytes, so a renamed .exe can't pass as a .png.
 * Returns { type: 'image' | 'pdf', mime } or null if unsupported.
 */
export function detectFileType(buffer) {
  if (!buffer || buffer.length < 12) return null
  const b = buffer
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: 'image', mime: 'image/jpeg' }
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { type: 'image', mime: 'image/png' }
  if (b.subarray(0, 6).toString('ascii') === 'GIF87a' || b.subarray(0, 6).toString('ascii') === 'GIF89a') return { type: 'image', mime: 'image/gif' }
  if (b.subarray(0, 4).toString('ascii') === 'RIFF' && b.subarray(8, 12).toString('ascii') === 'WEBP') return { type: 'image', mime: 'image/webp' }
  if (b.subarray(0, 5).toString('ascii') === '%PDF-') return { type: 'pdf', mime: 'application/pdf' }
  return null
}

export const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'application/pdf']
export const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10 MB, Cloudinary's free-plan limit
