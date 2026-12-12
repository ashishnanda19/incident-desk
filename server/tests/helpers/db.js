const os = require('node:os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

let mongod;

async function connect() {
  mongod = await MongoMemoryServer.create();
  // MongoDB driver 7 loads the "os" module with a dynamic import(), which Jest's CommonJS
  // sandbox rejects. Without "os" the driver sends an empty handshake and the server refuses
  // the connection, so we hand the driver Node's os module directly.
  await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
}

async function clear() {
  const collections = Object.values(mongoose.connection.collections);
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
}

async function close() {
  await mongoose.disconnect();
  await mongod.stop();
}

module.exports = { connect, clear, close };
