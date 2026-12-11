import 'dotenv/config'
import { loadEnv } from './config/env.js'
import { connectDB } from './config/db.js'

const config = loadEnv()
const { default: app } = await import('./app.js')

await connectDB(config.MONGODB_URI)
console.log('MongoDB connected')

app.listen(config.PORT, () => {
  console.log(`API listening on http://localhost:${config.PORT}`)
})
