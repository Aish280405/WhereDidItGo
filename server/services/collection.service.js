import mongoose from 'mongoose'
import Collection from '../models/Collection.js'
import Resource from '../models/Resource.js'
import ApiError from '../utils/ApiError.js'

const DUPLICATE_NAME = 'You already have a collection with this name'

/** Load a collection the user owns, or 404. Other users' collections look like they do not exist. */
export async function getOwnedCollection(userId, id) {
  const collection = await Collection.findOne({ _id: id, userId })
  if (!collection) throw ApiError.notFound('Collection not found')
  return collection
}

/** Throw 400 unless collectionId is null/undefined or belongs to the user. */
export async function assertCollectionAssignable(userId, collectionId) {
  if (collectionId == null) return
  if (!(await Collection.exists({ _id: collectionId, userId }))) {
    throw ApiError.badRequest('Validation failed', [{ field: 'collectionId', message: 'Collection not found' }])
  }
}

async function countsFor(userId, collectionIds) {
  const rows = await Resource.aggregate([
    { $match: { userId: new mongoose.Types.ObjectId(String(userId)), collectionId: { $in: collectionIds } } },
    { $group: { _id: '$collectionId', count: { $sum: 1 } } },
  ])
  return new Map(rows.map((r) => [String(r._id), r.count]))
}

const withCount = (collection, counts) => ({
  ...collection.toJSON(),
  resourceCount: counts.get(String(collection._id)) ?? 0,
})

export async function listCollections(userId) {
  const collections = await Collection.find({ userId }).sort({ name: 1 }).collation({ locale: 'en' })
  const counts = await countsFor(userId, collections.map((c) => c._id))
  return collections.map((c) => withCount(c, counts))
}

export async function getCollection(userId, id) {
  const collection = await getOwnedCollection(userId, id)
  return withCount(collection, await countsFor(userId, [collection._id]))
}

async function saveUnique(doc) {
  try {
    return await doc.save()
  } catch (err) {
    if (err.code === 11000) throw ApiError.conflict(DUPLICATE_NAME)
    throw err
  }
}

export async function createCollection(userId, data) {
  const collection = await saveUnique(new Collection({ ...data, userId }))
  return { ...collection.toJSON(), resourceCount: 0 }
}

export async function updateCollection(userId, id, data) {
  const collection = await getOwnedCollection(userId, id)
  collection.set(data)
  await saveUnique(collection)
  return withCount(collection, await countsFor(userId, [collection._id]))
}

/**
 * Delete a collection but keep its resources. Resources are detached first, so if the
 * process stops halfway the worst case is an empty collection, never resources that
 * point at a collection that no longer exists.
 */
export async function deleteCollection(userId, id) {
  const collection = await getOwnedCollection(userId, id)
  const { modifiedCount } = await Resource.updateMany(
    { userId, collectionId: collection._id },
    { $set: { collectionId: null } },
    { timestamps: false }, // the resources themselves weren't edited
  )
  await collection.deleteOne()
  return { id: collection._id, detachedResources: modifiedCount }
}
