import mongoose from 'mongoose'
import Resource, { RESOURCE_TYPES } from '../models/Resource.js'
import Collection from '../models/Collection.js'

const COLLECTION_FIELDS = 'name'

/** Library totals in one aggregation over the user's resources. */
export async function getStats(userId) {
  const uid = new mongoose.Types.ObjectId(String(userId))
  const [[facets], collections] = await Promise.all([
    Resource.aggregate([
      { $match: { userId: uid } },
      {
        $facet: {
          byType: [{ $group: { _id: '$type', count: { $sum: 1 } } }],
          favourites: [{ $match: { isFavourite: true } }, { $count: 'count' }],
        },
      },
    ]),
    Collection.countDocuments({ userId }),
  ])

  const byType = Object.fromEntries(RESOURCE_TYPES.map((t) => [t, 0]))
  for (const { _id, count } of facets.byType) byType[_id] = count
  const total = Object.values(byType).reduce((a, b) => a + b, 0)

  return {
    total,
    byType,
    files: byType.image + byType.pdf,
    favourites: facets.favourites[0]?.count ?? 0,
    collections,
  }
}

/** Newest saved resources and most recently opened ones. */
export async function getRecent(userId, limit) {
  const [added, viewed] = await Promise.all([
    Resource.find({ userId }).sort({ createdAt: -1, _id: -1 }).limit(limit).populate('collectionId', COLLECTION_FIELDS),
    Resource.find({ userId, lastViewedAt: { $ne: null } })
      .sort({ lastViewedAt: -1 })
      .limit(limit)
      .populate('collectionId', COLLECTION_FIELDS),
  ])
  return { added, viewed }
}

export async function getFavourites(userId, limit) {
  return Resource.find({ userId, isFavourite: true })
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .populate('collectionId', COLLECTION_FIELDS)
}
