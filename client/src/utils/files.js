// Mirrors the server's upload rules.
export const MAX_FILE_BYTES = 10 * 1024 * 1024
export const ACCEPT = {
  image: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  pdf: ['application/pdf'],
}

/** Returns an error message, or '' if the file is acceptable for this type. */
export function validateFile(file, type) {
  if (!file) return `Choose ${type === 'pdf' ? 'a PDF' : 'an image'} to upload`
  if (!ACCEPT[type].includes(file.type)) {
    return type === 'pdf' ? 'Only PDF files can be uploaded here' : 'Use a JPEG, PNG, GIF or WebP image'
  }
  if (file.size > MAX_FILE_BYTES) return 'Files must be 10 MB or smaller'
  if (file.size === 0) return 'This file is empty'
  return ''
}

export function typeForFile(file) {
  if (ACCEPT.image.includes(file?.type)) return 'image'
  if (ACCEPT.pdf.includes(file?.type)) return 'pdf'
  return null
}
