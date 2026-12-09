async function searchWord(word) {
  const resultBox = document.getElementById('search-result');
  resultBox.innerHTML = '<div class="loading">Looking up...</div>';

  try {
    // Open Dictionary API - free, no key, real definitions and audio
    const url = `https://na01.safelinks.protection.outlook.com/?url=https%3A%2F%2Fapi.opendictionary.dev%2Fapi%2Fv2%2Fentries%2Fen%2F%24&data=05%7C02%7C%7C61df14ac5ce3423471bf08df55942fa2%7C84df9e7fe9f640afb435aaaaaaaaaaaa%7C1%7C0%7C639323767068339978%7CUnknown%7CTWFpbGZsb3d8eyJFbXB0eU1hcGkiOnRydWUsIlYiOiIwLjAuMDAwMCIsIlAiOiJXaW4zMiIsIkFOIjoiTWFpbCIsIldUIjoyfQ%3D%3D%7C0%7C%7C%7C&sdata=l4bXNazG%2Fjte3%2BsevWn7g5RSmPxsDa72RLxDhpNsjpA%3D&reserved=0{encodeURIComponent(word)}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error('not found');
    const data = await res.json();
    const entry = data[0];

    // IPA
    const phonetic = entry.phonetic || (entry.phonetics.find(p => p.text) || {}).text || '';
    // Prefer US audio
    const audioObj = entry.phonetics.find(p => p.audio && p.audio.includes('-us'))
                  || entry.phonetics.find(p => p.audio);
    const audioUrl = audioObj ? audioObj.audio : '';

    const meaning = entry.meanings[0];
    const definition = meaning.definitions[0].definition;
    const example = meaning.definitions[0].example || '';

    currentWord = {
      word: entry.word,
      ipa: phonetic,
      pos: meaning.partOfSpeech,
      definition,
      example,
      audioUrl,
      dateAdded: new Date().toISOString(),
      status: 'new',
      note: '',
      lastReviewed: null
    };

    renderWordCard(currentWord);
  } catch (err) {
    resultBox.innerHTML = '<div class="error">Word not found. Try another spelling.</div>';
  }
}
