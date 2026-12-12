import Resource from '../models/Resource.js'
import ApiError from '../utils/ApiError.js'
import { domainOf } from '../utils/url.js'
import { assertCollectionAssignable } from './collection.service.js'
import { removeFile, uploadFile } from './storage.service.js'
import { detectFileType } from '../utils/fileType.js'
import { fetchLinkMetadata } from './metadata.service.js'

const COLLECTION_FIELDS = 'name'

/** Load a resource the user owns, or 404. Other users' resources look like they do not exist. */
export async function getOwnedResource(userId, id) {
  const resource = await Resource.findOne({ _id: id, userId })
  if (!resource) throw ApiError.notFound('Resource not found')
  return resource
}

const populated = (resource) => resource.populate('collectionId', COLLECTION_FIELDS)

export async function getResource(userId, id) {
  return populated(await getOwnedResource(userId, id))
}

export async function createResource(userId, data) {
  await assertCollectionAssignable(userId, data.collectionId)

  const doc = { ...data, userId }
  if (data.type === 'link') {
    // Clients that already showed the user a preview send `metadata`; otherwise fetch it now.
    // A failed fetch never blocks saving the link.
    if (data.metadata === undefined) {
      const preview = await fetchLinkMetadata(data.url).catch(() => null)
      if (preview) {
        doc.title ||= preview.title
        doc.description ||= preview.description
        doc.metadata = { favicon: preview.favicon, previewImage: preview.previewImage }
      }
    }
    doc.metadata = { ...doc.metadata, domain: domainOf(data.url) }
    if (!doc.title) doc.title = doc.metadata.domain || data.url
  }
  return populated(await Resource.create(doc))
}

function badField(field, message) {
  return ApiError.badRequest('Validation failed', [{ field, message }])
}

export async function updateResource(userId, id, data) {
  const resource = await getOwnedResource(userId, id)

  if (data.url !== undefined && resource.type !== 'link') throw badField('url', 'Only links have a URL')
  if (data.metadata !== undefined && resource.type !== 'link') throw badField('metadata', 'Only links have editable metadata')
  if (data.content !== undefined && resource.type !== 'note') throw badField('content', 'Only notes have content')
  if (data.collectionId !== undefined) await assertCollectionAssignable(userId, data.collectionId)

  const { metadata, ...rest } = data
  resource.set(rest)
  if (metadata) {
    for (const [key, value] of Object.entries(metadata)) resource.set(`metadata.${key}`, value)
  }
  if (data.url !== undefined) resource.set('metadata.domain', domainOf(data.url))

  await resource.save()
  return populated(resource)
}

export async function deleteResource(userId, id) {
  const resource = await getOwnedResource(userId, id)
  await resource.deleteOne()
  if (resource.metadata?.publicId) {
    await removeFile({ publicId: resource.metadata.publicId, type: resource.type })
  }
  return resource
}

/** Keep a display-safe original name: no path, no control characters, bounded length. */
function cleanFileName(name = 'file') {
  return String(name).split(/[\\/]/).pop().replace(/[\x00-\x1f\x7f]/g, '').slice(0, 200) || 'file'
}

/**
 * Store an uploaded image or PDF and save it as a resource. The file's real type is
 * read from its contents and must agree with what the browser declared.
 */
export async function createFileResource(userId, file, fields) {
  const detected = detectFileType(file.buffer)
  if (!detected) {
    throw badField('file', 'This file is not a supported image (JPEG, PNG, GIF, WebP) or PDF')
  }
  if (detected.mime !== file.mimetype) {
    throw badField('file', 'The file contents do not match its type')
  }
  await assertCollectionAssignable(userId, fields.collectionId)

  const originalName = cleanFileName(file.originalname)
  const title = fields.title || originalName.replace(/\.[^.]+$/, '') || originalName
  const stored = await uploadFile({ buffer: file.buffer, type: detected.type, userId: String(userId) })

  try {
    const resource = await Resource.create({
      ...fields,
      userId,
      type: detected.type,
      title,
      fileUrl: stored.url,
      metadata: { publicId: stored.publicId, originalName, mimeType: detected.mime, sizeBytes: file.size },
    })
    return populated(resource)
  } catch (err) {
    // Don't leave an orphaned file in storage if saving the record fails.
    await removeFile({ publicId: stored.publicId, type: detected.type })
    throw err
  }
}

export async function setFavourite(userId, id, isFavourite) {
  const resource = await Resource.findOneAndUpdate(
    { _id: id, userId },
    { $set: { isFavourite } },
    { returnDocument: 'after', timestamps: false }, // favouriting is not an edit, so updatedAt is left alone
  ).populate('collectionId', COLLECTION_FIELDS)
  if (!resource) throw ApiError.notFound('Resource not found')
  return resource
}

export async function markViewed(userId, id) {
  const resource = await Resource.findOneAndUpdate(
    { _id: id, userId },
    { $set: { lastViewedAt: new Date() } },
    { returnDocument: 'after', timestamps: false },
  ).populate('collectionId', COLLECTION_FIELDS)
  if (!resource) throw ApiError.notFound('Resource not found')
  return resource
}
