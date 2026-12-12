import api from './api'

export async function listCollections({ signal } = {}) {
  const { data } = await api.get('/collections', { signal })
  return data.data
}

export async function getCollection(id, { signal } = {}) {
  const { data } = await api.get(`/collections/${id}`, { signal })
  return data.data
}

export async function createCollection(payload) {
  const { data } = await api.post('/collections', payload)
  return data.data
}

export async function updateCollection(id, payload) {
  const { data } = await api.put(`/collections/${id}`, payload)
  return data.data
}

/** Resources in the collection are kept; the server just removes them from it. */
export async function deleteCollection(id) {
  const { data } = await api.delete(`/collections/${id}`)
  return data.data
}
