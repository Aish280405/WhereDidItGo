import 'dotenv/config'
import { loadEnv } from './config/env.js'
import { connectDB } from './config/db.js'

const env = loadEnv()
const { default: app } = await import('./app.js')

await connectDB(env.MONGODB_URI)
console.log('MongoDB connected')

app.listen(env.PORT, () => {
  console.log(`API listening on http://localhost:${env.PORT}`)
})
