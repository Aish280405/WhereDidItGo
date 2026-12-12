import { v2 as cloudinary } from 'cloudinary'
import { env } from './env.js'

let configured = null

/** Configure the Cloudinary SDK from env once. Returns false if credentials are missing. */
export function getCloudinary() {
  if (configured === null) {
    const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = env()
    configured = Boolean(CLOUDINARY_CLOUD_NAME && CLOUDINARY_API_KEY && CLOUDINARY_API_SECRET)
    if (configured) {
      cloudinary.config({
        cloud_name: CLOUDINARY_CLOUD_NAME,
        api_key: CLOUDINARY_API_KEY,
        api_secret: CLOUDINARY_API_SECRET,
        secure: true,
      })
    }
  }
  return configured ? cloudinary : null
}
