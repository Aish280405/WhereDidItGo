import mongoose from 'mongoose'

export const RESOURCE_TYPES = ['link', 'note', 'image', 'pdf']

const metadataSchema = new mongoose.Schema(
  {
    // Link metadata (Open Graph)
    domain: { type: String, trim: true, lowercase: true, maxlength: 255 },
    favicon: { type: String, trim: true, maxlength: 2048 },
    previewImage: { type: String, trim: true, maxlength: 2048 },
    // File metadata (images and PDFs)
    publicId: { type: String, trim: true, maxlength: 255 }, // Cloudinary id, needed to delete the file
    originalName: { type: String, trim: true, maxlength: 255 },
    mimeType: { type: String, trim: true, maxlength: 100 },
    sizeBytes: { type: Number, min: 0 },
  },
  { _id: false },
)

const resourceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, trim: true, minlength: 1, maxlength: 200 },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    type: { type: String, required: true, enum: RESOURCE_TYPES },
    url: { type: String, trim: true, maxlength: 2048 }, // links only
    content: { type: String, maxlength: 50000 }, // notes only
    fileUrl: { type: String, trim: true, maxlength: 2048 }, // images and PDFs
    metadata: { type: metadataSchema, default: () => ({}) },
    tags: {
      type: [{ type: String, trim: true, lowercase: true, minlength: 1, maxlength: 40 }],
      default: [],
      validate: {
        validator: (tags) => tags.length <= 20,
        message: 'A resource can have at most 20 tags',
      },
    },
    collectionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Collection', default: null },
    isFavourite: { type: Boolean, default: false },
    lastViewedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.__v
        if (ret.metadata) delete ret.metadata.publicId
        return ret
      },
    },
  },
)

// Each type must carry the field that makes it meaningful.
resourceSchema.pre('validate', function enforceTypeFields() {
  if (this.type === 'link' && !this.url) this.invalidate('url', 'A link requires a url')
  if (this.type === 'note' && !this.content?.trim()) this.invalidate('content', 'A note requires content')
  if ((this.type === 'image' || this.type === 'pdf') && !this.fileUrl) {
    this.invalidate('fileUrl', `An ${this.type} requires a fileUrl`)
  }
})

// Remove duplicate tags while keeping order.
resourceSchema.pre('validate', function dedupeTags() {
  if (this.tags?.length) this.tags = [...new Set(this.tags)]
})

// Every query is scoped by userId, so every index starts with it.
resourceSchema.index({ userId: 1, createdAt: -1 }) // library, newest first, recently added
resourceSchema.index({ userId: 1, type: 1, createdAt: -1 }) // filter by type
resourceSchema.index({ userId: 1, collectionId: 1, createdAt: -1 }) // collection views
resourceSchema.index({ userId: 1, isFavourite: 1, createdAt: -1 }) // favourites
resourceSchema.index({ userId: 1, lastViewedAt: -1 }) // recently viewed
resourceSchema.index({ userId: 1, tags: 1 }) // exact tag matching
resourceSchema.index({ userId: 1, 'metadata.domain': 1 }) // domain filtering

// Keyword search. The userId prefix means a text query must also pass userId equality,
// which keeps every search scoped to the current user's library.
resourceSchema.index(
  { userId: 1, title: 'text', description: 'text', content: 'text', tags: 'text', 'metadata.domain': 'text' },
  {
    name: 'resource_text_search',
    weights: { title: 10, tags: 6, 'metadata.domain': 4, description: 3, content: 1 },
  },
)

export default mongoose.model('Resource', resourceSchema)
