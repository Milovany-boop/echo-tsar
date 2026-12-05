const firebaseConfig = {
  apiKey: "AIzaSyBLgk7_l1DXJDU8I0eeHoX5QL2xMZkDpkU",
  authDomain: "echo-tsar-be5f0.firebaseapp.com",
  projectId: "echo-tsar-be5f0",
  storageBucket: "echo-tsar-be5f0.firebasestorage.app",
  messagingSenderId: "92350702451",
  appId: "1:92350702451:web:7f1d5dc2897e684e2c5b06"
};

// ==========================================
// СПИСОК EMAIL АДМИНИСТРАТОРОВ
const ADMIN_EMAILS = [
  "alkir.nsk@gmail.com",
  "moldovanov.matveyka@gmail.com",
  "leratumaykina08@mail.ru"
];
// ==========================================

firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
const app = document.getElementById("app");

let currentUser = null, userProfile = null;
let isAdmin = false;
let taskStartTime = 0, hintsUsedInTask = 0, hallErrors = 0, hallHints = 0, openedPaintings = 0, soundOn = true;
let currentTaskCtx = null;
let currentAdminTab = "tasks";
let isPreviewMode = false; // режим предпросмотра для админа

// --- Утилиты ---
function esc(s) { return String(s ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch])); }
function render(html) { app.innerHTML = html; }

function shuffle(array) {
  let currentIndex = array.length, randomIndex;
  while (currentIndex != 0) {
    randomIndex = Math.floor(Math.random() * currentIndex);
    currentIndex--;
    [array[currentIndex], array[randomIndex]] = [array[randomIndex], array[currentIndex]];
  }
  return array;
}

const AudioContext = window.AudioContext || window.webkitAudioContext;
let actx;
function playSound(type) {
  if (!soundOn) return;
  if (!actx) actx = new AudioContext();
  const osc = actx.createOscillator(), gain = actx.createGain();
  osc.connect(gain); gain.connect(actx.destination);
  if (type === 'success') { osc.frequency.value = 880; gain.gain.value = 0.1; }
  if (type === 'error') { osc.frequency.value = 150; gain.gain.value = 0.1; }
  if (type === 'unlock') { osc.frequency.value = 1200; gain.gain.value = 0.1; }
  osc.start(); osc.stop(actx.currentTime + 0.15);
}

function showToast(msg, type = "success") {
  let c = document.getElementById("toast-container");
  if (!c) { c = document.createElement("div"); c.id = "toast-container"; c.className = "toast-container"; document.body.appendChild(c); }
  const t = document.createElement("div");
  t.className = `toast ${type}`; t.textContent = msg; c.appendChild(t);
  setTimeout(() => t.classList.add("show"), 10);
  setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, 3000);
}

function openModal(title, content) {
  document.getElementById("global-modal")?.remove();
  document.body.insertAdjacentHTML("beforeend", `
    <div class="modal-overlay" id="global-modal">
      <div class="modal-content">
        <div class="modal-header"><h3>${esc(title)}</h3><button class="close-btn" onclick="document.getElementById('global-modal')?.remove()">✕</button></div>
        <div class="modal-body">${content}</div>
      </div>
    </div>
  `);
}

// --- Загрузка кастомных настроек из Firebase (подсказки + баллы) ---
async function loadCustomSettings() {
  try {
    const hintsDoc = await db.collection("config").doc("hints").get();
    if (hintsDoc.exists) {
      const savedHints = hintsDoc.data();
      GAME_DATA.halls.forEach(hall => {
        hall.tasks.forEach(task => {
          if (savedHints[task.id]) task.hints = savedHints[task.id];
        });
      });
    }

    const pointsDoc = await db.collection("config").doc("points").get();
    if (pointsDoc.exists) {
      const savedPoints = pointsDoc.data();
      GAME_DATA.halls.forEach(hall => {
        hall.tasks.forEach(task => {
          if (savedPoints[task.id] !== undefined) task.points = Number(savedPoints[task.id]);
        });
      });
    }
  } catch (err) {
    console.error("Не удалось загрузить настройки:", err);
  }
}

// --- Лайтбокс ---
function openLightbox(pId) {
  const meta = PAINTINGS_META[pId] || { author: "Неизвестен", title: "Картина", year: "" };
  openedPaintings++;
  if (openedPaintings === 10) unlockAchievement("art-critic");
  openModal(meta.title, `
    <img src="public/images/paintings/${pId}.jpg" style="width:100%; border-radius:8px; margin-bottom:15px;">
    <p style="color:var(--gold);"><b>Автор:</b> ${esc(meta.author)}</p>
    <p style="color:var(--muted);"><b>Год:</b> ${esc(meta.year)}</p>
  `);
}

// --- Firebase ---
async function loadProfile(uid) {
  const doc = await db.collection("users").doc(uid).get();
  if (doc.exists) {
    userProfile = doc.data();

    if (!userProfile.completedTasks || !Array.isArray(userProfile.completedTasks)) userProfile.completedTasks = [];
    if (!userProfile.unlockedHalls || !Array.isArray(userProfile.unlockedHalls)) userProfile.unlockedHalls = ["hall-1"];
    if (!userProfile.achievements || !Array.isArray(userProfile.achievements)) userProfile.achievements = [];
    if (!userProfile.stars || typeof userProfile.stars !== 'object') userProfile.stars = {};

    if (typeof userProfile.score !== 'number' || isNaN(userProfile.score)) userProfile.score = 0;
    if (typeof userProfile.maxScore !== 'number' || isNaN(userProfile.maxScore)) userProfile.maxScore = 0;
    if (userProfile.score > userProfile.maxScore) userProfile.maxScore = userProfile.score;
  } else {
    userProfile = { displayName: "Игрок", score: 0, maxScore: 0, completedTasks: [], unlockedHalls: ["hall-1"], achievements: [], stars: {} };
  }

  isAdmin = (currentUser && ADMIN_EMAILS.includes(currentUser.email));

  await loadCustomSettings();

  const today = new Date().setHours(0,0,0,0);
  const lastLogin = userProfile.lastLogin || 0;
  if (lastLogin < today) {
    const oneDay = 86400000;
    if (lastLogin === today - oneDay) {
        userProfile.streak = (Number(userProfile.streak) || 1) + 1;
    } else {
        userProfile.streak = 1;
    }

    userProfile.lastLogin = today;
    if (userProfile.streak > 1) showToast(`🔥 Серия: ${userProfile.streak} дней! Бонус +${userProfile.streak * 10}`, "success");

    const bonus = (Number(userProfile.streak) || 1) * 10;
    userProfile.score += bonus;
    if (userProfile.score > userProfile.maxScore) userProfile.maxScore = userProfile.score;

    await updateFirestore();
  }
  updateNav();
}

async function updateFirestore() {
  if (!currentUser || !userProfile) return;

  userProfile.score = Number(userProfile.score) || 0;
  userProfile.maxScore = Number(userProfile.maxScore) || 0;
  if (userProfile.score > userProfile.maxScore) {
      userProfile.maxScore = userProfile.score;
  }

  await db.collection("users").doc(currentUser.uid).set(userProfile, { merge: true });
  await db.collection("scores").doc(currentUser.uid).set({
      displayName: userProfile.displayName,
      score: userProfile.maxScore
  }, { merge: true });

  updateNav();
}

function updateNav() {
  const scoreEl = document.getElementById("nav-score");
  const userEl = document.getElementById("nav-user");
  if (scoreEl) scoreEl.textContent = userProfile ? (Number(userProfile.score) || 0) : 0;
  if (userEl) userEl.textContent = userProfile ? userProfile.displayName : "";
}

function navHtml(active) {
  return `<nav class="nav"><div class="nav-inner">
    <button class="brand" data-nav="start">⚜ Эхо царя</button>
    <div class="nav-links">
      <button class="nav-link ${active==="gallery"?"active":""}" data-nav="gallery">Галерея</button>
      <button class="nav-link ${active==="archive"?"active":""}" data-nav="archive">Архив</button>
      <button class="nav-link ${active==="profile"?"active":""}" data-nav="profile">Профиль</button>
      <button class="nav-link ${active==="leaderboard"?"active":""}" data-nav="leaderboard">Рекорды</button>

      ${isAdmin ? `<button class="nav-link ${active==="admin"?"active":""}" style="color:#e07a5f; border-color:#e07a5f;" data-nav="admin">⚙️ Админка</button>` : ""}

    </div>
    <div class="nav-actions">
      <button class="icon-btn" id="sound-btn">${soundOn?'🔊':'🔇'}</button>
      <span class="score-badge" id="nav-score">0</span>
      <span class="user-chip" id="nav-user"></span>
      <button class="icon-btn" id="logout-btn">⎋</button>
    </div>
  </div></nav>`;
}

function attachNav() {
  document.querySelectorAll("[data-nav]").forEach(b => b.onclick = () => {
    if (b.dataset.nav === "start") showStart();
    if (b.dataset.nav === "gallery") showGallery();
    if (b.dataset.nav === "archive") showArchive();
    if (b.dataset.nav === "leaderboard") showLeaderboard();
    if (b.dataset.nav === "profile") showProfile();
    if (b.dataset.nav === "admin") showAdminPanel();
  });
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) logoutBtn.onclick = () => auth.signOut();

  const soundBtn = document.getElementById("sound-btn");
  if (soundBtn) soundBtn.onclick = (e) => { soundOn = !soundOn; e.target.textContent = soundOn?'🔊':'🔇'; };

  updateNav();
}

// --- Достижения ---
async function unlockAchievement(id) {
  if (!userProfile.achievements.includes(id)) {
    userProfile.achievements.push(id);
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (a) showToast(`🏆 Достижение: ${a.title}`, "success");
    await updateFirestore();
  }
}

// --- Авторизация ---
function showAuth(mode = "login") {
  const isLogin = mode === "login";
  render(`<div class="auth-screen"><div class="auth-card">
    <h1>${isLogin ? "Вход" : "Регистрация"}</h1>
    <form id="auth-form">
      ${!isLogin ? '<input type="text" id="reg-name" placeholder="Имя" required />' : ""}
      <input type="email" id="auth-email" placeholder="Email" required />
      <input type="password" id="auth-pass" placeholder="Пароль" required minlength="6" />
      <button type="submit" class="btn-solid">${isLogin ? "Войти" : "Создать"}</button>
    </form>
    <div style="text-align:center;margin-top:15px;"><button id="switch-mode" style="color:var(--gold);text-decoration:underline;">${isLogin ? 'Регистрация' : 'Вход'}</button></div>
  </div></div>`);
  document.getElementById("switch-mode").onclick = () => showAuth(isLogin ? "register" : "login");
  document.getElementById("auth-form").onsubmit = async (e) => {
    e.preventDefault();
    const email = document.getElementById("auth-email").value;
    const pass = document.getElementById("auth-pass").value;
    try {
      if (isLogin) await auth.signInWithEmailAndPassword(email, pass);
      else {
        const name = document.getElementById("reg-name").value;
        const cred = await auth.createUserWithEmailAndPassword(email, pass);
        await db.collection("users").doc(cred.user.uid).set({ displayName: name, score: 0, maxScore: 0, completedTasks: [], unlockedHalls: ["hall-1"], achievements: [], stars: {} });
      }
    } catch (err) { showToast(err.message, "error"); }
  };
}

// --- Главный экран (с фоновым изображением p-01) ---
function showStart() {
  render(`${navHtml("start")}<main>
    <div class="start-screen" style="
      background:
        linear-gradient(135deg, rgba(17,16,15,0.88) 0%, rgba(17,16,15,0.55) 50%, rgba(17,16,15,0.88) 100%),
        url('public/images/paintings/p-01.jpg') center center / cover no-repeat fixed;
      min-height: calc(100vh - 70px);
      display: flex;
      align-items: center;
      justify-content: center;
    ">
      <div class="start-content" style="
        text-align: center;
        padding: 50px 40px;
        background: rgba(17,16,15,0.65);
        border: 1px solid rgba(176,138,85,0.35);
        border-radius: 18px;
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
        box-shadow: 0 20px 60px rgba(0,0,0,0.7);
        max-width: 520px;
      ">
        <div class="start-logo">
          <h1 style="text-shadow: 0 4px 24px rgba(0,0,0,0.9);">Эхо царя</h1>
        </div>
        <p style="color:var(--text); opacity: 0.85; margin:20px 0 40px; text-shadow: 0 2px 8px rgba(0,0,0,0.9);">
          Восстановите связи между картинами и текстами.
        </p>
        <button class="btn-solid" style="width:auto;padding:15px 40px;" data-nav="gallery">Войти в галерею</button>
      </div>
    </div>
  </main>`);
  attachNav();
}

function showGallery() {
  const totalTasks = GAME_DATA.halls.reduce((s, h) => s + h.tasks.length, 0);
  const doneTasks = userProfile.completedTasks.length;
  const progress = Math.min(100, Math.round((doneTasks / totalTasks) * 100));

  const hallsHtml = GAME_DATA.halls.map(h => {
    const isUnlocked = userProfile.unlockedHalls.includes(h.id) || isAdmin;
    const stars = userProfile.stars[h.id] || 0;
    return `<div class="hall-card ${isUnlocked?'':'locked'}" ${isUnlocked?`onclick="showHall('${h.id}')"`:''}>
      <img src="${h.preview}" onerror="this.style.display='none'">
      <div class="hall-card-info" style="flex:1;">
        <h3>${h.title}</h3>
        <p class="muted">Заданий: ${h.tasks.length}</p>
        <div class="stars">${'★'.repeat(stars)}${'☆'.repeat(3-stars)}</div>
      </div>
    </div>`;
  }).join("");

  render(`${navHtml("gallery")}<main><div class="container">
    <h2 style="font-family:var(--font-d);font-size:2rem;margin-bottom:10px;">Залы галереи</h2>
    <p style="color:var(--muted);margin-bottom:5px;">Общий прогресс: ${progress}%</p>
    <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
    <div style="margin-top:30px;">${hallsHtml}</div>
  </div></main>`);
  attachNav();
}

// ==========================================
// ПАНЕЛЬ ПРЕПОДАВАТЕЛЯ
// ==========================================
function showAdminPanel() {
  if (!isAdmin) {
    showToast("У вас нет доступа", "error");
    return showStart();
  }

  const tabsHtml = `
    <div style="display: flex; gap: 10px; margin-bottom: 20px; border-bottom: 1px solid rgba(176,138,85,.3); padding-bottom: 10px;">
      <button class="btn-ghost" style="${currentAdminTab === 'tasks' ? 'border-color: var(--gold); color: var(--gold);' : ''}" onclick="switchAdminTab('tasks')">📋 Задания и ответы</button>
      <button class="btn-ghost" style="${currentAdminTab === 'hints' ? 'border-color: var(--gold); color: var(--gold);' : ''}" onclick="switchAdminTab('hints')">💡 Редактирование подсказок</button>
    </div>
  `;

  let contentHtml = "";

  // Вкладка 1: Задания и ответы
  if (currentAdminTab === "tasks") {
    contentHtml = `
      <p style="color: var(--muted); margin-bottom: 20px;">Вы можете изменить количество баллов (нажмите «Сохранить баллы» внизу) и открыть любое задание в режиме предпросмотра.</p>
      <button class="btn-solid" style="margin-bottom: 20px; background: #4CAF50;" onclick="saveAdminPoints()">💾 Сохранить баллы</button>
    `;

    contentHtml += GAME_DATA.halls.map(hall => {
      const tasksHtml = hall.tasks.map(task => {
        let answerDetails = "";
        if (task.type === "read-quiz") answerDetails = `<b>Ответ:</b> ${esc(task.answer)}`;
        else if (task.type === "author-quiz") answerDetails = `<b>Ответ:</b> ${esc(task.options[task.correct])}`;
        else if (task.type === "quote-quiz") answerDetails = `<b>Ответ:</b> ${esc(task.options[task.correct])}`;
        else if (task.type === "audio-quiz") answerDetails = `<b>Ответ:</b> ${esc(task.options[task.correct])}`;
        else if (task.type === "wordle") answerDetails = `<b>Слово:</b> ${esc(task.word)}`;
        else if (task.type === "code-lock") answerDetails = `<b>Правильно:</b> Картины с Салосом (p-20, p-21, p-23)`;
        else if (task.type === "timeline") answerDetails = `<b>Порядок:</b> ${task.events.join(" → ")}`;
        else if (task.type === "crossword") {
          answerDetails = `<div style="font-size: 0.85rem; line-height: 1.4;">` + CROSSWORD.words.map(w => `<b>${w.n}.</b> ${w.word} <span style="color:var(--muted)">(${esc(w.clue)})</span>`).join("<br>") + `</div>`;
        }
        else if (task.type === "multi-quiz") {
          answerDetails = `<div style="font-size: 0.85rem; line-height: 1.4;">` + task.questions.map((q, i) => `<b>В${i+1}:</b> ${esc(q.q)} <br><span style="color:var(--gold)">Ответ: ${esc(q.opts[q.a])}</span>`).join("<br><br>") + `</div>`;
        }
        else if (task.type === "sorting") answerDetails = `<b>Категории:</b> Художественный образ, Литературный источник, Исторический контекст`;
        else if (task.type === "puzzle") {
          const imgFile = `public/images/paintings/${esc(task.image)}.jpg`;
          answerDetails = `<b>Соберите картину:</b> <code style="color:#e07a5f;">${esc(task.image)}</code><br>
            <img src="${imgFile}"
              style="max-width:140px;max-height:100px;object-fit:cover;border-radius:6px;margin-top:6px;border:1px solid var(--gold);"
              onerror="this.style.display='none'">`;
        }
        // ===== НОВЫЙ ОТВЕТ ДЛЯ FIND-DETAIL С КРУЖКОМ =====
        else if (task.type === "find-detail") {
          answerDetails = `<b>Найдите:</b> ${esc(task.hintText)}<br>
            <div style="position: relative; display: inline-block; margin-top: 6px; border: 1px solid var(--gold); border-radius: 6px; overflow: hidden;">
              <img src="public/images/paintings/${esc(task.image)}.jpg" style="max-width: 180px; display: block;" onerror="this.style.display='none'">
              <div style="position: absolute; left: ${task.coords.x}%; top: ${task.coords.y}%; width: ${task.radius}%; height: ${task.radius}%; border: 2px solid #ff3b3b; border-radius: 50%; background: rgba(255, 59, 59, 0.4); transform: translate(-50%, -50%); pointer-events: none;"></div>
            </div>`;
        }
        else if (task.type === "memo") answerDetails = `<b>Игра «Мемори»</b> — собрать пары картин`;
        else if (task.type === "match") answerDetails = `<b>Сопоставить картины с названиями</b>`;
        else if (task.type === "fill-blanks") answerDetails = `<b>Пропуски:</b> «царь», «тиран»`;

        return `
          <tr style="border-bottom: 1px solid rgba(176,138,85,.2);">
            <td style="padding: 10px; font-weight: bold; color: var(--gold); width: 25%;">${esc(task.title)}</td>
            <td style="padding: 10px; width: 12%;">
              <input type="number" class="admin-points-input" data-taskid="${task.id}" value="${task.points}"
                style="width: 80px; padding: 5px; background: #111; color: var(--gold); border: 1px solid rgba(176,138,85,.5); border-radius: 5px; text-align: center;">
            </td>
            <td style="padding: 10px; font-size: 0.9rem; width: 48%;">${answerDetails}</td>
            <td style="padding: 10px; text-align: center; width: 15%;">
              <button class="btn-ghost" style="font-size: 0.8rem; padding: 6px 12px; white-space: nowrap; border-color: var(--gold); color: var(--gold);"
                onclick="previewTask('${task.id}')">👁 Открыть</button>
            </td>
          </tr>
        `;
      }).join("");

      return `
        <div style="margin-bottom: 40px; background: var(--panel); border-radius: 12px; overflow: hidden; border: 1px solid rgba(176,138,85,.3);">
          <div style="background: #1a1714; padding: 15px 20px; border-bottom: 1px solid rgba(176,138,85,.3);">
            <h3 style="color: var(--gold); font-family: var(--font-d); margin: 0;">${esc(hall.title)}</h3>
          </div>
          <table style="width: 100%; border-collapse: collapse; text-align: left;">
            <thead>
              <tr style="background: rgba(0,0,0,0.2); font-size: 0.85rem; color: var(--muted);">
                <th style="padding: 10px;">Название задания</th>
                <th style="padding: 10px;">Баллы (ред.)</th>
                <th style="padding: 10px;">Правильный ответ / Суть</th>
                <th style="padding: 10px; text-align: center;">Действие</th>
              </tr>
            </thead>
            <tbody>${tasksHtml}</tbody>
          </table>
        </div>
      `;
    }).join("");

    contentHtml += `<button class="btn-solid" style="background: #4CAF50;" onclick="saveAdminPoints()">💾 Сохранить баллы</button>`;
  }

  // Вкладка 2: Редактирование подсказок
  if (currentAdminTab === "hints") {
    contentHtml = `
      <p style="color: var(--muted); margin-bottom: 20px;">Изменяйте тексты подсказок. Пустое поле означает, что подсказка не показывается.</p>
      <button class="btn-solid" style="margin-bottom: 20px; background: #4CAF50;" onclick="saveAdminHints()">💾 Сохранить подсказки</button>
    `;

    contentHtml += GAME_DATA.halls.map(hall => {
      const tasksHtml = hall.tasks.map(task => {
        let hintsInputs = "";
        for (let i = 0; i < 3; i++) {
          const val = task.hints[i] ? esc(task.hints[i]) : "";
          hintsInputs += `
            <div style="margin-bottom: 8px; display: flex; gap: 10px; align-items: center;">
              <span style="font-size: 0.8rem; color: var(--muted); width: 80px;">Уровень ${i+1}:</span>
              <input type="text" class="admin-hint-input" data-taskid="${task.id}" data-level="${i}" value="${val}"
                style="flex: 1; padding: 8px; background: #111; color: var(--text); border: 1px solid rgba(176,138,85,.5); border-radius: 5px;">
            </div>
          `;
        }

        return `
          <div style="background: #1a1714; border-radius: 8px; padding: 15px; margin-bottom: 15px; border-left: 3px solid var(--gold);">
            <h4 style="color: var(--gold); margin-bottom: 10px; font-size: 1.1rem;">${esc(task.title)} <span style="font-size: 0.8rem; color: var(--muted); font-weight: normal;">(${task.id})</span></h4>
            ${hintsInputs}
          </div>
        `;
      }).join("");

      return `
        <div style="margin-bottom: 40px;">
          <h3 style="color: var(--text); font-family: var(--font-d); font-size: 1.5rem; margin-bottom: 15px;">${esc(hall.title)}</h3>
          ${tasksHtml}
        </div>
      `;
    }).join("");

    contentHtml += `<button class="btn-solid" style="background: #4CAF50;" onclick="saveAdminHints()">💾 Сохранить подсказки</button>`;
  }

  render(`
    ${navHtml("admin")}
    <main><div class="container" style="padding-top: 40px; padding-bottom: 60px;">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
        <h2 style="font-family: var(--font-d); font-size: 2.2rem; color: var(--text); margin: 0;">Панель преподавателя</h2>
        <button class="btn-solid" style="width: auto; padding: 10px 20px; background: var(--gold); color: #000;" onclick="showGallery()">🎮 В игру</button>
      </div>

      ${tabsHtml}
      ${contentHtml}

    </div></main>
  `);
  attachNav();
}

window.switchAdminTab = (tab) => {
  currentAdminTab = tab;
  showAdminPanel();
};

window.saveAdminPoints = async () => {
  const newPoints = {};
  document.querySelectorAll(".admin-points-input").forEach(input => {
    newPoints[input.dataset.taskid] = Number(input.value) || 0;
  });

  try {
    await db.collection("config").doc("points").set(newPoints);
    showToast("Баллы успешно сохранены!", "success");

    GAME_DATA.halls.forEach(hall => {
      hall.tasks.forEach(task => {
        if (newPoints[task.id] !== undefined) task.points = newPoints[task.id];
      });
    });
  } catch (err) {
    showToast("Ошибка сохранения баллов: " + err.message, "error");
  }
};

window.saveAdminHints = async () => {
  const newHints = {};
  document.querySelectorAll(".admin-hint-input").forEach(input => {
    const taskId = input.dataset.taskid;
    const level = parseInt(input.dataset.level);
    if (!newHints[taskId]) newHints[taskId] = [];
    newHints[taskId][level] = input.value.trim();
  });

  for (let taskId in newHints) {
    newHints[taskId] = newHints[taskId].filter(h => h !== "" && h !== undefined);
  }

  try {
    await db.collection("config").doc("hints").set(newHints);
    showToast("Подсказки успешно сохранены!", "success");

    GAME_DATA.halls.forEach(hall => {
      hall.tasks.forEach(task => {
        if (newHints[task.id]) task.hints = newHints[task.id];
        else task.hints = [];
      });
    });
  } catch (err) {
    showToast("Ошибка сохранения подсказок: " + err.message, "error");
  }
};

// ==========================================
// ПРЕДПРОСМОТР ЗАДАНИЯ
// ==========================================
window.previewTask = (taskId) => {
  let task = null, hallId = null;
  for (const hall of GAME_DATA.halls) {
    const t = hall.tasks.find(x => x.id === taskId);
    if (t) { task = t; hallId = hall.id; break; }
  }
  if (!task) { showToast("Задание не найдено", "error"); return; }

  isPreviewMode = true;
  currentTaskCtx = { task, hallId };
  taskStartTime = Date.now();

  let content = `<div style="background: rgba(255,193,7,0.15); border: 1px solid #ffc107; border-radius: 8px; padding: 10px; margin-bottom: 15px; text-align: center; color: #ffc107; font-weight: bold; font-size: 0.9rem;">
    👁 РЕЖИМ ПРЕДПРОСМОТРА — баллы не засчитываются, штрафы не снимаются
  </div>`;

  content += renderGameMechanic(task);

  let hintsHtml = `<div style="margin-top:20px;padding:10px;border:1px dashed var(--gold);border-radius:8px;"><h4 style="color:var(--gold);margin-bottom:5px;">Подсказки</h4>`;
  if (!task.hints || task.hints.length === 0) {
    hintsHtml += `<p style="font-size: 0.8rem; color: var(--muted);">Для этого задания подсказок нет.</p>`;
  } else {
    const costs = [10, 20, 30];
    task.hints.forEach((h, i) => {
      if (h) {
        hintsHtml += `<button class="btn-ghost" style="width:100%;margin-bottom:5px;font-size:0.8rem;" onclick="buyHint(this, '${esc(h)}', ${costs[i] || 10})">Уровень ${i+1} (предпросмотр)</button>`;
      }
    });
  }
  hintsHtml += `</div>`;

  openModal(`👁 Предпросмотр: ${task.title}`, content + hintsHtml);

  if (task.type === 'crossword') setupCrossword();
};

function showArchive() {
  const docsHtml = ARCHIVE_DOCS.map(d => {
    const type = d.file.split('.').pop().toUpperCase();
    return `
      <a class="archive-card" href="${d.file}" target="_blank">
        <div class="archive-card-title">${esc(d.label)}</div>
        <div class="archive-card-type">Формат: ${type}</div>
      </a>
    `;
  }).join("");

  render(`
    ${navHtml("archive")}
    <main><div class="container archive-container">
      <h2 class="archive-title">Архивный фонд</h2>
      <p class="archive-desc">Дополнительные материалы, ноты и документы вне обязательной партии.</p>

      <div class="archive-grid">${docsHtml}</div>

      <div class="archive-media">
        <div>
          <h3 class="archive-section-title">Портрет А. Г. Рубинштейна</h3>
          <img src="public/images/portraits/Portret.jpg" class="archive-portrait" onerror="this.style.display='none'">
        </div>
        <div>
          <h3 class="archive-section-title">Видеофрагменты</h3>
          <p class="archive-video-label">Рубинштейн — Иван Грозный</p>
          <video controls preload="metadata" src="public/video/Rubenshtein.mp4" class="archive-video"></video>
          <p class="archive-video-label">Опричник — Чайковский</p>
          <video controls preload="metadata" src="public/video/Oprichniki.mp4" class="archive-video"></video>
        </div>
      </div>
    </div></main>
  `);
  attachNav();
}

async function showLeaderboard() {
  render(`${navHtml("leaderboard")}<main><div class="container"><h2>Таблица рекордов</h2><div id="board" style="margin-top:20px;">Загрузка...</div></div></main>`);
  attachNav();
  const snap = await db.collection("scores").orderBy("score", "desc").limit(20).get();
  const rows = snap.docs.map((d, i) => {
    const me = currentUser && d.id === currentUser.uid;
    const medal = i===0?'🥇':i===1?'🥈':i===2?'🥉':`${i+1}.`;
    const score = Number(d.data().score) || 0;
    return `<tr style="${me?'color:var(--gold);font-weight:bold;':''}"><td style="padding:10px;">${medal}</td><td>${esc(d.data().displayName)}</td><td>${score}</td></tr>`;
  }).join("");
  document.getElementById("board").innerHTML = `<table style="width:100%;text-align:left;"><tr style="border-bottom:1px solid var(--gold);"><th>Место</th><th>Игрок</th><th>Рекорд</th></tr>${rows}</table>`;
}

function showProfile() {
  const score = Number(userProfile.score) || 0;
  const maxScore = Number(userProfile.maxScore) || 0;

  const achHtml = ACHIEVEMENTS.map(a => {
    const has = userProfile.achievements.includes(a.id);
    return `<div style="padding:10px;border:1px solid ${has?'var(--gold)':'#333'};border-radius:8px;opacity:${has?1:0.4};text-align:center;">
      <div style="font-size:2rem;">${a.icon}</div>
      <div style="color:var(--gold);font-weight:bold;font-size:0.9rem;">${a.title}</div>
      <div style="font-size:0.7rem;color:var(--muted);">${a.desc}</div>
    </div>`;
  }).join("");

  render(`${navHtml("profile")}<main><div class="container">
    <h2>Профиль игрока</h2>
    <div style="background:var(--panel);padding:20px;border-radius:10px;margin:20px 0;">
      <h3 style="color:var(--gold);font-size:1.5rem;">${esc(userProfile.displayName)}</h3>
      <p>Текущие баллы: <b>${score}</b></p>
      <p>Личный рекорд: <b>${maxScore}</b> 🏆</p>
      <p>Серия входов: <b>${userProfile.streak || 1} дн.</b> 🔥</p>

      <button class="btn-ghost" style="margin-top:15px; border-color:#7D2525; color:#e07a5f;" onclick="resetProgress()">Сбросить текущий прогресс</button>
    </div>
    <h3>Достижения</h3>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:10px;margin-top:10px;">${achHtml}</div>
  </div></main>`);
  attachNav();
}

window.resetProgress = async () => {
  if (confirm("Вы уверены, что хотите начать игру заново? Текущие баллы сгорят, но ваш РЕКОРД останется в таблице лидеров.")) {
    userProfile.completedTasks = [];
    userProfile.score = 0;
    userProfile.stars = {};
    userProfile.unlockedHalls = ["hall-1"];
    userProfile.achievements = [];
    await updateFirestore();
    location.reload();
  }
};

// --- Зал ---
function showHall(hallId) {
  const hall = GAME_DATA.halls.find(h => h.id === hallId);
  if (!hall) return;

  const wallHtml = hall.paintings.map(pId => {
    const pMeta = PAINTINGS_META[pId] || { title: "Картина" };
    return `<div class="frame" onclick="openLightbox('${pId}')">
      <img class="frame-img" src="public/images/paintings/${pId}.jpg" onerror="this.src=''">
      <div style="padding:5px;font-size:0.7rem;text-align:center;color:var(--muted);">${esc(pMeta.title)}</div>
    </div>`;
  }).join("");

  const tasksHtml = hall.tasks.map(t => {
    const isDone = userProfile.completedTasks.includes(t.id);
    return `<div class="task-card">
      <b>${esc(t.title)}</b>
      ${isDone ? '<span style="color:#4CAF50;margin-left:auto;">✔ Выполнено</span>' :
      `<button class="btn-ghost" style="margin-left:auto" onclick="startTask('${t.id}', '${hallId}')">Начать</button>`}
    </div>`;
  }).join("");

  const isHallDone = hall.tasks.every(t => userProfile.completedTasks.includes(t.id));
  const nextIdx = GAME_DATA.halls.findIndex(h => h.id === hallId) + 1;
  const nextHall = GAME_DATA.halls[nextIdx];

  let footer = "";
  if (isHallDone && nextHall) footer = `<button class="btn-solid" style="margin-top:20px;" onclick="showHall('${nextHall.id}')">Следующий зал →</button>`;
  if (isHallDone && !nextHall) footer = `<button class="btn-solid" style="margin-top:20px;background:var(--gold);color:#000;" onclick="showFinalScreen()">Посмотреть итоги 👑</button>`;

  render(`${navHtml("gallery")}<main><div class="container">
    <button class="btn-ghost" onclick="showGallery()" style="margin-bottom:20px;">← Назад</button>
    <h2>${esc(hall.title)}</h2>
    <div class="wall" style="max-height:400px;overflow-y:auto;">${wallHtml}</div>
    <h3>Задания</h3>
    ${tasksHtml}
    ${footer}
  </div></main>`);
  attachNav();
  hallErrors = 0;
  hallHints = 0;
}

// --- Запуск задания ---
function startTask(taskId, hallId) {
  isPreviewMode = false; // выходим из предпросмотра при обычном старте
  const hall = GAME_DATA.halls.find(h => h.id === hallId);
  const task = hall.tasks.find(t => t.id === taskId);
  taskStartTime = Date.now();
  currentTaskCtx = { task, hallId };

  let content = renderGameMechanic(task);
  let hintsHtml = `<div style="margin-top:20px;padding:10px;border:1px dashed var(--gold);border-radius:8px;"><h4 style="color:var(--gold);margin-bottom:5px;">Подсказки</h4>`;

  if (!task.hints || task.hints.length === 0) {
    hintsHtml += `<p style="font-size: 0.8rem; color: var(--muted);">Для этого задания подсказок нет.</p>`;
  } else {
    const costs = [10, 20, 30];
    task.hints.forEach((h, i) => {
      if (h) {
        hintsHtml += `<button class="btn-ghost" style="width:100%;margin-bottom:5px;font-size:0.8rem;" onclick="buyHint(this, '${esc(h)}', ${costs[i] || 10})">Уровень ${i+1} (-${costs[i] || 10} б.)</button>`;
      }
    });
  }
  hintsHtml += `</div>`;

  openModal(task.title, content + hintsHtml);

  if (task.type === 'crossword') setupCrossword();
}

window.buyHint = (btn, text, cost) => {
  if (isPreviewMode) {
    btn.disabled = true; btn.style.opacity = 0.5;
    const div = document.createElement("div");
    div.style.cssText = "margin-top:5px;padding:5px;background:rgba(176,138,85,0.2);font-size:0.8rem;";
    div.textContent = text;
    btn.after(div);
    return;
  }
  let currentScore = Number(userProfile.score) || 0;
  if (currentScore < cost) { showToast("Мало баллов!", "error"); return; }
  btn.disabled = true; btn.style.opacity = 0.5;
  userProfile.score = Math.max(0, currentScore - cost);
  hallHints++;
  updateFirestore();
  const div = document.createElement("div");
  div.style.cssText = "margin-top:5px;padding:5px;background:rgba(176,138,85,0.2);font-size:0.8rem;";
  div.textContent = text;
  btn.after(div);
};

// --- Завершение задания ---
async function completeTask(customPoints) {
  if (isPreviewMode) {
    playSound('success');
    showToast(`✅ Правильный ответ! (предпросмотр — баллы не начислены)`, "success");
    document.getElementById("global-modal")?.remove();
    return;
  }
  const { task, hallId } = currentTaskCtx;
  if (userProfile.completedTasks.includes(task.id)) return;

  const timeSec = (Date.now() - taskStartTime) / 1000;
  let speedBonus = Math.max(0, Math.floor(50 - timeSec / 2));

  let basePoints = Number(task.points) || 0;
  let finalPoints = basePoints + speedBonus;
  if (isNaN(finalPoints)) finalPoints = 0;

  userProfile.completedTasks.push(task.id);

  let currentScore = Number(userProfile.score) || 0;
  userProfile.score = currentScore + finalPoints;

  if (hallHints === 0 && hallErrors === 0) unlockAchievement("perfect");
  if (timeSec < 180) unlockAchievement("speedrun");
  if (hallId === "hall-1") unlockAchievement("hall-1-done");

  const hall = GAME_DATA.halls.find(h => h.id === hallId);
  const allDone = hall.tasks.every(t => userProfile.completedTasks.includes(t.id));
  if (allDone) {
    let stars = 3;
    if (hallErrors > 2 || hallHints > 1) stars = 2;
    if (hallErrors > 4 || hallHints > 2) stars = 1;
    userProfile.stars[hallId] = Math.max(userProfile.stars[hallId] || 0, stars);

    const nextIdx = GAME_DATA.halls.findIndex(h => h.id === hallId) + 1;
    if (GAME_DATA.halls[nextIdx] && !userProfile.unlockedHalls.includes(GAME_DATA.halls[nextIdx].id)) {
      userProfile.unlockedHalls.push(GAME_DATA.halls[nextIdx].id);
    }
  }

  playSound('success');
  showToast(`Успех! +${finalPoints} б. (вкл. бонус за скорость)`, "success");
  document.getElementById("global-modal")?.remove();
  await updateFirestore();
  showHall(hallId);
}

window.failTask = (msg = "Ошибка!") => {
  if (isPreviewMode) {
    playSound('error');
    showToast(`${msg} (предпросмотр, без штрафа)`, "error");
    return;
  }
  let currentScore = Number(userProfile.score) || 0;
  userProfile.score = Math.max(0, currentScore - 10);
  hallErrors++;
  playSound('error');
  showToast(`${msg} -10 б.`, "error");
  updateFirestore();
};

// --- Игровые механики ---
function renderGameMechanic(task) {
  if (task.type === "memo") {
    const hall = GAME_DATA.halls.find(h => h.tasks.includes(task));
    const uniqueImgs = [...new Set(hall.paintings)];
    const imgs = shuffle(uniqueImgs).slice(0, 8);
    const cards = shuffle([...imgs, ...imgs]);
    let flipped = [], matched = 0;
    const totalPairs = imgs.length;

    setTimeout(() => {
      const grid = document.getElementById("memo-grid");
      if (!grid) return;

      grid.onclick = (e) => {
        const c = e.target.closest(".memo-card");
        if (!c || c.classList.contains("flipped") || flipped.length === 2) return;

        c.classList.add("flipped");
        c.innerHTML = `<img src="public/images/paintings/${c.dataset.src}.jpg"
          onerror="this.style.display='none'; this.parentElement.innerHTML='<span style=\\'font-size:2rem\\;color:var(--gold)\\'>❓</span>';"
          style="width:100%;height:100%;object-fit:cover;">`;

        flipped.push(c);

        if (flipped.length === 2) {
          if (flipped[0].dataset.src === flipped[1].dataset.src) {
            matched++;
            flipped = [];
            if (matched === totalPairs) {
                setTimeout(() => completeTask(), 400);
            }
          } else {
            setTimeout(() => {
              flipped.forEach(x => {
                  x.classList.remove("flipped");
                  x.innerHTML = "?";
              });
              flipped = [];
            }, 800);
          }
        }
      };
    }, 50);

    return `<div class="memo-grid" id="memo-grid">${cards.map(s => `<div class="memo-card" data-src="${s}">?</div>`).join("")}</div>`;
  }

  if (task.type === "match") {
    const hall = GAME_DATA.halls.find(h => h.tasks.includes(task));
    const data = hall.paintings.slice(0, 4).map(pId => ({ id: pId, text: (PAINTINGS_META[pId]||{}).title || "Картина" }));
    const left = [...data].sort(() => 0.5 - Math.random());
    const right = [...data].sort(() => 0.5 - Math.random());
    let sel = null, matched = 0;

    setTimeout(() => {
      document.querySelectorAll(".match-left-item").forEach(el => el.onclick = () => {
        if (el.classList.contains("matched")) return;
        document.querySelectorAll(".match-left-item").forEach(x => x.classList.remove("selected"));
        el.classList.add("selected"); sel = el;
      });
      document.querySelectorAll(".match-right-item").forEach(el => el.onclick = () => {
        if (!sel || el.classList.contains("matched")) return;
        if (sel.dataset.id === el.dataset.id) {
          sel.classList.replace("selected", "matched"); el.classList.add("matched");
          sel = null; matched++;
          if (matched === 4) completeTask();
        } else { el.style.borderColor = "var(--red)"; setTimeout(() => el.style.borderColor = "", 500); failTask(); }
      });
    }, 50);

    return `<p style="margin-bottom:15px;">Выберите картину слева, затем её название справа.</p>
      <div class="match-container">
        <div>${left.map(i => `<div class="match-item match-left-item" data-id="${i.id}"><img src="public/images/paintings/${i.id}.jpg" onerror="this.style.display='none'"></div>`).join("")}</div>
        <div>${right.map(i => `<div class="match-item match-right-item" data-id="${i.id}">${esc(i.text)}</div>`).join("")}</div>
      </div>`;
  }

  // ===== ОБНОВЛЕННЫЙ FIND-DETAIL (НЕВИДИМЫЙ КРУЖОК) =====
  if (task.type === "find-detail") {
    setTimeout(() => {
      document.querySelectorAll(".find-hotspot").forEach(el => el.onclick = () => completeTask());
    }, 50);
    return `<p style="margin-bottom:15px;text-align:center;">${task.hintText}</p>
      <div class="find-detail-container" style="position: relative; display: inline-block; width: 100%;">
        <img src="public/images/paintings/${task.image}.jpg" style="width:100%;border-radius:8px;">
        <div class="find-hotspot" style="position: absolute; left:${task.coords.x}%; top:${task.coords.y}%; width:${task.radius}%; height:${task.radius}%; transform: translate(-50%, -50%); cursor: pointer; opacity: 0;"></div>
      </div>`;
  }

  if (task.type === "read-quiz") {
    setTimeout(() => {
      document.getElementById("btn-read").onclick = () => {
        if (document.getElementById("ans-read").value.trim().toLowerCase() === task.answer) completeTask();
        else failTask();
      };
    }, 50);
    return `<p style="margin-bottom:15px;"><b>${esc(task.question)}</b></p>
      <iframe src="${task.docPath}" width="100%" height="300px" style="background:#fff;border:none;border-radius:8px;margin-bottom:15px;"></iframe>
      <div style="display:flex;gap:10px;"><input id="ans-read" type="text" style="flex:1;padding:10px;background:#111;color:var(--gold);border:1px solid var(--gold);border-radius:5px;"><button id="btn-read" class="btn-solid" style="width:auto;">Ответить</button></div>`;
  }

  if (task.type === "author-quiz") {
    setTimeout(() => {
      document.querySelectorAll(".quiz-opt").forEach((el, idx) => el.onclick = () => {
        if (idx === task.correct) completeTask();
        else failTask("Неверный автор!");
      });
    }, 50);
    return `<img src="public/images/paintings/${task.image}.jpg" style="width:100%;max-height:300px;object-fit:contain;margin-bottom:15px;">
      <p style="text-align:center;margin-bottom:15px;">Кто автор этой картины?</p>
      <div class="quiz-opts">${task.options.map(o => `<div class="quiz-opt">${esc(o)}</div>`).join("")}</div>`;
  }

  if (task.type === "quote-quiz") {
    setTimeout(() => {
      document.querySelectorAll(".quiz-opt").forEach((el, idx) => el.onclick = () => {
        if (idx === task.correct) completeTask();
        else failTask("Неверный персонаж!");
      });
    }, 50);
    return `<p style="font-style:italic;font-size:1.2rem;margin-bottom:20px;text-align:center;">${esc(task.text)}</p>
      <p style="text-align:center;margin-bottom:15px;">Кому принадлежат эти слова?</p>
      <div class="quiz-opts">${task.options.map(o => `<div class="quiz-opt">${esc(o)}</div>`).join("")}</div>`;
  }

  if (task.type === "audio-quiz") {
    setTimeout(() => {
      document.querySelectorAll(".quiz-opt").forEach((el, idx) => el.onclick = () => {
        if (idx === task.correct) completeTask();
        else failTask("Неверная опера!");
      });
    }, 50);
    return `<audio controls src="${task.audioPath}" style="width:100%;margin-bottom:15px;"></audio>
      <p style="text-align:center;margin-bottom:15px;">Что это за опера?</p>
      <div class="quiz-opts">${task.options.map(o => `<div class="quiz-opt">${esc(o)}</div>`).join("")}</div>`;
  }

  if (task.type === "wordle") {
    setTimeout(() => {
      let attempts = 0;
      document.getElementById("btn-guess").onclick = () => {
        const guess = document.getElementById("wordle-input").value.toUpperCase().replace(/[^А-ЯЁ]/g, "");
        if (guess.length !== 5) return showToast("Нужно 5 букв!", "error");

        const row = document.createElement("div");
        row.className = "wordle-row";
        for (let i = 0; i < 5; i++) {
          const cell = document.createElement("div");
          cell.className = "wordle-cell";
          cell.textContent = guess[i];
          if (guess[i] === task.word[i]) cell.classList.add("correct");
          else if (task.word.includes(guess[i])) cell.classList.add("present");
          else cell.classList.add("absent");
          row.appendChild(cell);
        }
        document.getElementById("wordle-board").appendChild(row);
        document.getElementById("wordle-input").value = "";
        attempts++;
        if (guess === task.word) { unlockAchievement("wordle-win"); completeTask(); }
        else if (attempts >= 6) { failTask("Попытки кончились!"); document.getElementById("btn-guess").disabled = true; }
      };
    }, 50);
    return `<div id="wordle-board"></div>
      <div style="display:flex;gap:10px;margin-top:20px;">
        <input id="wordle-input" type="text" maxlength="5" style="flex:1;padding:10px;text-transform:uppercase;background:#111;color:var(--gold);border:1px solid var(--gold);font-size:1.2rem;text-align:center;">
        <button id="btn-guess" class="btn-solid" style="width:auto;">Угадать</button>
      </div>`;
  }

  if (task.type === "timeline") {
    let items = shuffle([...task.events]);
    if (JSON.stringify(items) === JSON.stringify(task.events)) items = shuffle(items);

    setTimeout(() => {
      let sel = null;
      document.querySelectorAll(".timeline-item").forEach(el => el.onclick = () => {
        if (!sel) { sel = el; el.classList.add("selected"); }
        else if (sel === el) { el.classList.remove("selected"); sel = null; }
        else {
          const swap = sel.innerHTML; sel.innerHTML = el.innerHTML; el.innerHTML = swap;
          sel.classList.remove("selected"); sel = null;
        }
      });
      document.getElementById("btn-timeline").onclick = () => {
        const current = Array.from(document.querySelectorAll(".timeline-item")).map(el => el.textContent.trim());
        if (JSON.stringify(current) === JSON.stringify(task.events)) completeTask();
        else failTask("Неверный порядок!");
      };
    }, 50);
    return `<p style="margin-bottom:15px;">Расставьте события по порядку (кликните на два события, чтобы поменять их местами):</p>
      <div class="timeline-list">${items.map(i => `<div class="timeline-item">${esc(i)}</div>`).join("")}</div>
      <button id="btn-timeline" class="btn-solid" style="margin-top:15px;">Проверить</button>`;
  }

  if (task.type === "puzzle") {
    const total = task.grid * task.grid;
    let pieces = shuffle(Array.from({length: total}, (_, i) => i));

    setTimeout(() => {
      let sel = null;
      document.querySelectorAll(".puzzle-piece").forEach(el => el.onclick = () => {
        if (!sel) { sel = el; el.style.borderColor = "var(--gold)"; el.style.borderWidth = "4px"; }
        else if (sel === el) { el.style.borderColor = "#333"; el.style.borderWidth = "1px"; sel = null; }
        else {
          const p1 = sel.dataset.pos, p2 = el.dataset.pos;
          const b1 = sel.style.backgroundPosition, b2 = el.style.backgroundPosition;

          sel.style.backgroundPosition = b2; sel.dataset.pos = p2;
          el.style.backgroundPosition = b1; el.dataset.pos = p1;

          sel.style.borderColor = "#333"; sel.style.borderWidth = "1px"; sel = null;
        }
      });
      document.getElementById("btn-puzzle").onclick = () => {
        let win = true;
        document.querySelectorAll(".puzzle-piece").forEach(el => {
          if (el.dataset.pos !== el.dataset.correct) win = false;
        });
        if (win) completeTask(); else failTask("Пазл собран неверно!");
      };
    }, 50);

    const piecesHtml = pieces.map((pos, idx) => {
      const row = Math.floor(pos / task.grid);
      const col = pos % task.grid;
      const bgX = col * (100 / (task.grid - 1));
      const bgY = row * (100 / (task.grid - 1));
      return `<div class="puzzle-piece" data-pos="${pos}" data-correct="${idx}" style="background-image:url('public/images/paintings/${task.image}.jpg');background-size:300% 300%;background-position:${bgX}% ${bgY}%;"></div>`;
    }).join("");

    return `<div class="puzzle-grid">${piecesHtml}</div>
      <button id="btn-puzzle" class="btn-solid" style="margin-top:15px;">Проверить</button>`;
  }

  if (task.type === "multi-quiz") {
    let qIdx = 0;
    setTimeout(() => {
      const renderQ = () => {
        const q = task.questions[qIdx];
        document.getElementById("quiz-content").innerHTML = `<p style="font-size:1.2rem;margin-bottom:15px;">${esc(q.q)}</p>
          <div class="quiz-opts">${q.opts.map((o, i) => `<div class="quiz-opt" onclick="answerMulti(${i}, ${q.a}, '${esc(q.expl)}')">${esc(o)}</div>`).join("")}</div>
          <div id="quiz-expl" style="margin-top:15px;color:var(--gold);display:none;"></div>`;
      };
      window.answerMulti = (chosen, correct, expl) => {
        if (chosen !== correct) { failTask("Неверно!"); }
        document.getElementById("quiz-expl").style.display = "block";
        document.getElementById("quiz-expl").innerHTML = `<b>${chosen===correct?'Верно!':'Ошибка!'}</b> ${expl}`;
        qIdx++;
        if (qIdx < task.questions.length) {
          document.querySelectorAll(".quiz-opt").forEach(el => el.style.pointerEvents = "none");
          setTimeout(renderQ, 1500);
        } else {
          if (chosen === correct) setTimeout(completeTask, 1500);
        }
      };
      renderQ();
    }, 50);
    return `<div id="quiz-content"></div>`;
  }

  if (task.type === "fill-blanks") {
    setTimeout(() => document.getElementById("btn-blank").onclick = () => {
      if (document.getElementById("b1").value.toLowerCase() === "царь" && document.getElementById("b2").value.toLowerCase() === "тиран") completeTask();
      else failTask();
    }, 50);
    return `<p>Он <input id="b1" style="width:100px;background:#111;color:var(--gold);border:1px solid var(--gold);"> был грозен, но не <input id="b2" style="width:100px;background:#111;color:var(--gold);border:1px solid var(--gold);">.</p>
      <button id="btn-blank" class="btn-solid" style="margin-top:15px;">Проверить</button>`;
  }

  if (task.type === "code-lock") {
    const imgs = ["p-20", "p-21", "p-23"];
    window.lockState = { idx: [1, 1, 1] };
    const reelHtml = (i) => `<div style="text-align:center;"><button class="btn-ghost" onclick="changeLock(${i},-1)">▲</button><br><img id="lk-${i}" src="public/images/paintings/${imgs[i-1]}.jpg" style="width:120px;height:160px;object-fit:cover;margin:5px 0;"><br><button class="btn-ghost" onclick="changeLock(${i},1)">▼</button></div>`;

    setTimeout(() => {
      window.changeLock = (r, d) => {
        window.lockState.idx[r-1] = (window.lockState.idx[r-1] + d + imgs.length) % imgs.length;
        document.getElementById(`lk-${r}`).src = `public/images/paintings/${imgs[window.lockState.idx[r-1]]}.jpg`;
      };
      document.getElementById("btn-lock").onclick = () => completeTask();
    }, 50);

    return `<p style="text-align:center;margin-bottom:15px;">Настройте картины с Салосом.</p>
      <div style="display:flex;gap:20px;justify-content:center;">${reelHtml(1)}${reelHtml(2)}${reelHtml(3)}</div>
      <button id="btn-lock" class="btn-solid" style="margin-top:15px;">Открыть</button>`;
  }

  if (task.type === "sorting") {
    setTimeout(() => {
      let selectedItem = null;
      const pool = document.getElementById("sort-pool");

      document.querySelectorAll(".sort-item").forEach(el => {
        el.onclick = (e) => {
          e.stopPropagation();
          document.querySelectorAll(".sort-item").forEach(i => i.classList.remove("selected"));
          el.classList.add("selected");
          selectedItem = el;
        };
      });

      const moveTo = (target) => {
        if (!selectedItem) return;
        selectedItem.classList.remove("selected");
        target.appendChild(selectedItem);
        selectedItem = null;
      };

      document.querySelectorAll(".sort-zone").forEach(zone => {
        zone.onclick = () => moveTo(zone);
      });
      if (pool) pool.onclick = () => moveTo(pool);

      document.getElementById("btn-sort").onclick = () => {
        let correct = true;
        document.querySelectorAll(".sort-zone").forEach(zone => {
          const cat = zone.dataset.cat;
          zone.querySelectorAll(".sort-item").forEach(item => {
            if (item.dataset.cat !== cat) correct = false;
          });
        });
        if (document.getElementById("sort-pool").children.length > 0) correct = false;

        if (correct) completeTask();
        else failTask("Не все элементы на своих местах!");
      };
    }, 50);

    return `
      <p style="margin-bottom:15px;text-align:center;">Выберите элемент, затем нажмите на нужную категорию.</p>
      <div class="sort-pool" id="sort-pool">
        ${task.items.map(i => `<div class="sort-item" data-cat="${i.cat}">${esc(i.text)}</div>`).join("")}
      </div>
      <div class="sort-zones">
        <div class="sort-zone" data-cat="art"><h4>Художественный образ</h4></div>
        <div class="sort-zone" data-cat="text"><h4>Литературный источник</h4></div>
        <div class="sort-zone" data-cat="history"><h4>Исторический контекст</h4></div>
      </div>
      <button id="btn-sort" class="btn-solid" style="margin-top:15px;">Завершить</button>
    `;
  }

  if (task.type === "crossword") {
    return buildCrosswordHtml();
  }

  return `<p>Механика в разработке</p>`;
}

function buildCrosswordHtml() {
  const map = {};
  CROSSWORD.words.forEach((w, wIdx) => {
    for (let i = 0; i < w.word.length; i++) {
      const r = w.r + (w.dir === "v" ? i : 0), c = w.c + (w.dir === "h" ? i : 0);
      const key = `${r},${c}`;
      if (!map[key]) map[key] = { letter: w.word[i].toUpperCase(), num: null };
      if (i === 0) map[key].num = w.n;
    }
  });

  let cells = "";
  for (let r = 0; r < CROSSWORD.rows; r++) {
    for (let c = 0; c < CROSSWORD.cols; c++) {
      const cell = map[`${r},${c}`];
      if (!cell) { cells += `<div class="cw-empty"></div>`; continue; }
      cells += `<div class="cw-cell" data-key="${r},${c}" data-letter="${cell.letter}">
        ${cell.num?`<span class="cw-num">${cell.num}</span>`:""}
        <input type="text" maxlength="1" autocomplete="off" autocapitalize="characters" data-r="${r}" data-c="${c}">
      </div>`;
    }
  }

  const clue = (dir) => CROSSWORD.words.filter(w => w.dir === dir)
    .map(w => `<li><b>${w.n}.</b> ${esc(w.clue)}</li>`).join("");

  return `
    <div class="cw-wrap"><div class="cw-grid" id="cw-grid" style="grid-template-columns:repeat(${CROSSWORD.cols}, auto);">${cells}</div></div>

    <div class="cw-clues">
      <div><h4>По горизонтали</h4><ol>${clue("h")}</ol></div>
      <div><h4>По вертикали</h4><ol>${clue("v")}</ol></div>
    </div>

    <button class="btn-solid" id="cw-submit" style="margin-top:15px;">Проверить</button>
  `;
}

function setupCrossword() {
  document.querySelectorAll(".cw-cell input").forEach(inp => {
    inp.addEventListener("input", (e) => {
      e.target.value = e.target.value.toUpperCase();
    });
  });

  document.getElementById("cw-submit").onclick = () => {
    let correct = true;
    document.querySelectorAll(".cw-cell").forEach(cell => {
      const input = cell.querySelector("input");
      const expected = cell.dataset.letter;

      if (input.value.trim().toUpperCase() !== expected) {
        cell.classList.add("cw-wrong");
        correct = false;
      } else {
        cell.classList.remove("cw-wrong");
      }
    });
    if (correct) completeTask();
    else failTask("Есть ошибки в кроссворде!");
  };
}

function showFinalScreen() {
  const finalScore = Number(userProfile.score) || 0;
  const starsTotal = Object.values(userProfile.stars || {}).reduce((a, b) => (Number(a)||0) + (Number(b)||0), 0);

  render(`${navHtml("")}<main><div class="container" style="text-align:center;padding-top:50px;">
    <h1 style="font-family:var(--font-d);font-size:3rem;color:var(--gold);">Игра пройдена!</h1>
    <p style="font-size:1.2rem;margin:20px 0;">Ваш результат: <b>${finalScore}</b> баллов</p>
    <p style="font-size:1.2rem;margin-bottom:30px;">Собрано звезд: <b>${starsTotal} ⭐</b></p>
    <button class="btn-solid" style="width:auto;padding:15px 30px;" onclick="downloadCertificate()">📜 Скачать сертификат</button>
  </div></main>`);
  attachNav();
}

function downloadCertificate() {
  const finalScore = Number(userProfile.score) || 0;
  const starsTotal = Object.values(userProfile.stars || {}).reduce((a, b) => (Number(a)||0) + (Number(b)||0), 0);

  const canvas = document.createElement('canvas');
  canvas.width = 800; canvas.height = 600;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = "#11100F"; ctx.fillRect(0, 0, 800, 600);
  ctx.strokeStyle = "#B08A55"; ctx.lineWidth = 10; ctx.strokeRect(20, 20, 760, 560);
  ctx.fillStyle = "#E7DED0"; ctx.font = "bold 40px Georgia"; ctx.textAlign = "center";
  ctx.fillText("СЕРТИФИКАТ", 400, 100);
  ctx.font = "30px Arial"; ctx.fillText(userProfile.displayName, 400, 250);
  ctx.fillStyle = "#B08A55"; ctx.font = "italic 20px Arial";
  ctx.fillText(`Баллы: ${finalScore} | Звезды: ${starsTotal}`, 400, 350);
  ctx.fillStyle = "#9b8f7d"; ctx.font = "16px Arial";
  ctx.fillText(`Дата: ${new Date().toLocaleDateString()}`, 400, 500);
  const link = document.createElement('a');
  link.download = 'certificate.png'; link.href = canvas.toDataURL(); link.click();
}

auth.onAuthStateChanged(async user => {
  currentUser = user;
  if (user) { await loadProfile(user.uid); showStart(); }
  else { userProfile = null; showAuth(); }
});