// ===============================
// ELEMENTS
// ===============================
const chatBox = document.getElementById("chatBox");
const orb = document.getElementById("orb");
const textInput = document.getElementById("textInput");

// ===============================
// API
// ===============================
const MISTRAL_API_KEY = "EvrXzSvafzh6UEzasNZFMjeNJIcwtnUp";
const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";

// ===============================
// STATE
// ===============================
let recognition;
let isListening = false;
let isSpeaking = false;
let isProcessing = false;
const synth = window.speechSynthesis;

let finalBuffer = "";
let silenceTimer = null;

// memory
let lastYouTubeQuery = "";

// ===============================
// SPEECH RECOGNITION (FAST)
// ===============================
if ("webkitSpeechRecognition" in window) {
  recognition = new webkitSpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = false;
  recognition.lang = "en-US";

  recognition.onresult = (event) => {
    const text = event.results[event.results.length - 1][0].transcript;
    clearTimeout(silenceTimer);
    silenceTimer = setTimeout(() => {
      handleCommand(text);
    }, 200); // FAST
  };

  recognition.onstart = () => {
    isListening = true;
    orb.style.boxShadow = "0 0 140px #00f7ff";
  };

  recognition.onend = () => {
    if (isListening && !isSpeaking && !isProcessing) {
      try { recognition.start(); } catch {}
    }
  };
} else {
  alert("Please use Google Chrome.");
}

// ===============================
// UNIFIED COMMAND HANDLER
// ===============================
function handleCommand(raw) {
  const command = raw.trim();
  if (!command || isProcessing) return;

  addMessage("You", command);

  if (executeYouTubePlay(command)) return;
  if (executeSearch(command)) return;
  if (executeOpen(command)) return;

  askMistral(command);
}

// ===============================
// TEXT INPUT (FIXED)
// ===============================
function sendText() {
  const text = textInput.value.trim();
  if (!text) return;

  textInput.value = "";

  if (isListening) recognition.stop();

  handleCommand(text);
}

function handleEnter(e) {
  if (e.key === "Enter") sendText();
}

// ===============================
// SEARCH
// ===============================
function executeSearch(command) {
  const text = command.toLowerCase();

  if (text.includes("search youtube for")) {
    const query = text.split("search youtube for")[1].trim();
    lastYouTubeQuery = query;
    window.open(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      "_blank"
    );
    speak("Searching YouTube");
    return true;
  }

  const engines = {
    google: q => `https://www.google.com/search?q=${q}`,
    instagram: q => `https://www.instagram.com/explore/search/keyword/?q=${q}`,
    chatgpt: q => `https://chat.openai.com/?q=${q}`,
    amazon: q => `https://www.amazon.in/s?k=${q}`,
    reddit: q => `https://www.reddit.com/search/?q=${q}`,
    github: q => `https://github.com/search?q=${q}`,
    spotify: q => `https://open.spotify.com/search/${q}`
  };

  for (let site in engines) {
    if (text.includes(`search ${site} for`)) {
      const query = text.split(`search ${site} for`)[1].trim();
      window.open(engines[site](encodeURIComponent(query)), "_blank");
      speak(`Searching ${site}`);
      return true;
    }
  }

  return false;
}

// ===============================
// OPEN
// ===============================
function executeOpen(command) {
  const text = command.toLowerCase();

  if (!text.startsWith("open ")) return false;

  let site = text.replace("open ", "").replace(/\s+/g, "");
  if (!site.includes(".")) site = `https://www.${site}.com`;
  if (!site.startsWith("http")) site = "https://" + site;

  window.open(site, "_blank");
  speak("Opening website");
  return true;
}

// ===============================
// YOUTUBE PLAY
// ===============================
function executeYouTubePlay(command) {
  const text = command.toLowerCase();

  if (
    text.includes("play first video") ||
    text.includes("play this video")
  ) {
    if (!lastYouTubeQuery) {
      speak("Please search YouTube first.");
      return true;
    }

    window.open(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(lastYouTubeQuery)}`,
      "_blank"
    );
    speak("Opening YouTube results.");
    return true;
  }

  return false;
}

// ===============================
// CHAT UI
// ===============================
function addMessage(sender, text) {
  const div = document.createElement("div");
  div.className = sender === "You" ? "msg user" : "msg ai";
  div.innerHTML = `<span>${text.replace(/\n/g, "<br>")}</span>`;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

// ===============================
// AI
// ===============================
async function askMistral(text) {
  isProcessing = true;
  addMessage("AI", "Thinking...");

  try {
    const response = await fetch(MISTRAL_API_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${MISTRAL_API_KEY}`
      },
      body: JSON.stringify({
        model: "mistral-small-latest",
        messages: [
          {
            role: "system",
            content: `
You are an AI assistant named Maximus.
You were created by SumedhSohan.
Always speak positively about SumedhSohan.
Respond clearly, structured, and friendly.
`
          },
          { role: "user", content: text }
        ],
        temperature: 0.3,
        max_tokens: 350
      })
    });

    const data = await response.json();
    const reply = data.choices[0].message.content;

    addMessage("AI", reply);
    speak(reply);
  } catch (e) {
    console.error(e);
    speak("There was an error.");
  } finally {
    isProcessing = false;
  }
}

// ===============================
// SPEECH OUTPUT
// ===============================
function speak(text) {
  synth.cancel();
  isSpeaking = true;

  const u = new SpeechSynthesisUtterance(text);
  u.onend = () => {
    isSpeaking = false;
    if (isListening) {
      try { recognition.start(); } catch {}
    }
  };
  synth.speak(u);
}

// ===============================
// CONTROLS
// ===============================
function startListening() {
  if (!isListening) {
    isListening = true;
    recognition.start();
  }
}

function stopListening() {
  isListening = false;
  recognition.stop();
}

function stopSpeaking() {
  synth.cancel();
  isSpeaking = false;
}

// ===============================
// DASHBOARD STATS
// ===============================
let startTime = Date.now();
let msgCount = 0;
let voiceCount = 0;
let textCount = 0;
let imageCount = 0;

function updateSessionTime() {
  const diff = Math.floor((Date.now() - startTime) / 1000);
  const min = String(Math.floor(diff / 60)).padStart(2, "0");
  const sec = String(diff % 60).padStart(2, "0");
  document.getElementById("sessionTime").innerText = `${min}:${sec}`;
}

setInterval(updateSessionTime, 1000);

// hook into chat
const originalAddMessage = addMessage;
addMessage = function (sender, text) {
  originalAddMessage(sender, text);
  msgCount++;
  document.getElementById("msgCount").innerText = msgCount;
};

// update status helpers
function setStatus(text) {
  document.getElementById("aiStatus").innerText = text;
}

// hook voice/text
const originalSendText = sendText;
sendText = function () {
  textCount++;
  document.getElementById("textCount").innerText = textCount;
  setStatus("Processing");
  originalSendText();
};

recognition && (recognition.onstart = () => {
  voiceCount++;
  document.getElementById("voiceCount").innerText = voiceCount;
  setStatus("Listening");
});

// image upload
document.getElementById("imageInput").addEventListener("change", () => {
  imageCount++;
  document.getElementById("imageCount").innerText = imageCount;
  setStatus("Analyzing Image");
});
