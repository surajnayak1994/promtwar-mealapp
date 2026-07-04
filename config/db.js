const mongoose = require('mongoose');

let isConnected = false;

const connectDB = async () => {
  try {
    const connStr = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/gomealapp';
    console.log(`[GourmetFlow] Connecting to MongoDB at: ${connStr}`);
    
    const conn = await mongoose.connect(connStr, {
      serverSelectionTimeoutMS: 3000 // Quick timeout (3s) to fallback to memory store
    });
    
    console.log(`[GourmetFlow] MongoDB Connected: ${conn.connection.host}`);
    isConnected = true;
  } catch (error) {
    console.error(`[GourmetFlow] MongoDB Connection Error: ${error.message}`);
    console.log('------------------------------------------------------------');
    console.log(' WARNING: MongoDB is not running or unreachable.');
    console.log(' GourmetFlow will run in In-Memory fallback mode.');
    console.log(' All operations will function, but data will reset on reboot.');
    console.log('------------------------------------------------------------');
    isConnected = false;
  }
};

const getIsConnected = () => isConnected;

module.exports = { connectDB, getIsConnected };
