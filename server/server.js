import 'dotenv/config'
import mongoose from 'mongoose'
import { loadEnv } from './config/env.js'
import { connectDB } from './config/db.js'

const config = loadEnv()
const { default: app } = await import('./app.js')

await connectDB(config.MONGODB_URI)
console.log('MongoDB connected')

const server = app.listen(config.PORT, () => {
  console.log(`API listening on http://localhost:${config.PORT}`)
})

// Log unexpected async failures instead of letting them pass silently.
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled promise rejection:', reason)
})

// Finish in-flight requests and close the database cleanly when the host stops the app.
let shuttingDown = false
async function shutdown(signal) {
  if (shuttingDown) return
  shuttingDown = true
  console.log(`${signal} received, shutting down`)
  const force = setTimeout(() => process.exit(1), 10000)
  force.unref()
  server.close(async () => {
    await mongoose.disconnect().catch(() => {})
    process.exit(0)
  })
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))
