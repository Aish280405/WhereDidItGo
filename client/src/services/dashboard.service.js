import api from './api'

export async function getStats({ signal } = {}) {
  const { data } = await api.get('/dashboard/stats', { signal })
  return data.data
}

export async function getRecent(limit = 6, { signal } = {}) {
  const { data } = await api.get('/dashboard/recent', { params: { limit }, signal })
  return data.data
}

export async function getFavourites(limit = 6, { signal } = {}) {
  const { data } = await api.get('/dashboard/favourites', { params: { limit }, signal })
  return data.data
}
