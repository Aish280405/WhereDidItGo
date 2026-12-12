// Imported first by API tests so config is valid before app.js loads.
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI ??= 'mongodb://unused-in-tests'
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long'
process.env.JWT_EXPIRES_IN = '1h'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'

// Saving a link without metadata fetches its page. Tests must not depend on the internet,
// so DNS fails instantly unless a test configures its own resolver.
const { setMetadataOptions } = await import('../../services/metadata.service.js')
setMetadataOptions({
  resolve: (_host, _opts, cb) => {
    const err = new Error('DNS disabled in tests')
    err.code = 'ENOTFOUND'
    cb(err)
  },
})
