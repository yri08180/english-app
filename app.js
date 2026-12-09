// ===== CONFIG =====
const STORAGE_KEY = 'englishAppLibrary';
let library = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
let currentWord = null;

// ===== HELPERS =====
function saveLibrary() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(library));
}

function getToday() {
  return new Date().toDateString();
}

function getYesterday() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return d.toDateString();
}

// ===== WORD SEARCH (Free Dictionary API) =====
async function searchWord(word) {
  const resultBox = document.getElementById('search-result');
  resultBox.innerHTML = '<div class="loading">Looking up...</div>';

  try {
    const res = await fetch(`https://na01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fapi.dictionaryapi.dev%2Fapi%2Fv2%2Fentries%2Fen%2F%24&data=05%7C02%7C%7C9d2b101453b6442036d508df55952bf1%7C84df9e7fe9f640afb435aaaaaaaaaaaa%7C1%7C0%7C639323771402290256%7CUnknown%7CTWFpbGZsb3d8eyJFbXB0eU1hcGkiOnRydWUsIlYiOiIwLjAuMDAwMCIsIlAiOiJXaW4zMiIsIkFOIjoiTWFpbCIsIldUIjoyfQ%3D%3D%7C0%7C%7C%7C&sdata=Ss9fDmvUIhfLkepdOjgvLzqn0056ZnKKOWWhhH0hQdc%3D&reserved=0{encodeURIComponent(word)}`);
    if (!res.ok) throw new Error('not found');
    const data = await res.json();
    const entry = data[0];

    // IPA
    let ipa = entry.phonetic || '';
    if (!ipa && entry.phonetics) {
      const withText = entry.phonetics.find(p => p.text);
      if (withText) ipa = withText.text;
    }

    // Audio URL (may be broken, but we try)
    let audioUrl = '';
    if (entry.phonetics) {
      const withAudio = entry.phonetics.find(p => p.audio && p.audio.length > 0);
      if (withAudio) audioUrl = withAudio.audio;
    }

    // First meaning
    const meaning = entry.meanings && entry.meanings[0];
    if (!meaning) throw new Error('no meaning');

    const definition = meaning.definitions && meaning.definitions[0]
      ? meaning.definitions[0].definition
      : '';

    const example = meaning.definitions && meaning.definitions[0] && meaning.definitions[0].example
      ? meaning.definitions[0].example
      : '';

    currentWord = {
      word: entry.word || word,
      ipa: ipa,
      pos: meaning.partOfSpeech || '',
      definition: definition,
      example: example,
      audioUrl: audioUrl,
      dateAdded: new Date().toISOString(),
      status: 'new',
      note: '',
      lastReviewed: null
    };

    renderWordCard(currentWord);
  } catch (err) {
    resultBox.innerHTML = '<div class="error">Word not found or API unavailable. Try another word like "hello" or "book".</div>';
  }
}

// ===== RENDER WORD CARD =====
function renderWordCard(w) {
  const alreadySaved = library.find(x => x.word.toLowerCase() === w.word.toLowerCase());
  const resultBox = document.getElementById('search-result');

  resultBox.innerHTML = `
    <div class="word-card">
      <h2>${w.word}</h2>
      <div class="ipa">${w.ipa || '(IPA not available)'}</div>
      ${w.pos ? `<span class="pos">${w.pos}</span>` : ''}
      <div class="definition">${w.definition || '(Definition not available)'}</div>
      ${w.example ? `<div class="example">"${w.example}"</div>` : ''}
      <div class="audio-buttons">
        <button class="audio-btn" onclick="playAudio('${w.word}', '${w.audioUrl || ''}', 1)">🔊 Listen</button>
        <button class="slow-btn" onclick="playAudio('${w.word}', '${w.audioUrl || ''}', 0.6)">🐢 Slow</button>
      </div>
      ${alreadySaved
        ? '<div class="saved-tag">✓ Saved in your library</div>'
        : `<button class="save-btn" onclick="saveCurrentWord()">+ Save to My Library</button>`}
    </div>`;
}

function saveCurrentWord() {
  if (!currentWord) return;
  library.push(currentWord);
  saveLibrary();
  renderWordCard(currentWord);
  updateStreak();
}

// ===== AUDIO (with TTS fallback) =====
function playAudio(word, url, rate) {
  if (url && url.length > 0) {
    const audio = new Audio(url);
    audio.playbackRate = rate;
    audio.play().catch(() => speak(word, rate));
  } else {
    speak(word, rate);
  }
}

function speak(word, rate) {
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(word);
  u.lang = 'en-US';
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

// ===== REVIEW LOGIC =====
function pickReviewWord() {
  const today = getToday();
  const yesterday = getYesterday();
  const notLearned = w => w.status !== 'learned';
  const reviewedToday = w => w.lastReviewed && new Date(w.lastReviewed).toDateString() === today;

  const fromYesterday = library.filter(w =>
    new Date(w.dateAdded).toDateString() === yesterday && notLearned(w) && !reviewedToday(w)
  );
  if (fromYesterday.length) return fromYesterday[Math.floor(Math.random() * fromYesterday.length)];

  const recent = [...library]
    .sort((a, b) => new Date(b.dateAdded) - new Date(a.dateAdded))
    .find(w => notLearned(w) && !reviewedToday(w));
  if (recent) return recent;

  const stale = library
    .filter(w => !reviewedToday(w) && w.status === 'learning')
    .sort((a, b) => new Date(a.dateAdded) - new Date(b.dateAdded))[0];
  if (stale) return stale;

  if (library.length) return library[Math.floor(Math.random() * library.length)];
  return null;
}

function showReview() {
  showScreen('review');
  const w = pickReviewWord();
  const box = document.getElementById('review-content');

  if (!w) {
    box.innerHTML = '<div class="word-card"><p>No words yet. Search for a word to start!</p></div>';
    return;
  }

  box.innerHTML = `
    <div class="word-card">
      <p style="color:#6b7a8f;margin-bottom:8px;">Do you remember this word?</p>
      <h2>${w.ipa || w.word}</h2>
      <div class="audio-buttons">
        <button class="audio-btn" onclick="playAudio('${w.word}', '${w.audioUrl || ''}', 1)">🔊 Listen</button>
        <button class="slow-btn" onclick="playAudio('${w.word}', '${w.audioUrl || ''}', 0.6)">🐢 Slow</button>
      </div>
      <button class="reveal-btn" id="reveal-btn">Tap to Reveal Answer</button>
      <div id="answer" class="hidden" style="margin-top:20px;">
        <h2>${w.word}</h2>
        <div class="ipa">${w.ipa || ''}</div>
        ${w.pos ? `<span class="pos">${w.pos}</span>` : ''}
        <div class="definition">${w.definition || ''}</div>
        ${w.example ? `<div class="example">"${w.example}"</div>` : ''}
        <div class="rate-buttons">
          <button class="knew-btn" onclick="rateWord('${w.word}', true)">😀 Knew it</button>
          <button class="forgot-btn" onclick="rateWord('${w.word}', false)">🤔 Forgot</button>
        </div>
      </div>
    </div>`;

  document.getElementById('reveal-btn').addEventListener('click', () => {
    document.getElementById('reveal-btn').classList.add('hidden');
    document.getElementById('answer').classList.remove('hidden');
  });
}

function rateWord(word, knew) {
  const w = library.find(x => x.word.toLowerCase() === word.toLowerCase());
  if (!w) return;
  w.lastReviewed = new Date().toISOString();
  w.status = knew ? 'learned' : 'learning';
  saveLibrary();
  updateStreak();
  showReview();
}

// ===== LIBRARY =====
function showLibrary() {
  showScreen('library');
  renderLibrary();
}

function renderLibrary() {
  const stats = document.getElementById('library-stats');
  const list = document.getElementById('library-list');
  const learned = library.filter(w => w.status === 'learned').length;
  const learning = library.filter(w => w.status === 'learning').length;
  const newWords = library.filter(w => w.status === 'new').length;

  stats.innerHTML = `
    <div><strong>Words saved:</strong> ${library.length}</div>
    <div><strong>Learned:</strong> ${learned}</div>
    <div><strong>Learning:</strong> ${learning}</div>
    <div><strong>New:</strong> ${newWords}</div>
    <div><strong>🔥 Streak:</strong> ${getStreak()} days</div>`;

  if (!library.length) {
    list.innerHTML = '<p style="color:#6b7a8f;text-align:center;padding:40px;">Your library is empty. Search for a word to begin.</p>';
    return;
  }

  list.innerHTML = library.map((w, i) => `
    <div class="lib-item">
      <div class="word-info">
        <div class="word-title">${w.word}</div>
        <div class="word-meta">${w.ipa || ''} · ${w.status} · ${new Date(w.dateAdded).toLocaleDateString()}</div>
      </div>
      <button class="delete-btn" onclick="deleteWord(${i})">✕</button>
    </div>`).join('');
}

function deleteWord(index) {
  library.splice(index, 1);
  saveLibrary();
  renderLibrary();
  updateStreak();
}

function exportLibrary() {
  const blob = new Blob([JSON.stringify(library, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'my-english-words-' + new Date().toISOString().slice(0,10) + '.json';
  a.click();
  URL.revokeObjectURL(url);
}

// ===== STREAK =====
function getStreak() {
  const reviewedDays = new Set(
    library
      .filter(w => w.lastReviewed)
      .map(w => new Date(w.lastReviewed).toDateString())
  );
  let streak = 0;
  const d = new Date();
  while (reviewedDays.has(d.toDateString())) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

function updateStreak() {
  document.getElementById('streak').textContent = `🔥 ${getStreak()}-day streak`;
}

// ===== NAVIGATION =====
function showScreen(name) {
  ['search', 'library', 'review'].forEach(n => {
    document.getElementById(`${n}-screen`).classList.toggle('hidden', n !== name);
  });
  document.querySelectorAll('.bottom-nav button').forEach(b => b.classList.remove('active'));
  document.getElementById(`nav-${name}`)?.classList.add('active');
}

// ===== START =====
window.addEventListener('DOMContentLoaded', () => {
  document.getElementById('search-btn').addEventListener('click', () => {
    const val = document.getElementById('word-input').value.trim();
    if (val) searchWord(val);
  });
  document.getElementById('word-input').addEventListener('keypress', e => {
    if (e.key === 'Enter') document.getElementById('search-btn').click();
  });
  document.getElementById('nav-search').addEventListener('click', () => showScreen('search'));
  document.getElementById('nav-library').addEventListener('click', showLibrary);
  document.getElementById('nav-review').addEventListener('click', showReview);
  document.getElementById('export-btn').addEventListener('click', exportLibrary);

  updateStreak();

  const params = new URLSearchParams(window.location.search);
  if (params.get('review')) {
    showReview();
  }
});
