import mongoose from 'mongoose';
import { setServers } from 'node:dns';

const uri = process.env.MONGODB_URI;
if (!uri || !/^mongodb(?:\+srv)?:\/\//.test(uri) || /[<>]/.test(uri)) {
  console.error(
    'Set MONGODB_URI to a complete MongoDB connection string in .env or the host environment.',
  );
  process.exitCode = 1;
} else {
  // DNS resolution can outlast the driver's server-selection timeout.
  const timeout = setTimeout(() => {
    console.error(
      'MongoDB check timed out. Check DNS/network access and the Atlas IP access list.',
    );
    process.exit(1);
  }, 20000);
  try {
    if (process.env.MONGODB_DNS_SERVERS?.trim()) {
      setServers(process.env.MONGODB_DNS_SERVERS.split(',').map((server) => server.trim()));
    }
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    await mongoose.connection.db.admin().ping();
    console.log('MongoDB connection and ping succeeded.');
  } catch (error) {
    // Driver errors can contain connection details; never log credentials.
    if (error.code === 18 || error.codeName === 'AuthenticationFailed') {
      console.error(
        'Atlas authentication failed. Check the database username and password in MONGODB_URI.',
      );
    } else if (error.name === 'MongoParseError' || error.code === 'ERR_INVALID_URL') {
      console.error(
        'MONGODB_URI is malformed. Use one mongodb+srv:// URI and URL-encode credentials.',
      );
    } else if (
      ['ENOTFOUND', 'ENODATA', 'ESERVFAIL', 'ECONNREFUSED', 'ETIMEOUT'].includes(error.code)
    ) {
      console.error(
        'MongoDB DNS/network lookup failed. Check the cluster hostname and network DNS access.',
      );
    } else {
      console.error(
        'MongoDB connection failed. Check the URI, database credentials, Atlas IP access list, and network/DNS access.',
      );
    }
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
    clearTimeout(timeout);
  }
}
