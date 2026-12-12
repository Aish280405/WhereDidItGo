import crypto from 'node:crypto'
import { getCloudinary } from '../config/cloudinary.js'
import ApiError from '../utils/ApiError.js'

const FOLDER = 'wheredidit-go'

/**
 * Cloudinary resource type per app type. PDFs are stored as "raw" files so they are
 * delivered as-is (Cloudinary blocks PDF delivery for the "image" type on new accounts).
 */
const RESOURCE_TYPE = { image: 'image', pdf: 'raw' }

const cloudinaryProvider = {
  async upload({ buffer, type, userId }) {
    const cloudinary = getCloudinary()
    if (!cloudinary) {
      throw new ApiError(503, 'File uploads are not configured on this server. Add Cloudinary credentials to enable them.')
    }
    const options = {
      folder: `${FOLDER}/${userId}`,
      public_id: crypto.randomUUID() + (type === 'pdf' ? '.pdf' : ''), // raw files keep the extension in the URL
      resource_type: RESOURCE_TYPE[type],
      overwrite: false,
    }
    const result = await new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream(options, (err, res) => (err ? reject(err) : resolve(res))).end(buffer)
    }).catch((err) => {
      console.error('Cloudinary upload failed:', err?.message ?? err)
      throw new ApiError(502, 'Could not store the file. Please try again.')
    })
    return { url: result.secure_url, publicId: result.public_id }
  },

  async remove({ publicId, type }) {
    const cloudinary = getCloudinary()
    if (!cloudinary || !publicId) return
    await cloudinary.uploader.destroy(publicId, { resource_type: RESOURCE_TYPE[type], invalidate: true })
  },
}

let provider = cloudinaryProvider

export const uploadFile = (args) => provider.upload(args)

/** Best-effort delete: a failure is logged, never shown to the user, since the record is already gone. */
export async function removeFile(args) {
  try {
    await provider.remove(args)
  } catch (err) {
    console.error('Failed to delete stored file', args.publicId, err?.message ?? err)
  }
}

/** Tests replace Cloudinary with an in-memory provider. */
export function setStorageProvider(next) {
  provider = next ?? cloudinaryProvider
}
