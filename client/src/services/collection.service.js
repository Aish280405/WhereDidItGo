import api from './api'

export async function listCollections({ signal } = {}) {
  const { data } = await api.get('/collections', { signal })
  return data.data
}
