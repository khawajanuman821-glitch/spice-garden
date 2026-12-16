// =====================================================
//  AI Chatbot Widget
//  Paste ONE line into any website to add the chatbot:
//  <script src="https://spice-garden-ai.netlify.app/widget.js"></script>
//
//  Optional settings (add them to the script tag):
//  data-title="Spice Garden Assistant"
//  data-color="#f5a623"
//  data-welcome="Assalam o Alaikum! How can I help?"
// =====================================================

(function () {
  // 1. Read settings from the <script> tag
  const script = document.currentScript;
  const API_URL = new URL("/api/chat", script.src).href;
  const TITLE = script.getAttribute("data-title") || "Spice Garden Assistant";
  const COLOR = script.getAttribute("data-color") || "#f5a623";
  const WELCOME = script.getAttribute("data-welcome") ||
    "Assalam o Alaikum! 👋 I'm the Spice Garden assistant. Ask me about our menu, timings, delivery or location.";

  // 2. Add the styles. Every name starts with "aicw-" so it never clashes
  //    with the client's own website styles.
  const style = document.createElement("style");
  style.textContent = `
    #aicw-toggle { position: fixed; bottom: 24px; right: 24px; width: 60px; height: 60px;
      border-radius: 50%; background: ${COLOR}; border: none; font-size: 28px; cursor: pointer;
      box-shadow: 0 4px 14px rgba(0,0,0,0.25); z-index: 99999; }
    #aicw-box { position: fixed; bottom: 96px; right: 24px; width: 330px; max-width: 90vw;
      height: 440px; background: #fff; border-radius: 16px; overflow: hidden;
      box-shadow: 0 8px 30px rgba(0,0,0,0.25); display: none; flex-direction: column;
      z-index: 99999; font-family: 'Segoe UI', Arial, sans-serif; }
    #aicw-box.aicw-open { display: flex; }
    #aicw-header { background: #1f1a17; color: #fff; padding: 14px; font-weight: bold; font-size: 15px; }
    #aicw-messages { flex: 1; padding: 12px; overflow-y: auto; background: #fffaf3; }
    .aicw-msg { padding: 10px 14px; border-radius: 14px; margin: 6px 0; max-width: 80%;
      font-size: 14px; line-height: 1.4; color: #2d2d2d; }
    .aicw-bot { background: #fff; box-shadow: 0 2px 6px rgba(0,0,0,0.08); }
    .aicw-user { background: ${COLOR}; margin-left: auto; }
    #aicw-form { display: flex; border-top: 1px solid #eee; margin: 0; }
    #aicw-input { flex: 1; border: none; padding: 14px; font-size: 14px; outline: none; }
    #aicw-send { background: #1f1a17; color: #fff; border: none; padding: 0 18px; cursor: pointer; }
  `;
  document.head.appendChild(style);

  // 3. Add the chat button and window to the page
  const toggle = document.createElement("button");
  toggle.id = "aicw-toggle";
  toggle.textContent = "🤖";
  toggle.setAttribute("aria-label", "Open chat");

  const box = document.createElement("div");
  box.id = "aicw-box";
  box.innerHTML = `
    <div id="aicw-header"></div>
    <div id="aicw-messages"></div>
    <form id="aicw-form">
      <input id="aicw-input" placeholder="Type your question..." autocomplete="off">
      <button id="aicw-send" type="submit">Send</button>
    </form>`;
  box.querySelector("#aicw-header").textContent = TITLE;

  document.body.appendChild(toggle);
  document.body.appendChild(box);

  const messages = box.querySelector("#aicw-messages");
  const form = box.querySelector("#aicw-form");
  const input = box.querySelector("#aicw-input");
  let history = [];

  // 4. Show a message bubble
  function addMessage(text, sender) {
    const div = document.createElement("div");
    div.className = "aicw-msg aicw-" + sender;
    div.textContent = text;
    messages.appendChild(div);
    messages.scrollTop = messages.scrollHeight;
    return div;
  }

  // 5. Open / close the chat
  toggle.addEventListener("click", function () {
    box.classList.toggle("aicw-open");
    if (messages.children.length === 0) addMessage(WELCOME, "bot");
  });

  // 6. Send the question to the AI server
  form.addEventListener("submit", async function (event) {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    addMessage(text, "user");
    input.value = "";
    const typing = addMessage("Typing...", "bot");

    try {
      const res = await fetch(API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, history: history }),
      });
      const data = await res.json();
      typing.remove();
      addMessage(data.reply, "bot");
      history.push({ role: "user", parts: [{ text: text }] });
      history.push({ role: "model", parts: [{ text: data.reply }] });
    } catch (error) {
      typing.remove();
      addMessage("Sorry, I can't connect right now. Please try again later.", "bot");
    }
  });
})();
