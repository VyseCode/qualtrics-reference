import mongoose from "mongoose";

const uri =
  process.env.MONGODB_URI ?? "mongodb://127.0.0.1:27017/qualtrics_ref";

type MongooseCache = {
  connection: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
  qualtricsMongoose?: MongooseCache;
};

const cache =
  globalForMongoose.qualtricsMongoose ??
  (globalForMongoose.qualtricsMongoose = {
    connection: null,
    promise: null,
  });

export async function connectToDatabase() {
  if (cache.connection) return cache.connection;

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, { serverSelectionTimeoutMS: 3000 })
      .then((connection) => connection)
      .catch((error: unknown) => {
        cache.promise = null;
        throw error;
      });
  }

  cache.connection = await cache.promise;
  return cache.connection;
}
