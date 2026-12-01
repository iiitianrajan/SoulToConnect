const requireEnvironmentValue = (names, label) => {
  const value = names.map((name) => process.env[name]).find((candidate) => typeof candidate === 'string' && candidate.trim());
  if (!value) throw new Error(`${label} is not configured. Set one of: ${names.join(', ')}`);
  return value.trim();
};

const getMongoUri = () => requireEnvironmentValue(['MONGO_URI', 'MONGODB_URI'], 'MongoDB connection string');
const getJwtSecret = () => requireEnvironmentValue(['JWT_SECRET_KEY', 'JWT_SECRET'], 'JWT signing secret');

module.exports = { getMongoUri, getJwtSecret };
