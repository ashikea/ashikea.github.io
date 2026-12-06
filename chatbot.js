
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
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const conversation = [];
  const MAX_HISTORY = 12;

  let busy = false;
  let activeTyper = null;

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
      /\bmailto:([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})/gi,
      (_match, email) => safeLink(email, `mailto:${email}`)
    );

    // Make plain email addresses clickable and open Gmail Compose.
    output = output.replace(
      /(?<![\w"'>])([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})(?![\w"' <])/gi,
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

  const OFF_TOPIC_REPLY = [
    "Ask only these type of topic no other.",
    "",
    "Please ask only about **Software Testing**, **QA Engineering**, **Software Development**, or **Ashik E A's Portfolio**."
  ].join("\n");

  const GREETING_REPLY = [
    "Hello! I'm **Ashik's Assistant**.",
    "",
    "You can ask me about:",
    "- **Software Testing & QA Engineering** (Manual, STLC, Selenium, Playwright, Postman, JMeter, JIRA)",
    "- **Software Development** (Java, Python, JavaScript, Django, PHP, SQL, REST APIs, Git)",
    "- **Ashik E A's Portfolio** using the quick buttons below"
  ].join("\n");

  const QUICK_REPLIES = {
    skills: [
      "Here are **Ashik E A's core skills**:",
      "",
      "- **Software Testing & QA**: Manual Testing, Functional, Smoke, Sanity, Regression, Retesting, Mobile Testing, Bug Reporting, Equivalence Partitioning, Boundary Value Analysis",
      "- **Automation & API/Performance**: Selenium WebDriver, Playwright, TestNG, Maven, POM, Postman, Newman, REST APIs, JMeter",
      "- **Programming & Web/Mobile**: Java, Python, JavaScript, Django, PHP, C, C++, HTML5, CSS3, Android Studio",
      "- **Databases & Tools**: MySQL, SQL, MongoDB, Git, GitHub, JIRA, MS Excel, Linux",
      "",
      "View full details in [Skills](#skills)."
    ].join("\n"),

    experience: [
      "**Ashik E A's Work Experience:**",
      "",
      "1. **Software Testing Intern** — **Luminar Technolab** (*22/07/2026 – Present*): Designing and executing test cases for web and mobile applications across functional, smoke, sanity, and regression testing alongside Selenium, Playwright, TestNG, Postman, and JMeter workflows.",
      "2. **Android Development Intern** — **Grapesgenix Technical Solutions Pvt. Ltd.** (*Dec 2023 – Feb 2024*): Built Android application UI workflows, Java screens, and PHP REST API / MySQL backend integrations.",
      "",
      "Explore the timeline in [Experience](#experience)."
    ].join("\n"),

    projects: [
      "Here are all of **Ashik E A's projects**:",
      "",
      "1. **Eco Shop — Manual Testing Project** (*E-Commerce Application Testing*): Application analysis, test scenario preparation, test case creation, execution, defect tracking, and Excel test reporting.",
      "2. **LiveEvent — Full Stack Project** (*Event Management System with Emotion Detection*): Event booking platform with role-based dashboards, RESTful APIs, and NLP sentiment analysis (**Python, Django, MySQL, REST API, NLP**).",
      "3. **TiCare — Web Application** (*Pet Vaccination Management System*): Web application with CRUD workflows, automated vaccination reminders, and relational database design (**PHP, MySQL**).",
      "4. **Construction Helper — Android Application** (*Multi-Role Android Application*): Role-based access control and CRUD workflows connected to a PHP REST API (**Java, Android Studio, PHP, MySQL**).",
      "5. **Automation Test Simulator** (*Interactive QA Demo*): Simulated end-to-end flows in **Playwright** and **Selenium** covering checkout, auth, and coupon edge cases.",
      "",
      "See [Projects](#projects) or try the [Automation Test Simulator](#qa-tests)."
    ].join("\n"),

    education: [
      "**Ashik E A's Education:**",
      "",
      "1. **Master of Computer Applications (MCA)** — Nirmala College, Muvattupuzha (*2024 – 2026*) · **74.72%**",
      "2. **Bachelor of Computer Applications (BCA)** — Mar Osthatheos College, Perumpilavu (*2021 – 2024*) · **65%**",
      "3. **Higher Secondary (+2)** — Concord E.H.S.S (*2019 – 2021*) · **80.25%**",
      "4. **SSLC** — DePaul E.M.H.S.S (*2019*) · **87%**",
      "",
      "View cards in [Education](#education)."
    ].join("\n"),

    certifications: [
      "**Ashik E A's Certifications:**",
      "",
      "1. **Advanced AI & ML Program** — TECHY SPOT (*2025*, ELITE Grade for 5-day bootcamp)",
      "2. **Python for Data Science** — NPTEL (*2025*)",
      "3. **Android Development Internship** — Grapesgenix Technical Solutions Pvt. Ltd. (*2024*)",
      "",
      "See credentials in [Certifications](#certifications)."
    ].join("\n"),

    contact: [
      "**Contact Ashik E A:**",
      "",
      "- **Email**: [Email Ashik](mailto:ashikea96@gmail.com)",
      "- **GitHub**: [GitHub Profile](https://github.com/ashikea)",
      "- **LinkedIn**: [LinkedIn Profile](https://linkedin.com/in/ashikea96)",
      "- **Location**: Thrissur, Kerala",
      "",
      "Send a direct message in [Contact](#contact)."
    ].join("\n"),

    qa_help: [
      "**Software Testing Life Cycle (STLC) — Step by Step:**",
      "",
      "1. **Requirement Analysis**: Review specifications to identify testable features (e.g., e-commerce checkout rules).",
      "2. **Test Planning**: Define scope, test environment, schedule, and tools like **Selenium**, **Playwright**, or **JMeter**.",
      "3. **Test Case Design**: Write positive, negative, and boundary test cases (e.g., valid card vs. expired card).",
      "4. **Environment Setup**: Prepare staging builds, test accounts, and test data.",
      "5. **Test Execution**: Run tests, log actual vs. expected results, and report bugs in **JIRA**.",
      "6. **Test Closure**: Track fix verification (retesting/regression) and finalize the summary test report.",
      "",
      "Ask any follow-up on **QA**, **Selenium**, **Playwright**, **Postman**, **SQL**, or **Software Development**!"
    ].join("\n")
  };

  function matchQuickReplyKey(text, explicitTopic) {
    if (explicitTopic && QUICK_REPLIES[explicitTopic]) {
      return explicitTopic;
    }

    const q = String(text || "").trim().toLowerCase();
    if (/^(what are )?ashik'?s skills\??$|^skills$/i.test(q)) return "skills";
    if (/^(tell me about )?ashik'?s experience$|^experience$/i.test(q)) return "experience";
    if (/^(show me )?ashik'?s projects$|^projects?$/i.test(q)) return "projects";
    if (/^(tell me about )?ashik'?s education$|^education$/i.test(q)) return "education";
    if (/^(show )?(licenses and )?certifications?$|^certificates?$/i.test(q)) return "certifications";
    if (/^(how can i )?contact( ashik)?\??$|^email$/i.test(q)) return "contact";
    if (/^qa help$|^explain the software testing life cycle \(stlc\) with a practical example\.?$/i.test(q)) return "qa_help";

    if (/\bprojects?\b/i.test(q)) {
      const mentionsSingleProject = /\b(eco\s*shop|live\s*event|ticare|construction\s*helper)\b/i.test(q);
      const asksConceptualQa = /\b(stlc|sdlc|test\s*plan|difference|explain\s+(testing|manual|automation))\b/i.test(q);
      if (!mentionsSingleProject && !asksConceptualQa) return "projects";
    }

    return null;
  }

  const ALLOWED_TOPIC_REGEX = /\b(ashik|portfolio|resume|cv|hire|contact|email|linkedin|github|thrissur|luminar|grapesgenix|eco\s*shop|live\s*event|ticare|construction\s*helper|about\s+ashik|experience|education|mca|bca|sslc|certificat\w*|skill\w*|project\w*|software|testing|tester|test\s*case\w*|test\s*scenario\w*|test\s*plan\w*|test\s*strateg\w*|test\s*data|test\s*suite|test\s*script|test\s*report|qa|qc|qe|quality\s*assurance|sdet|sdlc|stlc|manual|automation|selenium|webdriver|playwright|postman|newman|jmeter|jira|testng|junit|pytest|cucumber|bdd|tdd|pom|page\s*object|xpath|locator\w*|assertion\w*|regression|retest\w*|smoke|sanity|functional|non-functional|integration|unit\s*test\w*|system\s*test\w*|uat|exploratory|ad\s*hoc|black\s*box|white\s*box|grey\s*box|static\s*test\w*|dynamic\s*test\w*|verif\w*|validat\w*|bug\w*|defect\w*|severity|priority|rtm|traceability|equivalence|boundary\s*value|bva|decision\s*table|state\s*transition|performance\s*test\w*|load\s*test\w*|stress\s*test\w*|spike\s*test\w*|security\s*test\w*|usability|compatibility|accessibility|cross\s*browser|mobile\s*test\w*|agile|scrum|sprint|kanban|ci\s*\/?\s*cd|jenkins|developer|development|program\w*|coding|code|script\w*|algorithm\w*|data\s*structure\w*|oop|object\s*oriented|inheritance|polymorphism|encapsulation|abstraction|interface|exception|async|await|java|python|javascript|typescript|php|django|flask|react|node\w*|spring|android|html5?|css3?|dom|api\w*|rest\w*|json|xml|http\w*|endpoint\w*|backend|frontend|full\s*stack|database\w*|sql|mysql|postgres\w*|mongodb|nosql|crud|query|queries|join\w*|stored\s*procedure|git|version\s*control|branch|merge|commit|docker|linux|debug\w*|refactor\w*|maven|gradle|npm|ide|vs\s*code|excel|ai\s*in\s*testing|who\s+are\s+you|your\s+name)\b/i;

  const SHORT_GREETING_REGEX = /^(hi|hello|hey|good\s*(morning|afternoon|evening)|help|menu|topics?)[\s!?.]*$/i;
  const FOLLOW_UP_REGEX = /\b(example|more|detail\w*|explain|clarify|step\w*|difference|compare|comparison|sample|syntax|why|how)\b/i;
  const CLEAR_OFF_TOPIC_REGEX = /\b(weather|forecast|temperature|cricket|ipl|football|soccer|world\s*cup|movie\w*|film\w*|song\w*|music|lyrics|actor|actress|celebrity|recipe\w*|cook\w*|biryani|pizza|food|diet|gym|workout|politic\w*|election\w*|president|prime\s*minister|war|stock\s*market|bitcoin|crypto|astrology|horoscope|zodiac|joke\w*|poem|shayari|story|stories|riddle|girlfriend|boyfriend|crush|love\s*advice|capital\s+of|history\s+of\s+india|biology|chemistry|physics\s+exam)\b/i;

  function isGreetingOnly(text) {
    return SHORT_GREETING_REGEX.test(String(text || "").trim());
  }

  function isAllowedTopic(text, history) {
    const clean = String(text || "").trim();
    if (!clean) return false;
    if (ALLOWED_TOPIC_REGEX.test(clean)) return true;
    if (CLEAR_OFF_TOPIC_REGEX.test(clean)) return false;
    if (history.length > 0 && clean.length <= 65 && FOLLOW_UP_REGEX.test(clean)) {
      return true;
    }
    return false;
  }

  function scrollToBottomIfNear() {
    const distance = messages.scrollHeight - messages.scrollTop - messages.clientHeight;
    if (distance < 72) {
      messages.scrollTop = messages.scrollHeight;
    }
  }

  function stopActiveTyping(completeRemaining = true) {
    if (!activeTyper) return;
    activeTyper.stop(completeRemaining);
    activeTyper = null;
  }

  // Slow character-by-character typewriter preserving formatted HTML blocks & links.
  function typeFormattedAnswer(bubble, markdown, onDone) {
    stopActiveTyping(true);

    const renderedHTML = formatAnswer(markdown);
    if (reducedMotion) {
      bubble.innerHTML = renderedHTML;
      messages.scrollTop = messages.scrollHeight;
      if (onDone) onDone();
      return;
    }

    const temp = document.createElement("div");
    temp.innerHTML = renderedHTML;

    const blocks = temp.querySelectorAll("p, h3, h4, ul, ol, li, br");
    blocks.forEach((el) => el.classList.add("is-typing-pending"));

    const walker = document.createTreeWalker(temp, NodeFilter.SHOW_TEXT);
    const segments = [];
    let currentTextNode;

    while ((currentTextNode = walker.nextNode())) {
      const value = currentTextNode.nodeValue || "";
      if (!value) continue;

      const parentEl = currentTextNode.parentElement;
      const blockEl = parentEl ? parentEl.closest("li, p, h3, h4") : null;
      const listEl = parentEl ? parentEl.closest("ul, ol") : null;

      currentTextNode.nodeValue = "";
      segments.push({
        node: currentTextNode,
        fullText: value,
        length: value.length,
        blockEl,
        listEl
      });
    }

    bubble.innerHTML = "";
    while (temp.firstChild) {
      bubble.appendChild(temp.firstChild);
    }

    if (!segments.length) {
      if (onDone) onDone();
      return;
    }

    const totalLength = segments.reduce((sum, seg) => sum + seg.length, 0);
    const charsPerTick = totalLength > 680 ? 2 : 1;
    const tickDelayMs = 28;

    let segIdx = 0;
    let charIdx = 0;
    let activeBlock = null;
    let timerId = 0;
    let finished = false;

    const revealLineBreaksBefore = (node) => {
      let cur = node;
      while (cur && cur !== bubble) {
        let prev = cur.previousSibling;
        while (prev && prev.nodeType === Node.TEXT_NODE && !prev.nodeValue) {
          prev = prev.previousSibling;
        }
        if (prev && prev.nodeName === "BR") {
          prev.classList.remove("is-typing-pending");
          break;
        }
        cur = cur.parentElement;
      }
    };

    const cleanupCursor = () => {
      if (activeBlock) {
        activeBlock.classList.remove("is-typing-active");
        activeBlock = null;
      }
    };

    const finishAll = (notifyDone = true) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timerId);
      segments.forEach((seg) => {
        seg.node.nodeValue = seg.fullText;
        if (seg.listEl) seg.listEl.classList.remove("is-typing-pending");
        if (seg.blockEl) seg.blockEl.classList.remove("is-typing-pending");
      });
      bubble.querySelectorAll(".is-typing-pending").forEach((el) => {
        el.classList.remove("is-typing-pending");
      });
      cleanupCursor();
      if (activeTyper && activeTyper.bubble === bubble) {
        activeTyper = null;
      }
      messages.scrollTop = messages.scrollHeight;
      if (notifyDone && onDone) onDone();
    };

    activeTyper = {
      bubble,
      stop: (completeRemaining) => {
        if (completeRemaining) {
          finishAll(true);
        } else {
          finished = true;
          window.clearTimeout(timerId);
          cleanupCursor();
          if (activeTyper && activeTyper.bubble === bubble) {
            activeTyper = null;
          }
        }
      }
    };

    const step = () => {
      if (finished) return;

      while (segIdx < segments.length && charIdx >= segments[segIdx].length) {
        segIdx += 1;
        charIdx = 0;
      }

      if (segIdx >= segments.length) {
        finishAll(true);
        return;
      }

      const seg = segments[segIdx];
      if (seg.listEl) seg.listEl.classList.remove("is-typing-pending");
      if (seg.blockEl) {
        seg.blockEl.classList.remove("is-typing-pending");
        if (activeBlock !== seg.blockEl) {
          if (activeBlock) activeBlock.classList.remove("is-typing-active");
          activeBlock = seg.blockEl;
          activeBlock.classList.add("is-typing-active");
        }
      }
      if (charIdx === 0) {
        revealLineBreaksBefore(seg.node);
      }

      charIdx = Math.min(seg.length, charIdx + charsPerTick);
      seg.node.nodeValue = seg.fullText.slice(0, charIdx);
      scrollToBottomIfNear();

      const lastChar = seg.fullText.charAt(charIdx - 1);
      const extraPause = /[.!?:\n]/.test(lastChar) ? 52 : lastChar === "," ? 22 : 0;
      timerId = window.setTimeout(step, tickDelayMs + extraPause);
    };

    messages.scrollTop = messages.scrollHeight;
    timerId = window.setTimeout(step, 80);
  }

  function respondWithSlowType(bubble, replyText, userClean, storeInHistory = true) {
    if (storeInHistory) {
      conversation.push(
        { role: "user", content: userClean },
        { role: "assistant", content: replyText }
      );
      if (conversation.length > MAX_HISTORY) {
        conversation.splice(0, conversation.length - MAX_HISTORY);
      }
    }
    typeFormattedAnswer(bubble, replyText);
  }

  // Send a message to local topic/quick-reply handlers or the Groq backend.
  async function send(question, explicitTopic = null) {
    const clean = String(question || "").trim();

    if (!clean || busy) return;

    stopActiveTyping(true);
    addMessage(clean, "user");
    input.value = "";

    const quickKey = matchQuickReplyKey(clean, explicitTopic);
    if (quickKey && QUICK_REPLIES[quickKey]) {
      const bubble = addMessage("", "bot");
      respondWithSlowType(bubble, QUICK_REPLIES[quickKey], clean, true);
      return;
    }

    if (isGreetingOnly(clean)) {
      const bubble = addMessage("", "bot");
      respondWithSlowType(bubble, GREETING_REPLY, clean, false);
      return;
    }

    if (!isAllowedTopic(clean, conversation)) {
      const bubble = addMessage("", "bot");
      respondWithSlowType(bubble, OFF_TOPIC_REPLY, clean, false);
      return;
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

      respondWithSlowType(typing, data.reply, clean, true);

    } catch (error) {
      console.error("Portfolio chatbot error:", error);

      if (error.message.includes("Failed to fetch")) {
        typeFormattedAnswer(
          typing,
          "I couldn't connect to the AI service right now. Please try a **quick topic** above or ask again shortly."
        );
      } else {
        typeFormattedAnswer(typing, `Chatbot error: ${error.message}`);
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
      send(button.dataset.chatQuestion, button.dataset.chatTopic || null);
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
