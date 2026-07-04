require('dotenv').config();
const https = require('https');

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  console.log('No GEMINI_API_KEY found in .env');
  process.exit(1);
}

const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;

console.log(`Fetching models from Google API...`);
https.get(url, (res) => {
  console.log(`STATUS: ${res.statusCode}`);
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    try {
      const parsed = JSON.parse(data);
      console.log('AVAILABLE MODELS:');
      if (parsed.models) {
        parsed.models.forEach(m => console.log(` - ${m.name}`));
      } else {
        console.log(JSON.stringify(parsed, null, 2));
      }
    } catch (e) {
      console.log('RAW RESPONSE:', data);
    }

  });
}).on('error', (err) => {
  console.error('Error fetching models:', err.message);
});
