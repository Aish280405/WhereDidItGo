import api from './api'

/** Drop empty values so URLs stay clean. Arrays become comma-separated lists. */
function cleanParams(params) {
  const out = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    if (Array.isArray(value)) {
      if (value.length) out[key] = value.join(',')
    } else out[key] = value
  }
  return out
}

export async function searchResources(params, { signal } = {}) {
  const { data } = await api.get('/resources/search', { params: cleanParams(params), signal })
  return { items: data.data, meta: data.meta }
}

export async function getResource(id, { signal } = {}) {
  const { data } = await api.get(`/resources/${id}`, { signal })
  return data.data
}

export async function createResource(payload) {
  const { data } = await api.post('/resources', payload)
  return data.data
}

export async function updateResource(id, payload) {
  const { data } = await api.put(`/resources/${id}`, payload)
  return data.data
}

export async function deleteResource(id) {
  await api.delete(`/resources/${id}`)
}

export async function setFavourite(id, isFavourite) {
  const { data } = await api.patch(`/resources/${id}/favourite`, { isFavourite })
  return data.data
}

export async function markViewed(id) {
  const { data } = await api.patch(`/resources/${id}/view`)
  return data.data
}

/** Upload an image or PDF with its details. onProgress receives 0-100. */
export async function uploadResource({ file, title, description, tags, collectionId, isFavourite }, { onProgress } = {}) {
  const form = new FormData()
  form.append('file', file)
  if (title) form.append('title', title)
  if (description) form.append('description', description)
  if (tags?.length) form.append('tags', JSON.stringify(tags))
  if (collectionId) form.append('collectionId', collectionId)
  if (isFavourite) form.append('isFavourite', 'true')

  const { data } = await api.post('/resources/upload', form, {
    timeout: 120000,
    onUploadProgress: (e) => e.total && onProgress?.(Math.round((e.loaded / e.total) * 100)),
  })
  return data.data
}

/** Ask the server to read a page's title, description, favicon and preview image. */
export async function fetchLinkPreview(url, { signal } = {}) {
  const { data } = await api.post('/resources/link-preview', { url }, { signal, timeout: 15000 })
  return data.data
}
