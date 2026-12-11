import mongoose from 'mongoose'

const collectionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 80 },
    description: { type: String, trim: true, maxlength: 500, default: '' },
  },
  { timestamps: true, toJSON: { transform: (_doc, ret) => { delete ret.__v; return ret } } },
)

// A user cannot have two collections with the same name (case-insensitive).
// This index also serves "list my collections" queries.
collectionSchema.index({ userId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } })

export default mongoose.model('Collection', collectionSchema)
