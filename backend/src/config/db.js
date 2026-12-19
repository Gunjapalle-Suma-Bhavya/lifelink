const mongoose = require('mongoose');

let memoryServer = null;

/**
 * Safely encodes unescaped '@' or special characters inside the password portion
 * of a mongodb:// or mongodb+srv:// connection string without altering .env.
 */
function normalizeMongoUri(rawUri) {
  if (!rawUri) return rawUri;
  const match = rawUri.match(/^(mongodb(?:\+srv)?:\/\/)(.+)$/);
  if (!match) return rawUri;

  const prefix = match[1];
  const rest = match[2];
  const slashIdx = rest.indexOf('/');
  const authority = slashIdx === -1 ? rest : rest.slice(0, slashIdx);
  const pathAndQuery = slashIdx === -1 ? '' : rest.slice(slashIdx);

  const lastAt = authority.lastIndexOf('@');
  if (lastAt === -1) return rawUri;

  const userInfo = authority.slice(0, lastAt);
  const host = authority.slice(lastAt + 1);
  const colonIdx = userInfo.indexOf(':');
  if (colonIdx === -1) return rawUri;

  const user = userInfo.slice(0, colonIdx);
  const rawPass = userInfo.slice(colonIdx + 1);
  let decodedPass = rawPass;
  try {
    decodedPass = decodeURIComponent(rawPass);
  } catch {
    decodedPass = rawPass;
  }
  const encodedPass = encodeURIComponent(decodedPass);

  return `${prefix}${encodeURIComponent(decodeURIComponent(user))}:${encodedPass}@${host}${pathAndQuery}`;
}

function hasExplicitDbName(uri) {
  if (!uri) return false;
  const afterScheme = uri.replace(/^mongodb(?:\+srv)?:\/\//, '');
  const slashIdx = afterScheme.indexOf('/');
  if (slashIdx === -1) return false;
  const pathPart = afterScheme.slice(slashIdx + 1).split('?')[0].trim();
  return pathPart.length > 0;
}

async function connectDB() {
  // Prevent duplicate connections if already connected
  if (mongoose.connection.readyState === 1) {
    return {
      uri: process.env.MONGO_URI || '',
      host: mongoose.connection.host,
      dbName: mongoose.connection.name,
      isMemory: Boolean(memoryServer),
    };
  }

  const rawUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/lifelink';
  const uri = normalizeMongoUri(rawUri);
  const useMemoryFallback = process.env.USE_MEMORY_DB === 'true';

  mongoose.set('strictQuery', true);

  const connectOptions = {
    serverSelectionTimeoutMS: useMemoryFallback ? 2000 : 10000,
    family: 4,
    ...(hasExplicitDbName(uri) ? {} : { dbName: 'lifelink' }),
  };

  try {
    const conn = await mongoose.connect(uri, connectOptions);
    console.log(`[MongoDB] Connected: ${conn.connection.host} (db: ${conn.connection.name})`);
    return {
      uri,
      host: conn.connection.host,
      dbName: conn.connection.name,
      isMemory: false,
    };
  } catch (err) {
    if (!useMemoryFallback) {
      console.error(`[MongoDB] Connection failed: ${err.message}`);
      throw err;
    }
    console.warn(`[MongoDB] Primary URI unreachable (${err.message}). Starting mongodb-memory-server...`);
    const { MongoMemoryServer } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    const memUri = memoryServer.getUri('lifelink');
    const conn = await mongoose.connect(memUri);
    console.log(`[MongoDB] Connected to in-memory MongoDB at ${memUri}`);
    return {
      uri: memUri,
      host: conn.connection.host,
      dbName: conn.connection.name,
      isMemory: true,
    };
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB, normalizeMongoUri };
