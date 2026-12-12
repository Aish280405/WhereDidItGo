// Run the API against a temporary in-memory MongoDB. Data is lost when it stops.
// Useful for trying the app before a MongoDB Atlas connection string is configured.
import 'dotenv/config'
import { MongoMemoryServer } from 'mongodb-memory-server'

const mongod = await MongoMemoryServer.create()
process.env.MONGODB_URI = mongod.getUri()
process.env.JWT_SECRET ||= 'local-development-secret-not-for-production-use'
console.log(`Using in-memory MongoDB at ${process.env.MONGODB_URI} (data is not saved)`)

const stop = async () => {
  await mongod.stop()
  process.exit(0)
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

await import('../server.js')
