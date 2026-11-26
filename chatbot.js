
(() => {
  "use strict";

  const widget = document.getElementById("portfolioChatbot");
  if (!widget) return;

  const launcher = document.getElementById("chatbotLauncher");
  const panel = document.getElementById("chatbotPanel");
  const close = document.getElementById("chatbotClose");
  const form = document.getElementById("chatbotForm");
  const input = document.getElementById("chatbotInput");
  const messages = document.getElementById("chatbotMessages");
  const quickActions = document.getElementById("chatbotQuickActions");

  if (!launcher || !panel || !close || !form || !input || !messages || !quickActions) {
    console.error("Portfolio chatbot: Required HTML elements are missing.");
    return;
  }

  const sendButton = form.querySelector('button[type="submit"]');

  if (!sendButton) {
    console.error("Portfolio chatbot: Send button is missing.");
    return;
  }

  // Your deployed Render backend API endpoint.
  const API_URL = "https://ashikea-ai.onrender.com/api/chat";

  const conversation = [];
  const MAX_HISTORY = 12;

  let busy = false;

  // Create internal navigation links.
    // Show chatbot only after the page loader disappears.
  function revealChatbotAfterLoader() {
    const loader = document.getElementById("pageLoader");

    if (!loader) {
      requestAnimationFrame(() => {
        widget.classList.add("is-ready");
      });
      return;
    }

    let revealed = false;
    let fallbackTimer;

    const reveal = () => {
      if (revealed) return;

      revealed = true;
      clearTimeout(fallbackTimer);

      widget.classList.add("is-ready");
      observer.disconnect();
    };

    const observer = new MutationObserver(() => {
      const currentLoader = document.getElementById("pageLoader");

      if (!currentLoader || currentLoader.classList.contains("hidden")) {
        observer.disconnect();
        setTimeout(reveal, 450);
      }
    });

    observer.observe(loader, {
      attributes: true,
      attributeFilter: ["class"]
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Fallback in case the loader never disappears.
    fallbackTimer = setTimeout(reveal, 6500);

    // Handle a loader that has already finished.
    if (loader.classList.contains("hidden")) {
      setTimeout(reveal, 450);
    }
  }

  revealChatbotAfterLoader();

  // Add a message to the chat window.
  function addMessage(content, sender) {
    const row = document.createElement("div");
    row.className = `chatbot-message ${sender}`;

    const bubble = document.createElement("div");
    bubble.className = "chatbot-bubble";

    if (sender === "bot") {
      bubble.innerHTML = content;
    } else {
      bubble.textContent = content;
    }

    row.appendChild(bubble);
    messages.appendChild(row);

    messages.scrollTop = messages.scrollHeight;

    return bubble;
  }

  // Safely render a small Markdown subset. Model HTML is always escaped first.
  const SECTION_IDS = new Set([
    "home", "qa-showcase", "about", "experience", "skills",
    "projects", "qa-tests", "education", "certifications", "contact"
  ]);

  function escapeHTML(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeLink(label, destination) {
    const text = escapeHTML(label);
    const href = String(destination || "").trim();

    if (/^#[a-z0-9_-]+$/i.test(href)) {
      const section = href.slice(1);
      if (!SECTION_IDS.has(section)) return text;
      return `<a href="#${section}" data-chat-nav="${section}">${text}</a>`;
    }

    if (/^mailto:[^\s"'<>]+$/i.test(href)) {
      const emailAddress = href.slice("mailto:".length).split("?")[0];
      const gmailCompose = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(emailAddress)}`;
      return `<a href="${escapeHTML(gmailCompose)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    }

    try {
      const parsed = new URL(href);
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return text;
      return `<a href="${escapeHTML(parsed.href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    } catch {
      return text;
    }
  }

  function formatInline(text) {
    let output = escapeHTML(text);

    // Markdown links: [label](https://...), [label](mailto:...), or [label](#section)
    output = output.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_match, label, destination) => {
      // Values are escaped before parsing; decode only the basic entities in destinations.
      const decodedDestination = destination
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'");
      return safeLink(label.replace(/&amp;/g, "&"), decodedDestination);
    });

    // Bold and italic formatting.
    output = output.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    output = output.replace(/(^|[^*])\*([^*\n]+)\*/g, "$1<em>$2</em>");

    // Turn literal mailto: addresses into Gmail Compose links.
    output = output.replace(
      /\\bmailto:([A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,})/gi,
      (_match, email) => safeLink(email, `mailto:${email}`)
    );

    // Make plain email addresses clickable and open Gmail Compose.
    output = output.replace(
      /(?<![\\w"'>])([A-Z0-9._%+-]+@[A-Z0-9.-]+\\.[A-Z]{2,})(?![\\w"' <])/gi,
      (_match, email) => safeLink(email, `mailto:${email}`)
    );

    // Linkify remaining plain web URLs, without touching generated anchors.
    output = output.replace(/(?<!["'=])\bhttps?:\/\/[^\s<]+/g, (rawUrl) => {
      const clean = rawUrl.replace(/[),.!?]+$/, "");
      const suffix = rawUrl.slice(clean.length);
      return safeLink(clean, clean) + suffix;
    });
    return output;
  }

  function formatAnswer(markdown) {
    const lines = String(markdown).replace(/\r\n?/g, "\n").split("\n");
    const blocks = [];
    let paragraph = [];
    let list = [];
    let listType = "";
    let listStart = 1;
    let nextOrderedStart = null;

    const flushParagraph = () => {
      if (paragraph.length) {
        blocks.push(`<p>${paragraph.map(formatInline).join("<br>")}</p>`);
        paragraph = [];
      }
    };

    const flushList = (preserveSequence = true) => {
      if (!list.length) return;
      const tag = listType === "ol" ? "ol" : "ul";
      const startAttr = tag === "ol" && listStart !== 1 ? ` start="${listStart}"` : "";
      blocks.push(`<${tag}${startAttr} class="chatbot-answer-list">${list.map(item => `<li>${formatInline(item)}</li>`).join("")}</${tag}>`);
      if (tag === "ol" && preserveSequence) {
        nextOrderedStart = listStart + list.length;
      } else if (!preserveSequence) {
        nextOrderedStart = null;
      }
      list = [];
      listType = "";
    };

    for (const line of lines) {
      const heading = line.match(/^\s{0,3}(#{1,3})\s+(.+)$/);
      const bullet = line.match(/^\s*[-*•]\s+(.+)$/);
      const numbered = line.match(/^\s*(\d+)[.)]\s+(.+)$/);

      if (!line.trim()) {
        flushParagraph();
        flushList(true);
      } else if (heading) {
        flushParagraph();
        flushList(false);
        const level = Math.min(heading[1].length + 2, 4);
        blocks.push(`<h${level}>${formatInline(heading[2])}</h${level}>`);
      } else if (bullet || numbered) {
        flushParagraph();
        const type = numbered ? "ol" : "ul";
        if (list.length && listType !== type) {
          flushList(false);
        }
        if (!list.length) {
          listType = type;
          if (type === "ol") {
            listStart = nextOrderedStart ?? Number(numbered[1]);
            nextOrderedStart = null;
          }
        }
        list.push((bullet || numbered)[numbered ? 2 : 1]);
      } else {
        flushList(true);
        paragraph.push(line);
      }
    }

    flushParagraph();
    flushList(true);
    return blocks.join("") || "<p></p>";
  }
  function setBusy(value) {
    busy = value;

    input.disabled = value;
    sendButton.disabled = value;

    quickActions.querySelectorAll("button").forEach(button => {
      button.disabled = value;
    });

    sendButton.textContent = value ? "…" : "➤";

    sendButton.setAttribute(
      "aria-label",
      value ? "Assistant is responding" : "Send message"
    );
  }

  // Open or close the chatbot.
  function setOpen(open) {
    widget.classList.toggle("is-open", open);

    launcher.setAttribute("aria-expanded", String(open));
    panel.setAttribute("aria-hidden", String(!open));

    if (open) {
      window.setTimeout(() => input.focus(), 180);
    } else {
      launcher.focus();
    }
  }

  const ALL_PROJECTS_REPLY = [
    "Here are all of **Ashik E A's projects**:",
    "",
    "1. **Eco Shop — Manual Testing Project** (*E-Commerce Application Testing*): Application analysis, test scenario preparation, test case creation, execution, defect tracking, and Excel test reporting (Manual Testing, Functional & Regression Testing).",
    "2. **LiveEvent — Full Stack Project** (*Event Management System with Emotion Detection*): Event booking platform with role-based dashboards, RESTful APIs, and NLP sentiment analysis of attendee feedback (**Python, Django, MySQL, REST API, NLP**).",
    "3. **TiCare — Web Application** (*Pet Vaccination Management System*): Web application featuring CRUD operations, automated vaccination reminders, role-based dashboards, and relational database design (**PHP, MySQL**).",
    "4. **Construction Helper — Android Application** (*Multi-Role Android Application*): Role-based access control and CRUD workflows connected to a PHP REST API backend (**Java, Android Studio, PHP, MySQL, REST API**).",
    "5. **Automation Test Simulator** (*Interactive QA Demo*): Simulated end-to-end test execution flows in **Playwright** and **Selenium** covering checkout, authentication, and coupon edge cases.",
    "",
    "Explore the full cards in [Projects](#projects) or try the [Automation Test Simulator](#qa-tests)."
  ].join("\n");

  function isAllProjectsQuery(text) {
    const clean = String(text || "").trim();
    if (!/\bprojects?\b/i.test(clean)) return false;
    const mentionsSingleProject = /\b(eco\s*shop|live\s*event|ticare|construction\s*helper)\b/i.test(clean);
    const asksConceptualQa = /\b(stlc|sdlc|test\s*plan|difference|explain\s+(testing|manual|automation))\b/i.test(clean);
    return !mentionsSingleProject && !asksConceptualQa;
  }

  // Send a message to the Groq-powered backend (with accurate local project list).
  async function send(question) {
    const clean = question.trim();

    if (!clean || busy) return;

    addMessage(clean, "user");

    input.value = "";

    if (isAllProjectsQuery(clean)) {
      const replyEl = addMessage(formatAnswer(ALL_PROJECTS_REPLY), "bot");
      conversation.push(
        { role: "user", content: clean },
        { role: "assistant", content: ALL_PROJECTS_REPLY }
      );
      if (conversation.length > MAX_HISTORY) {
        conversation.splice(0, conversation.length - MAX_HISTORY);
      }
      messages.scrollTop = messages.scrollHeight;
      return replyEl;
    }

    const typing = addMessage(
      '<span class="chatbot-typing" aria-label="Assistant is typing"><i></i><i></i><i></i></span>',
      "bot"
    );

    setBusy(true);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: clean,
          history: conversation.slice(-MAX_HISTORY)
        })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const detail = data.error || `Request failed (${response.status})`;
        const code = data.code ? ` [${data.code}]` : "";
        throw new Error(`${detail}${code}`);
      }

      if (!data.reply) {
        throw new Error("The assistant returned an empty response.");
      }

      typing.innerHTML = formatAnswer(data.reply);

      conversation.push(
        { role: "user", content: clean },
        { role: "assistant", content: data.reply }
      );

      if (conversation.length > MAX_HISTORY) {
        conversation.splice(
          0,
          conversation.length - MAX_HISTORY
        );
      }

    } catch (error) {
      console.error("Portfolio chatbot error:", error);

      if (error.message.includes("Failed to fetch")) {
        typing.textContent =
          "I couldn't connect to the AI service. Please try again.";
      } else {
        typing.textContent = `Chatbot error: ${error.message}`;
      }

    } finally {
      setBusy(false);

      input.focus();
      messages.scrollTop = messages.scrollHeight;
    }
  }

  // Chatbot launcher.
  launcher.addEventListener("click", () => {
    setOpen(!widget.classList.contains("is-open"));
  });

  // Close button.
  close.addEventListener("click", () => {
    setOpen(false);
  });

  // Submit chat message.
  form.addEventListener("submit", event => {
    event.preventDefault();
    send(input.value);
  });

  // Handle internal portfolio section links.
  messages.addEventListener("click", event => {
    const anchor = event.target.closest("[data-chat-nav]");

    if (anchor) {
      event.preventDefault();

      document
        .getElementById(anchor.dataset.chatNav)
        ?.scrollIntoView({ behavior: "smooth" });

      setOpen(false);
    }
  });

  // Handle quick action buttons.
  quickActions.addEventListener("click", event => {
    const button = event.target.closest("[data-chat-question]");

    if (button) {
      send(button.dataset.chatQuestion);
    }
  });

  // Close chatbot using Escape key.
  document.addEventListener("keydown", event => {
    if (
      event.key === "Escape" &&
      widget.classList.contains("is-open")
    ) {
      setOpen(false);
    }
  });

})();
