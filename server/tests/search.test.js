import './helpers/setup.js'
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import User from '../models/User.js'
import Resource from '../models/Resource.js'
import Collection from '../models/Collection.js'
import RevokedToken from '../models/RevokedToken.js'
import { parseSearchQuery } from '../services/search.service.js'
import { startTestDB, clearTestDB, stopTestDB } from './helpers/db.js'
import { createUser } from './helpers/auth.js'

let alice, bob, work

// Seeded once; these tests only read.
before(async () => {
  await startTestDB()
  await Promise.all([User.init(), Resource.init(), Collection.init(), RevokedToken.init()])
  await clearTestDB()
  alice = await createUser('Alice')
  bob = await createUser('Bob')
  work = (await alice.post('/api/collections', { name: 'Work' })).body.data

  const items = [
    { type: 'link', title: 'React hooks guide', url: 'https://react.dev/learn', tags: ['react', 'frontend'], collectionId: work._id },
    { type: 'link', title: 'Docker compose docs', url: 'https://docs.docker.com/compose', tags: ['devops'] },
    { type: 'link', title: 'Gist about sorting', url: 'https://gist.github.com/a/b', tags: ['algorithms'] },
    { type: 'link', title: 'Fake site', url: 'https://notgithub.com', tags: [] },
    { type: 'note', title: 'Meeting notes', content: 'Discussed the Kubernetes migration timeline', tags: ['work'], collectionId: work._id },
    { type: 'note', title: 'apple pie recipe', content: 'Flour, butter, apples', description: 'Grandma’s version', tags: ['food'] },
  ]
  for (const item of items) {
    await alice.post('/api/resources', item)
    await new Promise((r) => setTimeout(r, 5)) // distinct createdAt for sort tests
  }
  await alice.patch(`/api/resources/${(await alice.get('/api/resources?q=docker')).body.data[0]._id}/favourite`, { isFavourite: true })
  await bob.post('/api/resources', { type: 'note', title: 'Bob docker secrets', content: 'kubernetes too' })
})
after(stopTestDB)

const titles = (res) => res.body.data.map((r) => r.title)
const search = (qs) => alice.get(`/api/resources/search?${qs}`)

describe('parseSearchQuery', () => {
  it('extracts #tags and site: operators', () => {
    assert.deepEqual(parseSearchQuery('#React hooks site:GitHub.com  guide'), {
      terms: 'hooks guide',
      tags: ['react'],
      domain: 'github.com',
    })
    assert.deepEqual(parseSearchQuery('# site:'), { terms: '# site:', tags: [], domain: undefined })
  })
})

describe('GET /api/resources/search', () => {
  it('finds matches in titles, descriptions and note content', async () => {
    assert.deepEqual(titles(await search('q=docker')), ['Docker compose docs'])
    assert.deepEqual(titles(await search('q=kubernetes')), ['Meeting notes'])
    assert.deepEqual(titles(await search('q=grandma')), ['apple pie recipe'])
  })

  it('uses stemming in text mode and reports the mode', async () => {
    const res = await search('q=apple')
    assert.equal(res.body.meta.mode, 'text')
    assert.deepEqual(titles(res), ['apple pie recipe'])
  })

  it('falls back to partial matching for half-typed words', async () => {
    const res = await search('q=kube')
    assert.equal(res.body.meta.mode, 'partial')
    assert.deepEqual(titles(res), ['Meeting notes'])
  })

  it('treats regex characters in the query literally', async () => {
    const res = await search(`q=${encodeURIComponent('.*')}`)
    assert.equal(res.status, 200)
    assert.equal(res.body.data.length, 0)
  })

  it('never returns another user’s resources', async () => {
    assert.ok(!titles(await search('q=secrets')).includes('Bob docker secrets'))
    assert.ok(!titles(await search('q=kubernetes')).includes('Bob docker secrets'))
  })

  it('matches tags with the tags filter and #tag syntax', async () => {
    assert.deepEqual(titles(await search('tags=react')), ['React hooks guide'])
    assert.deepEqual(titles(await search(`q=${encodeURIComponent('#devops')}`)), ['Docker compose docs'])
    assert.deepEqual(titles(await search('tags=react,frontend')), ['React hooks guide'])
    assert.deepEqual(titles(await search('tags=react,food')), [])
  })

  it('matches a domain and its subdomains but not lookalikes', async () => {
    assert.deepEqual(titles(await search('domain=github.com')), ['Gist about sorting'])
    assert.deepEqual(titles(await search(`q=${encodeURIComponent('site:docker.com')}`)), ['Docker compose docs'])
  })

  it('finds a link by typing its domain as a keyword', async () => {
    assert.deepEqual(titles(await search('q=react.dev')), ['React hooks guide'])
  })

  it('filters by type, including several types', async () => {
    assert.equal((await search('type=note')).body.data.length, 2)
    assert.equal((await search('type=note,link')).body.data.length, 6)
    assert.equal((await search('type=video')).status, 400)
  })

  it('filters by collection, by "none", and by favourite', async () => {
    assert.deepEqual(titles(await search(`collectionId=${work._id}&sort=az`)), ['Meeting notes', 'React hooks guide'])
    assert.equal((await search('collectionId=none')).body.data.length, 4)
    assert.deepEqual(titles(await search('favourite=true')), ['Docker compose docs'])
  })

  it('combines keywords with filters', async () => {
    assert.deepEqual(titles(await search('q=notes&type=note')), ['Meeting notes'])
    assert.deepEqual(titles(await search('q=notes&type=link')), [])
  })

  it('sorts newest, oldest and alphabetically ignoring case', async () => {
    assert.equal(titles(await search('sort=newest'))[0], 'apple pie recipe')
    assert.equal(titles(await search('sort=oldest'))[0], 'React hooks guide')
    assert.deepEqual(titles(await search('sort=az')).slice(0, 2), ['apple pie recipe', 'Docker compose docs'])
    assert.equal(titles(await search('sort=za'))[0], 'React hooks guide')
  })

  it('paginates with accurate metadata', async () => {
    const p1 = await search('sort=az&limit=4')
    const p2 = await search('sort=az&limit=4&page=2')
    assert.deepEqual(p1.body.meta, { page: 1, limit: 4, total: 6, totalPages: 2, mode: 'browse' })
    assert.equal(p2.body.data.length, 2)
    const all = [...titles(p1), ...titles(p2)]
    assert.equal(new Set(all).size, 6)
  })

  it('is also available as GET /api/resources with the same filters', async () => {
    assert.deepEqual(titles(await alice.get('/api/resources?q=docker')), ['Docker compose docs'])
  })

  it('validates query parameters', async () => {
    assert.equal((await search('sort=random')).status, 400)
    assert.equal((await search('favourite=yes')).status, 400)
    assert.equal((await search(`q=${'a'.repeat(201)}`)).status, 400)
  })
})
