import request from 'supertest'
import app from '../../app.js'

let counter = 0

/** Register a fresh user and return an authenticated supertest agent wrapper. */
export async function createUser(name = 'User') {
  counter += 1
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name, email: `user${counter}@example.com`, password: 'password123' })
  const { token, user } = res.body.data
  const auth = (req) => req.set('Authorization', `Bearer ${token}`)
  return {
    user,
    token,
    get: (url) => auth(request(app).get(url)),
    post: (url, body) => auth(request(app).post(url)).send(body),
    put: (url, body) => auth(request(app).put(url)).send(body),
    patch: (url, body) => auth(request(app).patch(url)).send(body),
    delete: (url) => auth(request(app).delete(url)),
  }
}
