const http = require('http');
const assert = require('assert');

// Helper to make HTTP Requests
function request(method, path, body = null) {
  return new Promise((resolve, reject) => {
    const postData = body ? JSON.stringify(body) : '';
    const options = {
      hostname: 'localhost',
      port: 3000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      }
    };
    if (body) {
      options.headers['Content-Length'] = Buffer.byteLength(postData);
    }

    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const parsed = data ? JSON.parse(data) : {};
          resolve({ status: res.statusCode, body: parsed });
        } catch (e) {
          resolve({ status: res.statusCode, raw: data });
        }
      });
    });

    req.on('error', (e) => reject(e));
    if (body) req.write(postData);
    req.end();
  });
}

async function runTests() {
  console.log('============================================================');
  console.log(' STARTING GOURMETFLOW END-TO-END SUITE VERIFICATION');
  console.log('============================================================\n');

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      console.log(`[PASS] ${name}`);
      passed++;
    } catch (err) {
      console.error(`[FAIL] ${name}`);
      console.error(`       Error: ${err.message}`);
      if (err.actual !== undefined && err.expected !== undefined) {
        console.error(`       Expected: ${JSON.stringify(err.expected)}`);
        console.error(`       Actual:   ${JSON.stringify(err.actual)}`);
      }
      failed++;
    }
  }

  // ------------------------------------------------------------------------
  // TEST 1: Generate Meal Plan
  // ------------------------------------------------------------------------
  await test('Meal plan generation with target constraints (Vegan, WFH)', async () => {
    const res = await request('POST', '/api/meals/generate', {
      dietType: 'Vegan',
      scheduleType: 'WFH',
      calorieLimit: 2000,
      budgetLimit: 40,
      servings: 2,
      date: '2026-07-04'
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.dietType, 'Vegan');
    assert.strictEqual(res.body.scheduleType, 'WFH');
    assert.strictEqual(res.body.calorieLimit, 2000);
    
    // Check nested structure
    assert.ok(res.body.meals.breakfast, 'Breakfast missing');
    assert.ok(res.body.meals.lunch, 'Lunch missing');
    assert.ok(res.body.meals.dinner, 'Dinner missing');
    assert.ok(Array.isArray(res.body.groceryList), 'Grocery list is not an array');
    assert.ok(Array.isArray(res.body.todoList), 'Todo list is not an array');

    // Confirm Vegan criteria (No dairy/meat)
    const bfIngs = res.body.meals.breakfast.ingredients.join(' ').toLowerCase();
    const lhIngs = res.body.meals.lunch.ingredients.join(' ').toLowerCase();
    const dnIngs = res.body.meals.dinner.ingredients.join(' ').toLowerCase();
    const allIngs = `${bfIngs} ${lhIngs} ${dnIngs}`;

    assert.ok(!allIngs.includes('chicken breast'), 'Contains chicken breast');
    assert.ok(!allIngs.includes('bacon'), 'Contains bacon');
    assert.ok(!allIngs.includes('heavy cream'), 'Contains heavy cream');
  });

  // ------------------------------------------------------------------------
  // TEST 2: Fetch Active Meal Plan
  // ------------------------------------------------------------------------
  await test('Fetching currently active daily plan', async () => {
    const res = await request('GET', '/api/meals/active');
    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.body.dietType, 'Vegan');
    assert.strictEqual(res.body.scheduleType, 'WFH');
  });

  // ------------------------------------------------------------------------
  // TEST 3: Toggle Grocery Checklist Item
  // ------------------------------------------------------------------------
  await test('Toggling grocery item checklist bought status', async () => {
    const active = await request('GET', '/api/meals/active');
    const firstItem = active.body.groceryList[0];
    assert.ok(firstItem, 'No grocery items to test toggling');

    const itemId = firstItem._id;
    const initialBought = firstItem.bought;

    // Toggle to true
    const res1 = await request('PUT', '/api/meals/active/toggle-grocery', {
      itemId: itemId,
      isBought: !initialBought
    });
    
    assert.strictEqual(res1.status, 200);
    const updatedItem = res1.body.groceryList.find(i => i._id === itemId);
    assert.strictEqual(updatedItem.bought, !initialBought);

    // Verify persistence
    const checkPersisted = await request('GET', '/api/meals/active');
    const checkItem = checkPersisted.body.groceryList.find(i => i._id === itemId);
    assert.strictEqual(checkItem.bought, !initialBought);
  });

  // ------------------------------------------------------------------------
  // TEST 4: Toggle Cooking To-Do Timeline Task
  // ------------------------------------------------------------------------
  await test('Toggling cooking timeline task completion status', async () => {
    const active = await request('GET', '/api/meals/active');
    const firstTask = active.body.todoList[0];
    assert.ok(firstTask, 'No timeline tasks to test toggling');

    const taskId = firstTask._id;
    const initialDone = firstTask.done;

    // Toggle to true
    const res1 = await request('PUT', '/api/meals/active/toggle-todo', {
      taskId: taskId,
      isDone: !initialDone
    });
    
    assert.strictEqual(res1.status, 200);
    const updatedTask = res1.body.todoList.find(t => t._id === taskId);
    assert.strictEqual(updatedTask.done, !initialDone);

    // Verify persistence
    const checkPersisted = await request('GET', '/api/meals/active');
    const checkTask = checkPersisted.body.todoList.find(t => t._id === taskId);
    assert.strictEqual(checkTask.done, !initialDone);
  });

  // ------------------------------------------------------------------------
  // TEST 5: Lookup Substitution Records
  // ------------------------------------------------------------------------
  await test('Querying available ingredient substitution records', async () => {
    const res = await request('GET', '/api/meals/substitutions?query=milk');
    assert.strictEqual(res.status, 200);
    assert.ok(Array.isArray(res.body), 'Response is not an array');
    assert.ok(res.body.length > 0, 'No substitutions found for milk');
    assert.strictEqual(res.body[0].ingredientName, 'milk');
    assert.ok(res.body[0].options.length > 0, 'No replacement options found for milk');
  });

  // ------------------------------------------------------------------------
  // TEST 6: Apply In-Place Ingredient Substitution
  // ------------------------------------------------------------------------
  await test('Applying substitution swap to the active plan recipes and grocery list', async () => {
    // Generate a plan
    const active = await request('POST', '/api/meals/generate', {
      dietType: 'None', // Balanced
      scheduleType: 'Normal',
      calorieLimit: 2000,
      budgetLimit: 50,
      servings: 2,
      date: '2026-07-04'
    });

    // Find an ingredient in the grocery list that has a known substitution
    const knownSubs = ['milk', 'chicken breast', 'ground beef', 'egg', 'butter', 'soy sauce', 'pasta', 'white rice'];
    let targetItem = null;
    let matchSubKey = '';
    
    for (let item of active.body.groceryList) {
      const match = knownSubs.find(k => item.name.toLowerCase().includes(k));
      if (match) {
        targetItem = item;
        matchSubKey = match;
        break;
      }
    }

    assert.ok(targetItem, 'No substitute-able ingredients found in the generated grocery list');

    const toSwap = matchSubKey;
    const replaceWith = toSwap === 'milk' ? 'Almond Milk' : 
                        toSwap === 'chicken breast' ? 'Extra Firm Tofu' :
                        toSwap === 'ground beef' ? 'Brown Lentils' :
                        toSwap === 'egg' ? 'Flax Egg (1 tbsp ground flax + 3 tbsp water)' :
                        toSwap === 'butter' ? 'Coconut Oil' :
                        toSwap === 'soy sauce' ? 'Tamari' :
                        toSwap === 'pasta' ? 'Zucchini Noodles (Zoodles)' : 'Cauliflower Rice';

    // Apply substitution
    const res = await request('POST', '/api/meals/active/substitute', {
      ingredientToSwap: toSwap,
      replaceWith: replaceWith,
      mealKey: 'all'
    });

    assert.strictEqual(res.status, 200);

    // Verify grocery list updated
    const updatedGroc = res.body.groceryList;
    const hasSwap = updatedGroc.some(i => i.name.toLowerCase() === replaceWith.toLowerCase());
    const isSubbedTag = updatedGroc.some(i => i.isSubstituted && i.originalName.toLowerCase().includes(toSwap));
    
    assert.ok(hasSwap, `${replaceWith} not added to grocery list`);
    assert.ok(isSubbedTag, 'Substituted flag or original name tag is missing in grocery list item');
  });


  // ------------------------------------------------------------------------
  // SUMMARY
  // ------------------------------------------------------------------------
  console.log('\n============================================================');
  console.log(' SUITE SUMMARY: RUN COMPLETED');
  console.log(` PASSED: ${passed}`);
  console.log(` FAILED: ${failed}`);
  console.log('============================================================');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests();
