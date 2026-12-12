import multer from 'multer'
import ApiError from '../utils/ApiError.js'
import { ALLOWED_MIME_TYPES, MAX_FILE_BYTES } from '../utils/fileType.js'

/**
 * Accept one file named "file" into memory (it goes straight on to Cloudinary).
 * The declared type is checked here; the real content is checked in the service.
 */
export const uploadSingleFile = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES, files: 1, fields: 10, fieldSize: 10 * 1024 },
  fileFilter(_req, file, cb) {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) return cb(null, true)
    cb(ApiError.badRequest('Only JPEG, PNG, GIF, WebP images and PDF files can be uploaded'))
  },
}).single('file')

/** Multer reads multipart forms; turn its errors into the API's error format. */
export function handleUpload(req, res, next) {
  uploadSingleFile(req, res, (err) => {
    if (!err) {
      if (!req.file) return next(ApiError.badRequest('Validation failed', [{ field: 'file', message: 'Choose a file to upload' }]))
      return next()
    }
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(413, `Files must be ${MAX_FILE_BYTES / 1024 / 1024} MB or smaller`))
      if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') return next(ApiError.badRequest('Upload one file in the "file" field'))
      return next(ApiError.badRequest(err.message))
    }
    next(err)
  })
}
