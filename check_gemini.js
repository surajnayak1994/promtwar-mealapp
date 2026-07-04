require('dotenv').config();
const { GoogleGenerativeAI } = require('@google/generative-ai');

async function testGeminiKey() {
  const apiKey = process.env.GEMINI_API_KEY;
  console.log('============================================================');
  console.log(' GOURMETFLOW: GEMINI API KEY DIAGNOSTIC');
  console.log('============================================================');

  if (!apiKey || apiKey.trim() === '' || apiKey.includes('your_gemini_api_key')) {
    console.log('\n❌ RESULT: GEMINI_API_KEY is currently EMPTY or placeholder.');
    console.log('Location: d:\\suraj_tech\\gomealapp\\.env');
    console.log('\n💡 STATUS: GourmetFlow is running in Offline Fallback Mode.');
    console.log('   All features (Meal plans, Timeline, Budget limits, and Swaps)');
    console.log('   are fully functional using our local recipe engine.');
    console.log('\n🔧 TO ENABLE AI GENERATION:');
    console.log('   Open d:\\suraj_tech\\gomealapp\\.env and add your key:');
    console.log('   GEMINI_API_KEY=AIzaSy...');
    console.log('============================================================');
    return;
  }

  console.log(`\n🔍 KEY FORMAT CHECK:`);
  console.log(`   - Raw Length: ${apiKey.length} characters`);
  console.log(`   - Starts with "AIzaSy" (Google): ${apiKey.startsWith('AIzaSy')}`);
  console.log(`   - Starts with "sk-proj-" (OpenAI Project): ${apiKey.startsWith('sk-proj-')}`);
  console.log(`   - Starts with "sk-" (OpenAI/Anthropic): ${apiKey.startsWith('sk-')}`);
  console.log(`   - Contains quotes: ${apiKey.startsWith('"') || apiKey.endsWith('"') || apiKey.startsWith("'") || apiKey.endsWith("'")}`);
  console.log(`   - Contains spaces: ${apiKey.trim() !== apiKey || apiKey.includes(' ')}`);
  console.log(`   - Ends in: "...${apiKey.slice(-5)}"`);

  console.log('\n⏳ Testing connectivity to Google Gemini API...');


  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    
    const modelsToTry = ['gemini-2.5-flash', 'gemini-1.5-flash', 'gemini-1.5-flash-latest', 'gemini-pro', 'gemini-1.5-pro'];
    let successfulModel = null;

    let responseText = '';
    let lastError = null;

    for (let modelName of modelsToTry) {
      console.log(`⏳ Trying model: ${modelName}...`);
      try {
        const model = genAI.getGenerativeModel({ model: modelName });
        const response = await model.generateContent("Respond with 'Connected' only.");
        responseText = response.response.text().trim();
        if (responseText) {
          successfulModel = modelName;
          break;
        }
      } catch (err) {
        lastError = err;
        console.log(`   ❌ Failed for ${modelName}: ${err.message.substring(0, 100)}...`);
      }
    }

    if (successfulModel) {
      console.log(`\n✅ SUCCESS: Gemini API key is VALID and working!`);
      console.log(`   Model used: "${successfulModel}"`);
      console.log(`   Response: "${responseText}"`);
    } else {
      console.log('\n❌ ALL MODELS FAILED. Last error:');
      console.log(`   Message: ${lastError ? lastError.message : 'Unknown'}`);
      console.log('\n💡 FALLBACK: GourmetFlow will continue running in offline mode.');
    }
  } catch (error) {
    console.log('\n❌ GENERAL ERROR:');
    console.log(`   Message: ${error.message}`);
    console.log('\n💡 FALLBACK: GourmetFlow will continue running in offline mode.');
  }

  console.log('============================================================');
}

testGeminiKey();
