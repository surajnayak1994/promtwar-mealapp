// ==========================================================================
// GourmetFlow Client State Controller & Dynamic Renderer
// ==========================================================================

// Global state
let activePlan = null;
let currentBrandTier = 'standard'; // 'standard', 'budget', 'organic'
let activeTimer = null;
let timerSeconds = 0;
let timerRunning = false;
let timerTaskName = "";

// DOM Elements
const form = document.getElementById('planner-config-form');
const calorieSlider = document.getElementById('calorieLimit');
const calorieVal = document.getElementById('calorie-val');
const budgetSlider = document.getElementById('budgetLimit');
const budgetVal = document.getElementById('budget-val');
const servingsCount = document.getElementById('servings');
const srvDec = document.getElementById('srv-dec');
const srvInc = document.getElementById('srv-inc');
const loader = document.getElementById('app-loader');

// live date header
const liveDate = document.getElementById('live-date');

// Initial Load
document.addEventListener('DOMContentLoaded', () => {
  // Set date text
  const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
  liveDate.textContent = new Date().toLocaleDateString('en-US', options);

  // Sync Slider Text
  calorieSlider.addEventListener('input', (e) => {
    calorieVal.textContent = `${e.target.value} kcal`;
  });
  budgetSlider.addEventListener('input', (e) => {
    budgetVal.textContent = `$${e.target.value}`;
  });

  // Servings Buttons
  srvDec.addEventListener('click', () => {
    let val = parseInt(servingsCount.value);
    if (val > 1) servingsCount.value = val - 1;
  });
  srvInc.addEventListener('click', () => {
    let val = parseInt(servingsCount.value);
    if (val < 10) servingsCount.value = val + 1;
  });

  // Modal Closures
  document.getElementById('btn-close-recipe').addEventListener('click', closeRecipeModal);
  document.getElementById('btn-close-drawer').addEventListener('click', closeSubDrawer);

  // Form Submit
  form.addEventListener('submit', generatePlan);

  // Brand Tier buttons
  document.querySelectorAll('.btn-toggle').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.btn-toggle').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      currentBrandTier = e.target.getAttribute('data-tier');
      renderGroceryList();
      updateTrackers();
    });
  });

  // HUD timer controls
  document.getElementById('btn-hud-pause').addEventListener('click', toggleTimer);
  document.getElementById('btn-hud-stop').addEventListener('click', stopTimer);

  // Substitution selector change listener
  document.getElementById('sub-ingredient-selector').addEventListener('change', (e) => {
    loadSubstitutionOptions(e.target.value);
  });

  // Fetch initial active plan
  fetchActivePlan();
});

// Show / Hide loaders
function showLoader(message = "Crafting your personalized menu plan...") {
  document.getElementById('loader-msg').textContent = message;
  loader.classList.remove('hidden');
}
function hideLoader() {
  loader.classList.add('hidden');
}

// Fetch current active plan
async function fetchActivePlan() {
  try {
    const res = await fetch('/api/meals/active');
    if (res.ok) {
      activePlan = await res.json();
      renderDashboard();
    }
  } catch (err) {
    console.log("No active plan loaded yet.");
  }
}

// Call API to generate meal plan
async function generatePlan(e) {
  e.preventDefault();
  showLoader();

  const formData = new FormData(form);
  const data = {
    scheduleType: formData.get('scheduleType'),
    dietType: formData.get('dietType'),
    calorieLimit: parseInt(formData.get('calorieLimit')),
    budgetLimit: parseFloat(formData.get('budgetLimit')),
    servings: parseInt(servingsCount.value),
    date: new Date().toISOString().split('T')[0]
  };

  try {
    const res = await fetch('/api/meals/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });

    if (res.ok) {
      activePlan = await res.json();
      renderDashboard();
    } else {
      alert("Error generating meal plan. Please check configuration.");
    }
  } catch (err) {
    console.error("Generate plan request failed:", err);
    alert("Connection error: Could not reach server.");
  } finally {
    hideLoader();
  }
}

// Renders all dashboard elements
function renderDashboard() {
  if (!activePlan) return;

  // Sync Setup inputs to current active plan
  calorieSlider.value = activePlan.calorieLimit;
  calorieVal.textContent = `${activePlan.calorieLimit} kcal`;
  budgetSlider.value = activePlan.budgetLimit;
  budgetVal.textContent = `$${activePlan.budgetLimit}`;
  servingsCount.value = activePlan.servings || 2;
  document.getElementById('dietType').value = activePlan.dietType;
  const schedRadio = document.querySelector(`input[name="scheduleType"][value="${activePlan.scheduleType}"]`);
  if (schedRadio) schedRadio.checked = true;

  // Set Badges
  document.getElementById('diet-indicator').textContent = `${activePlan.dietType} Diet`;
  document.getElementById('schedule-indicator').textContent = `${activePlan.scheduleType} Day`;

  // Render Meals Cards
  renderMealCard('breakfast', activePlan.meals.breakfast);
  renderMealCard('lunch', activePlan.meals.lunch);
  renderMealCard('dinner', activePlan.meals.dinner);

  // Render To-do list
  renderTodoList();

  // Render Groceries
  renderGroceryList();

  // Render Macro side bars & Header rings
  updateTrackers();
}

// Update rings and nutrition macros
function updateTrackers() {
  if (!activePlan) return;

  // 1. Calc macro sums and calorie sum
  const bf = activePlan.meals.breakfast || { calories: 0, macros: { protein: 0, carbs: 0, fat: 0 } };
  const lh = activePlan.meals.lunch || { calories: 0, macros: { protein: 0, carbs: 0, fat: 0 } };
  const dn = activePlan.meals.dinner || { calories: 0, macros: { protein: 0, carbs: 0, fat: 0 } };

  const totalCals = (bf.calories || 0) + (lh.calories || 0) + (dn.calories || 0);
  const totalP = (bf.macros?.protein || 0) + (lh.macros?.protein || 0) + (dn.macros?.protein || 0);
  const totalC = (bf.macros?.carbs || 0) + (lh.macros?.carbs || 0) + (dn.macros?.carbs || 0);
  const totalF = (bf.macros?.fat || 0) + (lh.macros?.fat || 0) + (dn.macros?.fat || 0);

  // Update Macro Panel Labels
  document.getElementById('macro-p').textContent = `${totalP}g`;
  document.getElementById('macro-c').textContent = `${totalC}g`;
  document.getElementById('macro-f').textContent = `${totalF}g`;

  // Update Macro Progress bars
  const maxMacro = Math.max(totalP, totalC, totalF) || 1;
  document.getElementById('macro-p-bar').style.width = `${(totalP / maxMacro) * 100}%`;
  document.getElementById('macro-c-bar').style.width = `${(totalC / maxMacro) * 100}%`;
  document.getElementById('macro-f-bar').style.width = `${(totalF / maxMacro) * 100}%`;

  // Update Header Rings
  // Calories
  document.getElementById('tracker-calories').textContent = totalCals;
  const calPercent = Math.min(100, (totalCals / activePlan.calorieLimit) * 100);
  setRingProgress('calorie-ring', calPercent);

  // Cost (scaled by brand tier)
  const totalCost = getCalculatedTotalCost();
  document.getElementById('tracker-cost').textContent = `$${totalCost.toFixed(2)}`;
  const costPercent = Math.min(100, (totalCost / activePlan.budgetLimit) * 100);
  setRingProgress('budget-ring', costPercent);
  
  // Tasks Done
  const totalTasks = activePlan.todoList.length;
  const doneTasks = activePlan.todoList.filter(t => t.done).length;
  const taskPercent = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  document.getElementById('tracker-tasks').textContent = `${taskPercent}%`;
  setRingProgress('tasks-ring', taskPercent);
}

// Compute total grocery cost adjusted for premium / budget selection
function getCalculatedTotalCost() {
  if (!activePlan || !activePlan.groceryList) return 0;
  
  let scale = 1.0;
  if (currentBrandTier === 'budget') scale = 0.8; // 20% discount
  if (currentBrandTier === 'organic') scale = 1.3; // 30% premium

  return activePlan.groceryList.reduce((sum, item) => sum + (item.bought ? 0 : (item.cost * scale)), 0);
}

// Set stroke-dashoffset on the progress SVG circles
function setRingProgress(ringId, percent) {
  const ring = document.getElementById(ringId);
  if (!ring) return;
  const radius = ring.r.baseVal.value;
  const circumference = radius * 2 * Math.PI;
  ring.style.strokeDasharray = `${circumference} ${circumference}`;
  const offset = circumference - (percent / 100) * circumference;
  ring.style.strokeDashoffset = offset;
}

// Populate cards for Breakfast / Lunch / Dinner
function renderMealCard(key, meal) {
  const nameEl = document.getElementById(`bf-name`);
  const bfCard = document.getElementById(`meal-${key}`);
  
  if (!bfCard) return;

  const titleEl = bfCard.querySelector('.meal-name');
  const timeEl = bfCard.querySelector('span[id$="-time"]');
  const calsEl = bfCard.querySelector('span[id$="-cals"]');
  const costEl = bfCard.querySelector('span[id$="-cost"]');

  if (meal) {
    titleEl.textContent = meal.name;
    timeEl.innerHTML = `<i class="fa-regular fa-clock"></i> ${meal.prepTime + meal.cookTime} mins`;
    calsEl.innerHTML = `<i class="fa-solid fa-fire"></i> ${meal.calories} kcal`;
    costEl.innerHTML = `<i class="fa-solid fa-tag"></i> $${meal.cost.toFixed(2)}`;

    // Set buttons active
    const btnRecipe = bfCard.querySelector('.btn-recipe');
    btnRecipe.onclick = () => openRecipeModal(meal);

    const btnSub = bfCard.querySelector('.btn-sub');
    btnSub.onclick = () => openSubDrawer(key, meal);
  } else {
    titleEl.textContent = "Plan generated is empty.";
  }
}

// Populate checklist for tasks timeline
function renderTodoList() {
  const timeline = document.getElementById('timeline-list');
  timeline.innerHTML = '';

  if (!activePlan || !activePlan.todoList || activePlan.todoList.length === 0) {
    timeline.innerHTML = `
      <div class="empty-state-notice">
        <i class="fa-solid fa-calendar-check empty-state-icon"></i>
        <p>No cooking tasks mapped yet.</p>
      </div>`;
    return;
  }

  activePlan.todoList.forEach(task => {
    const item = document.createElement('div');
    item.className = `timeline-item ${task.done ? 'done' : ''}`;
    item.id = `todo-${task._id}`;

    let timerHtml = '';
    if (task.durationMin > 0 && !task.done) {
      timerHtml = `
        <button type="button" class="btn-timer" onclick="startTimer('${task._id}', '${task.task}', ${task.durationMin})">
          <i class="fa-solid fa-play"></i> ${task.durationMin}m Timer
        </button>
      `;
    }

    item.innerHTML = `
      <div class="timeline-time">${task.timeStr}</div>
      <div class="timeline-details">
        <span class="timeline-text">${task.task}</span>
        <div class="timeline-actions">
          <label class="timeline-checkbox">
            <input type="checkbox" ${task.done ? 'checked' : ''} onchange="toggleTodoItem('${task._id}', this.checked)">
            Done
          </label>
          ${timerHtml}
        </div>
      </div>
    `;
    timeline.appendChild(item);
  });
}

// Call API to update task completion
async function toggleTodoItem(taskId, isDone) {
  try {
    const res = await fetch('/api/meals/active/toggle-todo', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ taskId, isDone })
    });

    if (res.ok) {
      activePlan = await res.json();
      
      // Update DOM style in-place
      const itemEl = document.getElementById(`todo-${taskId}`);
      if (itemEl) {
        if (isDone) {
          itemEl.classList.add('done');
          const btnT = itemEl.querySelector('.btn-timer');
          if (btnT) btnT.remove();
        } else {
          itemEl.classList.remove('done');
          renderTodoList(); // redraw to bring back the timer button
        }
      }
      updateTrackers();
    }
  } catch (err) {
    console.error("Failed to toggle todo item:", err);
  }
}

// Render Categorized Groceries lists
function renderGroceryList() {
  const board = document.getElementById('grocery-board');
  board.innerHTML = '';

  if (!activePlan || !activePlan.groceryList || activePlan.groceryList.length === 0) {
    board.innerHTML = `
      <div class="empty-state-notice w-full">
        <i class="fa-solid fa-cart-shopping empty-state-icon"></i>
        <p>Your grocery checklist will compile here when a meal plan is generated.</p>
      </div>`;
    return;
  }

  // Group by category
  const categories = {};
  activePlan.groceryList.forEach(item => {
    const cat = item.category || 'Other';
    if (!categories[cat]) categories[cat] = [];
    categories[cat].push(item);
  });

  // Render Category Cards
  Object.keys(categories).forEach(cat => {
    const card = document.createElement('div');
    card.className = 'grocery-category-card';

    let catIcon = '<i class="fa-solid fa-box"></i>';
    if (cat.includes('Produce')) catIcon = '<i class="fa-solid fa-carrot text-emerald"></i>';
    else if (cat.includes('Meat')) catIcon = '<i class="fa-solid fa-drumstick-bite text-coral"></i>';
    else if (cat.includes('Dairy')) catIcon = '<i class="fa-solid fa-cheese text-amber"></i>';
    else if (cat.includes('Grains')) catIcon = '<i class="fa-solid fa-wheat-awn text-orange"></i>';

    card.innerHTML = `
      <h4 class="category-title">${catIcon} ${cat}</h4>
      <ul class="category-items-list">
        <!-- List dynamic items -->
      </ul>
    `;

    const listEl = card.querySelector('ul');
    
    categories[cat].forEach(item => {
      const li = document.createElement('li');
      li.className = 'grocery-item';

      let scale = 1.0;
      if (currentBrandTier === 'budget') scale = 0.8;
      if (currentBrandTier === 'organic') scale = 1.3;

      const finalCost = (item.cost * scale).toFixed(2);
      
      const subTag = item.isSubstituted ? `<span class="item-sub-tag">Swapped: ${item.originalName}</span>` : '';

      li.innerHTML = `
        <div class="grocery-item-left ${item.bought ? 'checked' : ''}">
          <input type="checkbox" ${item.bought ? 'checked' : ''} onchange="toggleGroceryItem('${item._id}', this.checked)">
          <div class="grocery-item-text">
            <span class="item-name">${item.name}</span>
            <span class="item-qty">${item.quantity}</span>
            ${subTag}
          </div>
        </div>
        <div class="grocery-item-right">
          <span class="item-cost">$${finalCost}</span>
          <button type="button" class="btn-swap-grocery" onclick="openSubDrawer('all', null, '${item.name}')">
            <i class="fa-solid fa-arrows-rotate"></i> Swap
          </button>
        </div>
      `;
      listEl.appendChild(li);
    });

    board.appendChild(card);
  });
}

// Call API to toggle grocery check state
async function toggleGroceryItem(itemId, isBought) {
  try {
    const res = await fetch('/api/meals/active/toggle-grocery', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId, isBought })
    });

    if (res.ok) {
      activePlan = await res.json();
      renderGroceryList();
      updateTrackers();
    }
  } catch (err) {
    console.error("Failed to toggle grocery item:", err);
  }
}

// Countdown Timers logic
function startTimer(taskId, taskText, durationMin) {
  stopTimer(); // clear any running timer

  timerSeconds = durationMin * 60;
  timerTaskName = taskText;
  timerRunning = true;

  document.getElementById('hud-timer-name').textContent = `Timer: ${timerTaskName}`;
  document.getElementById('global-timer-bar').classList.remove('hidden');

  updateTimerUI();

  activeTimer = setInterval(() => {
    if (timerRunning) {
      timerSeconds--;
      if (timerSeconds <= 0) {
        clearInterval(activeTimer);
        timerSeconds = 0;
        triggerTimerAlert();
      }
      updateTimerUI();
    }
  }, 1000);
}

function updateTimerUI() {
  const m = Math.floor(timerSeconds / 60).toString().padStart(2, '0');
  const s = (timerSeconds % 60).toString().padStart(2, '0');
  document.getElementById('hud-timer-clock').textContent = `${m}:${s}`;
}

function toggleTimer() {
  timerRunning = !timerRunning;
  const pauseIcon = document.getElementById('btn-hud-pause').querySelector('i');
  if (timerRunning) {
    pauseIcon.className = 'fa-solid fa-pause';
  } else {
    pauseIcon.className = 'fa-solid fa-play';
  }
}

function stopTimer() {
  if (activeTimer) {
    clearInterval(activeTimer);
    activeTimer = null;
  }
  timerSeconds = 0;
  timerRunning = false;
  document.getElementById('global-timer-bar').classList.add('hidden');
}

function triggerTimerAlert() {
  // Beep sound alert
  try {
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioContext.currentTime); // A5 note
    gain.gain.setValueAtTime(0.5, audioContext.currentTime);
    osc.connect(gain);
    gain.connect(audioContext.destination);
    osc.start();
    osc.stop(audioContext.currentTime + 1.0); // play for 1 second
  } catch (err) {
    console.log("Audio API failed:", err);
  }

  // Request browser Notification
  if (Notification.permission === 'granted') {
    new Notification("GourmetFlow Alert!", { body: `Timer expired: ${timerTaskName}` });
  } else if (Notification.permission !== 'denied') {
    Notification.requestPermission().then(permission => {
      if (permission === 'granted') {
        new Notification("GourmetFlow Alert!", { body: `Timer expired: ${timerTaskName}` });
      }
    });
  }

  alert(`⏰ Time's up! Finished: ${timerTaskName}`);
  stopTimer();
}

// Recipe Step Guidance Modal
function openRecipeModal(meal) {
  document.getElementById('modal-recipe-name').textContent = meal.name;
  document.getElementById('recipe-val-cals').textContent = meal.calories;
  document.getElementById('recipe-val-p').textContent = `${meal.macros.protein}g`;
  document.getElementById('recipe-val-c').textContent = `${meal.macros.carbs}g`;
  document.getElementById('recipe-val-f').textContent = `${meal.macros.fat}g`;

  const ingUl = document.getElementById('recipe-ingredients-ul');
  ingUl.innerHTML = '';
  meal.ingredients.forEach(i => {
    const li = document.createElement('li');
    li.textContent = i;
    ingUl.appendChild(li);
  });

  const stepsOl = document.getElementById('recipe-steps-ol');
  stepsOl.innerHTML = '';
  meal.instructions.forEach(s => {
    const li = document.createElement('li');
    li.textContent = s;
    stepsOl.appendChild(li);
  });

  document.getElementById('recipe-modal').classList.remove('hidden');
}

function closeRecipeModal() {
  document.getElementById('recipe-modal').classList.add('hidden');
}

// Substitutions side panel lookups
let substitutionTargetMeal = 'all'; // breakfast, lunch, dinner, or all
let substitutionTargetIngredient = '';

function openSubDrawer(mealKey, meal = null, directIngredient = null) {
  substitutionTargetMeal = mealKey;
  const select = document.getElementById('sub-ingredient-selector');
  select.innerHTML = '';

  if (directIngredient) {
    // Swap button clicked on grocery list directly
    substitutionTargetIngredient = directIngredient;
    const option = document.createElement('option');
    option.value = directIngredient.toLowerCase();
    option.textContent = directIngredient;
    select.appendChild(option);
    loadSubstitutionOptions(directIngredient);
  } else if (meal) {
    // Swap button clicked on a meal card
    meal.ingredients.forEach(ing => {
      // Extract main noun/ingredient from detailed instruction strings
      const cleaned = ing.replace(/^[\d\/\.\s\w]+(tbsp|tsp|cup|can|bunch|strip|slices|g|cloves|wedge|scoop)?/g, '').trim().toLowerCase();
      const option = document.createElement('option');
      option.value = cleaned;
      option.textContent = ing;
      select.appendChild(option);
    });

    if (meal.ingredients.length > 0) {
      const firstIng = select.value;
      loadSubstitutionOptions(firstIng);
    }
  }

  document.getElementById('sub-drawer').classList.remove('hidden');
}

function closeSubDrawer() {
  document.getElementById('sub-drawer').classList.add('hidden');
}

// Retrieve substitution alternatives from server
async function loadSubstitutionOptions(ingredient) {
  const container = document.getElementById('sub-options-list');
  container.innerHTML = `<div class="chef-spinner mt-2"><i class="fa-solid fa-spinner fa-spin text-indigo"></i></div>`;

  // Search keyword (extract single main word to search e.g. "milk" from "whole milk")
  let searchWord = ingredient;
  const nouns = ["milk", "chicken", "beef", "egg", "butter", "soy sauce", "pasta", "rice", "flour", "oil"];
  for (let n of nouns) {
    if (ingredient.toLowerCase().includes(n)) {
      searchWord = n;
      break;
    }
  }

  try {
    const res = await fetch(`/api/meals/substitutions?query=${searchWord}`);
    if (res.ok) {
      const subs = await res.json();
      container.innerHTML = '';

      if (subs.length === 0 || !subs[0].options || subs[0].options.length === 0) {
        container.innerHTML = `<p class="no-options-warning">No standard substitution matches found for "${ingredient}".</p>`;
        return;
      }

      // Display options list
      subs[0].options.forEach(opt => {
        const card = document.createElement('div');
        card.className = 'sub-option-card';

        const calSign = opt.macroImpact.calories >= 0 ? '+' : '';
        const pSign = opt.macroImpact.protein >= 0 ? '+' : '';
        const cSign = opt.macroImpact.carbs >= 0 ? '+' : '';
        const fSign = opt.macroImpact.fat >= 0 ? '+' : '';

        card.innerHTML = `
          <div class="sub-option-header">
            <span class="sub-option-title">${opt.replaceWith}</span>
            <span class="sub-option-diet-badge">${opt.dietType}</span>
          </div>
          <p class="sub-option-notes">${opt.notes || 'Perfect fit replacement.'}</p>
          <div class="sub-option-impacts">
            <span>Cal: <b class="${opt.macroImpact.calories <= 0 ? 'impact-green' : 'impact-red'}">${calSign}${opt.macroImpact.calories}</b></span>
            <span>Prot: <b>${pSign}${opt.macroImpact.protein}g</b></span>
            <span>Carbs: <b>${cSign}${opt.macroImpact.carbs}g</b></span>
            <span>Fat: <b>${fSign}${opt.macroImpact.fat}g</b></span>
          </div>
          <button type="button" class="btn-primary btn-sm btn-apply-sub" onclick="applySubstitution('${subs[0].ingredientName}', '${opt.replaceWith}')">
            Swap to ${opt.replaceWith}
          </button>
        `;
        container.appendChild(card);
      });

    } else {
      container.innerHTML = '<p class="no-options-warning">Failed to load substitutions from database.</p>';
    }
  } catch (err) {
    console.error(err);
    container.innerHTML = '<p class="no-options-warning">Error loading substitutions.</p>';
  }
}

// Call API to execute swapping in database
async function applySubstitution(toSwap, replaceWith) {
  showLoader("Swapping ingredients and recalibrating nutrition counters...");
  closeSubDrawer();

  try {
    const res = await fetch('/api/meals/active/substitute', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ingredientToSwap: toSwap,
        replaceWith: replaceWith,
        mealKey: substitutionTargetMeal
      })
    });

    if (res.ok) {
      activePlan = await res.json();
      renderDashboard();
    } else {
      alert("Error applying substitution.");
    }
  } catch (err) {
    console.error(err);
    alert("Connection error: Could not save substitution.");
  } finally {
    hideLoader();
  }
}
