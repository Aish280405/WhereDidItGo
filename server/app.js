import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import routes from './routes/index.js'
import { notFound, errorHandler } from './middleware/errorHandler.js'

const app = express()

// Behind a hosting proxy (Render, Railway) so rate limiting sees the real client IP.
if (env().NODE_ENV === 'production') app.set('trust proxy', 1)

app.disable('x-powered-by')
app.use(helmet())
app.use(
  cors({
    origin: env().CLIENT_ORIGIN.split(',').map((o) => o.trim()),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
)
app.use(express.json({ limit: '1mb' }))

app.use('/api', routes)

app.use(notFound)
app.use(errorHandler)

export default app
