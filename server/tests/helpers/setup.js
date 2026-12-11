// Imported first by API tests so config is valid before app.js loads.
process.env.NODE_ENV = 'test'
process.env.MONGODB_URI ??= 'mongodb://unused-in-tests'
process.env.JWT_SECRET = 'test-secret-that-is-at-least-32-characters-long'
process.env.JWT_EXPIRES_IN = '1h'
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
