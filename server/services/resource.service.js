import Resource from '../models/Resource.js'
import ApiError from '../utils/ApiError.js'
import { domainOf } from '../utils/url.js'
import { assertCollectionAssignable } from './collection.service.js'

const COLLECTION_FIELDS = 'name'

/** Load a resource the user owns, or 404. Other users' resources look like they do not exist. */
export async function getOwnedResource(userId, id) {
  const resource = await Resource.findOne({ _id: id, userId })
  if (!resource) throw ApiError.notFound('Resource not found')
  return resource
}

const populated = (resource) => resource.populate('collectionId', COLLECTION_FIELDS)

export async function listResources(userId, { page, limit, collectionId }) {
  const filter = { userId }
  if (collectionId) filter.collectionId = collectionId

  const [items, total] = await Promise.all([
    Resource.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('collectionId', COLLECTION_FIELDS),
    Resource.countDocuments(filter),
  ])
  return { items, total }
}

export async function getResource(userId, id) {
  return populated(await getOwnedResource(userId, id))
}

export async function createResource(userId, data) {
  await assertCollectionAssignable(userId, data.collectionId)

  const doc = { ...data, userId }
  if (data.type === 'link') {
    doc.metadata = { ...data.metadata, domain: domainOf(data.url) }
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
  return resource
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
