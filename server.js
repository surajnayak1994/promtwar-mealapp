require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { connectDB } = require('./config/db');
const { seedDB } = require('./config/seeder');

const app = express();

// Connect to Database and Seed initial data
connectDB().then(() => {
  seedDB();
});

// Middleware
app.use(cors());
app.use(express.json());

// Serve static assets from public folder
app.use(express.static(path.join(__dirname, 'public')));

// Define REST API Routes
app.use('/api/meals', require('./routes/meals'));

// Catch-all route to serve the SPA frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(` GourmetFlow Server Running on port ${PORT}`);
  console.log(` Access Local Dashboard: http://localhost:${PORT}`);
  console.log(`==================================================`);
});
