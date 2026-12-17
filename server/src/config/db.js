const mongoose = require('mongoose');

// Connects Mongoose to MongoDB. index.js calls this once at startup.
async function connectDB(uri) {
  await mongoose.connect(uri);
  console.log('MongoDB connected');
}

module.exports = connectDB;
