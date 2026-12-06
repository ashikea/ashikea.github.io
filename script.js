/* =========================================================
   ASHIK — BURGUNDY LIQUID PORTFOLIO
   Smooth navigation, scroll reveal, droplets and liquid hover
========================================================= */

(() => {
    "use strict";

    const reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
    ).matches;

    const $ = (selector, context = document) =>
        context.querySelector(selector);

    const $$ = (selector, context = document) =>
        [...context.querySelectorAll(selector)];



    /* =========================================================
       PAGE LOADER
       Lightweight welcome screen. It never waits on every image/font to
       finish: the page becomes interactive first, then the loader fades.
    ========================================================= */

    const pageLoader = $("#pageLoader");

    if (pageLoader) {
        const startedAt = performance.now();
        const minimumDisplay = reducedMotion ? 3500 : 3500;
        let loaderClosed = false;

        const hidePageLoader = () => {
            if (loaderClosed) return;
            loaderClosed = true;

            const elapsed = performance.now() - startedAt;
            const wait = Math.max(0, minimumDisplay - elapsed);

            window.setTimeout(() => {
                pageLoader.classList.add("hidden");
                pageLoader.setAttribute("aria-hidden", "true");
                document.body.classList.remove("is-loading");
                window.dispatchEvent(new CustomEvent("portfolio:ready"));

                window.setTimeout(() => {
                    pageLoader.remove();
                }, reducedMotion ? 0 : 420);
            }, wait);
        };

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", hidePageLoader, { once: true });
        } else {
            hidePageLoader();
        }

        // Hard safety limit: the loader cannot delay the page for more than 1.6s.
        window.setTimeout(hidePageLoader, 5000);
    }


    /* =========================================================
       LIGHT / DARK MODE SLIDER
       The range control is keyboard, pointer and touch accessible.
    ========================================================= */

    const themeRange = $("#themeRange");
    const themeSlider = $("#themeSlider");
    const root = document.documentElement;

    let savedTheme = null;
    try {
        savedTheme = localStorage.getItem("ashik-theme");
    } catch (error) {
        savedTheme = null;
    }

    const prefersDark = window.matchMedia
        ? window.matchMedia("(prefers-color-scheme: dark)").matches
        : false;

    const applyTheme = (theme, persist = false) => {
        const resolved = theme === "dark" ? "dark" : "light";
        const dark = resolved === "dark";

        root.setAttribute("data-theme", resolved);
        root.style.colorScheme = resolved;

        if (themeRange) {
            themeRange.value = dark ? "1" : "0";
            themeRange.setAttribute("aria-valuetext", dark ? "Dark mode" : "Light mode");
        }

        if (persist) {
            try {
                localStorage.setItem("ashik-theme", resolved);
            } catch (error) {
                // Theme switching still works when storage is unavailable.
            }
        }
    };

    const initialTheme =
        savedTheme === "dark" || savedTheme === "light"
            ? savedTheme
            : (prefersDark ? "dark" : "light");

    applyTheme(initialTheme);

    if (themeRange) {
        let transitionTimer;

        themeRange.addEventListener("input", () => {
            const nextTheme = Number(themeRange.value) >= 1 ? "dark" : "light";
            const currentTheme = root.getAttribute("data-theme") || "light";

            if (nextTheme === currentTheme) return;

            root.classList.add("theme-changing");
            applyTheme(nextTheme, true);

            window.clearTimeout(transitionTimer);
            transitionTimer = window.setTimeout(() => {
                root.classList.remove("theme-changing");
            }, 520);
        });

        themeRange.addEventListener("change", () => {
            const nextTheme = Number(themeRange.value) >= 1 ? "dark" : "light";
            applyTheme(nextTheme, true);
        });
    }

    /* =========================================================
       FOOTER YEAR
    ========================================================= */

    const year = $("#year");

    if (year) {
        year.textContent = new Date().getFullYear();
    }


    /* =========================================================
       NAVBAR SCROLL STATE
    ========================================================= */

    const header = $("#siteHeader");
    let scrollSpyLockedUntil = 0;
    let cachedHeaderHeight = header ? header.offsetHeight : 0;

    /* Keep the fixed header from covering section content. */
    const syncHeaderSpace = () => {
        if (!header) return;
        cachedHeaderHeight = header.offsetHeight;
        document.documentElement.style.setProperty(
            '--header-space',
            `${cachedHeaderHeight + 12}px`
        );
    };

    if (header) {
        const navListEl = $("#navList");
        let headerScrolled = false;
        let headerHidden = false;
        let headerHovered = false;
        let headerTicking = false;
        let scrollStopTimer = 0;
        let scrollingClassTimer = 0;

        header.addEventListener("pointerenter", () => {
            headerHovered = true;
            setHeaderHidden(false);
        }, { passive: true });

        header.addEventListener("pointerleave", () => {
            headerHovered = false;
        }, { passive: true });

        const setHeaderHidden = (hidden) => {
            if (hidden === headerHidden) return;
            headerHidden = hidden;
            header.classList.toggle("is-hidden", hidden);
        };

        const markScrolling = () => {
            if (!document.documentElement.classList.contains("is-scrolling")) {
                document.documentElement.classList.add("is-scrolling");
            }
            window.clearTimeout(scrollingClassTimer);
            scrollingClassTimer = window.setTimeout(() => {
                document.documentElement.classList.remove("is-scrolling");
            }, 180);
        };

        const scheduleHeaderReveal = () => {
            window.clearTimeout(scrollStopTimer);
            scrollStopTimer = window.setTimeout(() => {
                setHeaderHidden(false);
                document.documentElement.classList.remove("is-scrolling");
            }, 200);
        };

        const updateHeader = (isInitial = false) => {
            headerTicking = false;
            const currentY = window.scrollY;
            const next = currentY > 35;

            if (next !== headerScrolled) {
                headerScrolled = next;
                header.classList.toggle("scrolled", next);
            }

            if (isInitial) {
                setHeaderHidden(false);
                return;
            }

            markScrolling();

            const menuOpen = navListEl?.classList.contains("open");
            if (currentY <= 40 || menuOpen || headerHovered) {
                window.clearTimeout(scrollStopTimer);
                setHeaderHidden(false);
                return;
            }

            if (performance.now() >= scrollSpyLockedUntil) {
                setHeaderHidden(true);
            }

            scheduleHeaderReveal();
        };

        updateHeader(true);

        window.addEventListener("scroll", () => {
            if (headerTicking) return;
            headerTicking = true;
            window.requestAnimationFrame(() => updateHeader(false));
        }, { passive: true });

        window.addEventListener("scrollend", () => {
            window.clearTimeout(scrollStopTimer);
            window.clearTimeout(scrollingClassTimer);
            setHeaderHidden(false);
            document.documentElement.classList.remove("is-scrolling");
        }, { passive: true });
    }

    syncHeaderSpace();
    window.addEventListener("resize", syncHeaderSpace, { passive: true });
    window.addEventListener("load", syncHeaderSpace, { once: true });


    /* =========================================================
       MOBILE NAVIGATION
    ========================================================= */

    const navToggle = $("#navToggle");
    const navList = $("#navList");

    if (navToggle && navList) {

        const closeMenu = () => {
            navToggle.setAttribute("aria-expanded", "false");
            navList.classList.remove("open");
        };

        const toggleMenu = () => {
            const opened =
                navToggle.getAttribute("aria-expanded") === "true";

            navToggle.setAttribute(
                "aria-expanded",
                String(!opened)
            );

            navList.classList.toggle("open", !opened);
        };

        navToggle.addEventListener("click", toggleMenu);

        $$(".nav-link", navList).forEach((link) => {
            link.addEventListener("click", closeMenu);
        });

        document.addEventListener("click", (event) => {

            if (!navList.classList.contains("open")) {
                return;
            }

            if (
                navList.contains(event.target) ||
                navToggle.contains(event.target)
            ) {
                return;
            }

            closeMenu();
        });

        document.addEventListener("keydown", (event) => {

            if (
                event.key === "Escape" &&
                navList.classList.contains("open")
            ) {
                closeMenu();
                navToggle.focus();
            }
        });

        window.addEventListener("resize", () => {

            if (window.innerWidth > 900) {
                closeMenu();
            }

        });
    }


    /* =========================================================
       SMOOTH SCROLL
    ========================================================= */

    const scrollToTarget = (target) => {

        if (!target) {
            return;
        }

        const headerOffset = cachedHeaderHeight
            ? cachedHeaderHeight + 18
            : 0;

        const targetTop =
            target.getBoundingClientRect().top +
            window.scrollY -
            headerOffset;

        window.scrollTo({
            top: Math.max(0, targetTop),
            behavior: reducedMotion ? "auto" : "smooth"
        });
    };


    const qaScrollCue = document.querySelector('.qa-scroll-cue');


    $$('a[href^="#"]').forEach((link) => {

        link.addEventListener("click", (event) => {

            const hash = link.getAttribute("href");

            if (!hash || hash === "#" || hash.length < 2) {
                return;
            }

            const target = document.querySelector(hash);

            if (!target) {
                return;
            }

            event.preventDefault();

            scrollSpyLockedUntil = performance.now() + 850;
            scrollToTarget(target);

            if (hash === '#qa-showcase' && typeof window.replayQaHeadline === 'function') {
                window.setTimeout(() => window.replayQaHeadline(), reducedMotion ? 0 : 420);
            } else if (hash === '#about' && typeof window.replayAboutTyping === 'function') {
                window.setTimeout(() => window.replayAboutTyping(), reducedMotion ? 0 : 420);
            }

            history.pushState(
                null,
                "",
                hash
            );
        });

    });


    /* =========================================================
       ACTIVE NAVIGATION
       Cached section positions on scroll. Desktop uses a moving pill;
       mobile uses the active link's own burgundy surface.
    ========================================================= */

    const sections = $$('main section[id]');
    const navLinks = $$('.nav-link');
    const navIndicator = $('.nav-indicator');

    if (sections.length && navLinks.length && navList) {

        const linkById = new Map();

        navLinks.forEach((link) => {
            const href = link.getAttribute('href');
            if (href && href.startsWith('#') && href.length > 1) {
                linkById.set(href.slice(1), link);
            }
        });

        let sectionTops = [];
        let cachedMaxScroll = 0;
        let cachedViewportHeight = window.innerHeight;
        let activeId = '';
        let scrollTicking = false;
        let layoutTimer = 0;

        const navNamePill = $('#navNamePill');
        let currentDisplayedName = '';
        let hoveredName = '';

        const updateNavName = (nextName) => {
            if (!navNamePill || !nextName || nextName === currentDisplayedName) return;
            currentDisplayedName = nextName;
            navNamePill.textContent = nextName;
            navNamePill.classList.remove('is-switching');
            window.requestAnimationFrame(() => {
                if (navNamePill.textContent === currentDisplayedName) {
                    navNamePill.classList.add('is-switching');
                }
            });
        };

        const getLinkLabel = (link) =>
            link ? ($('.nav-label', link)?.textContent?.trim() || link.getAttribute('aria-label') || '') : '';

        const moveIndicator = (link, immediate = false) => {
            if (!navIndicator || !link || window.innerWidth <= 900) return;

            const left = link.offsetLeft;
            const top = link.offsetTop;
            const width = link.offsetWidth;
            const height = link.offsetHeight;

            if (immediate) {
                navIndicator.style.transition = 'none';
            }

            navIndicator.style.transform = `translate3d(${left}px, ${top}px, 0)`;
            navIndicator.style.width = `${width}px`;
            navIndicator.style.height = `${height}px`;
            navIndicator.style.opacity = '1';

            if (immediate) {
                window.requestAnimationFrame(() => {
                    navIndicator.style.transition = '';
                });
            }
        };

        const setActive = (id, immediate = false) => {
            navLinks.forEach((link) => {
                const selected = link.getAttribute('href') === `#${id}`;
                link.classList.toggle('active', selected);
                if (selected) link.setAttribute('aria-current', 'page');
                else link.removeAttribute('aria-current');
            });

            const activeLink = linkById.get(id);
            moveIndicator(activeLink, immediate);
            if (!hoveredName) {
                updateNavName(getLinkLabel(activeLink));
            }
        };

        const cacheSectionTops = () => {
            const pageY = window.scrollY;
            cachedViewportHeight = window.innerHeight;
            cachedMaxScroll = Math.max(0, document.documentElement.scrollHeight - cachedViewportHeight);
            sectionTops = sections.map((section) => ({
                id: section.id,
                top: Math.round(section.getBoundingClientRect().top + pageY)
            }));
        };

        const currentSectionId = () => {
            if (!sectionTops.length) return sections[0].id;

            const marker = window.scrollY + cachedHeaderHeight + Math.min(130, cachedViewportHeight * 0.18);
            let current = sectionTops[0].id;

            for (let i = sectionTops.length - 1; i >= 0; i--) {
                if (sectionTops[i].top <= marker) {
                    current = sectionTops[i].id;
                    break;
                }
            }

            if (window.scrollY >= cachedMaxScroll - 8) {
                current = sectionTops[sectionTops.length - 1].id;
            }

            return current;
        };

        const updateActive = () => {
            if (performance.now() < scrollSpyLockedUntil) {
                scrollTicking = false;
                return;
            }

            const id = currentSectionId();

            if (id !== activeId) {
                activeId = id;
                setActive(id);
            }

            scrollTicking = false;
        };

        const onScroll = () => {
            if (scrollTicking) return;
            scrollTicking = true;
            requestAnimationFrame(updateActive);
        };

        const refreshLayout = () => {
            cacheSectionTops();
            const id = activeId || currentSectionId();
            if (id) setActive(id, true);
        };

        // Initial measurement after fonts/layout have settled.
        cacheSectionTops();
        activeId = currentSectionId();
        setActive(activeId, true);

        window.addEventListener('scroll', onScroll, { passive: true });

        window.addEventListener('resize', () => {
            window.clearTimeout(layoutTimer);
            layoutTimer = window.setTimeout(refreshLayout, 120);
        }, { passive: true });

        window.addEventListener('load', refreshLayout, { once: true });
        document.fonts?.ready?.then(refreshLayout);

        if ('ResizeObserver' in window) {
            let bodyResizeTimer = 0;
            const bodyObserver = new ResizeObserver(() => {
                window.clearTimeout(bodyResizeTimer);
                bodyResizeTimer = window.setTimeout(refreshLayout, 180);
            });
            bodyObserver.observe(document.body);
        }

        const unlockScrollSpy = () => {
            scrollSpyLockedUntil = 0;
        };

        window.addEventListener('wheel', unlockScrollSpy, { passive: true });
        window.addEventListener('touchstart', unlockScrollSpy, { passive: true });

        navLinks.forEach((link) => {
            const labelText = getLinkLabel(link);

            link.addEventListener('mouseenter', () => {
                hoveredName = labelText;
                updateNavName(labelText);
            });

            link.addEventListener('focus', () => {
                hoveredName = labelText;
                updateNavName(labelText);
            });

            link.addEventListener('click', () => {
                const href = link.getAttribute('href');
                if (!href || !href.startsWith('#') || href.length < 2) return;
                scrollSpyLockedUntil = performance.now() + 850;
                activeId = href.slice(1);
                hoveredName = labelText;
                setActive(activeId);
                updateNavName(labelText);
            });
        });

        navList.addEventListener('mouseleave', () => {
            hoveredName = '';
            updateNavName(getLinkLabel(linkById.get(activeId)));
        });

        navList.addEventListener('focusout', (event) => {
            if (!navList.contains(event.relatedTarget)) {
                hoveredName = '';
                updateNavName(getLinkLabel(linkById.get(activeId)));
            }
        });
    }


    /* =========================================================
       SCROLL REVEAL
    ========================================================= */

    const revealItems = $$(".reveal");

    if (revealItems.length) {

        if (
            reducedMotion ||
            !("IntersectionObserver" in window)
        ) {

            revealItems.forEach((item) => {
                item.classList.add("in-view");
            });

        } else {

            const counters = new WeakMap();

            revealItems.forEach((item) => {

                const parent = item.parentElement;

                const current =
                    counters.get(parent) || 0;

                const delay =
                    Math.min(current * 0.04, 0.14);

                item.style.setProperty(
                    "--rd",
                    `${delay}s`
                );

                counters.set(parent, current + 1);

            });


            const revealObserver =
                new IntersectionObserver(
                    (entries, observer) => {

                        entries.forEach((entry) => {

                            if (!entry.isIntersecting) {
                                return;
                            }

                            entry.target.classList.add(
                                "in-view"
                            );

                            observer.unobserve(
                                entry.target
                            );

                        });

                    },
                    {
                        rootMargin:
                            "70px 0px 45px 0px",
                        threshold: 0.01
                    }
                );


            revealItems.forEach((item) => {
                revealObserver.observe(item);
            });
        }
    }


    /* =========================================
   FLOATING WATER DROPLETS
========================================= */

const particleLayer = document.querySelector(".particles");

const createParticles = () => {

    if (!particleLayer) return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return;
    }

    particleLayer.replaceChildren();

    const isMobile = window.matchMedia("(max-width: 700px)").matches;
    const isTablet = window.matchMedia("(max-width: 1100px)").matches;

    // Responsive particle count
    const particleCount = isMobile ? 14 : isTablet ? 20 : 28;

    const fragment = document.createDocumentFragment();

    for (let i = 0; i < particleCount; i++) {

        const particle = document.createElement("span");

        particle.className = "particle";

        const size = isMobile
            ? Math.random() * 2.2 + 3.2
            : Math.random() * 3.2 + 4.2;

        const left = Math.random() * 100;

        const duration = Math.random() * 8 + 15;

        const delay = Math.random() * duration;

        const opacity = Math.random() * 0.07 + 0.09;

        const drift = Math.random() * 5 - 2.5;

        particle.style.cssText = `
            width: ${size}px;
            height: ${size}px;
            left: ${left}%;
        `;

        particle.style.setProperty(
            "--p-duration",
            `${duration}s`
        );

        particle.style.setProperty(
            "--p-opacity",
            opacity
        );

        particle.style.setProperty(
            "--p-drift",
            `${drift}vw`
        );

        particle.style.animationDelay = `-${delay}s`;

        fragment.appendChild(particle);
    }

    particleLayer.appendChild(fragment);
};

// Run after the browser has some idle time
const scheduleParticles =
    window.requestIdleCallback ||
    (callback => setTimeout(callback, 900));

scheduleParticles(createParticles);


    /* =========================================================
       LIQUID HIGHLIGHT
       Pure CSS handles the highlight. No pointermove listeners are used,
       which removes a frequent source of main-thread work while scrolling.
    ========================================================= */



    /* =========================================================
       PREMIUM LIQUID MOUSE POINTER
       One RAF loop, transform-only movement, desktop/fine pointer.
    ========================================================= */

    if (!reducedMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {

        const pointer = document.createElement("div");
        pointer.className = "pointer-visual";
        pointer.setAttribute("aria-hidden", "true");
        pointer.innerHTML = `
            <span class="pointer-ring"></span>
            <span class="pointer-dot"></span>
            <span class="pointer-ripple"></span>
        `;

        document.body.appendChild(pointer);
        document.documentElement.classList.add("has-custom-pointer");

        const ring = pointer.querySelector(".pointer-ring");
        const dot = pointer.querySelector(".pointer-dot");
        const ripple = pointer.querySelector(".pointer-ripple");

        let mouseX = window.innerWidth / 2;
        let mouseY = window.innerHeight / 2;
        let ringX = mouseX;
        let ringY = mouseY;
        let rafId = 0;
        let pointerActive = false;

        const render = () => {
            // The dot follows the pointer directly.
            dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate3d(-50%, -50%, 0)`;

            const dx = mouseX - ringX;
            const dy = mouseY - ringY;
            const settled = Math.abs(dx) < 0.25 && Math.abs(dy) < 0.25;

            if (settled) {
                ringX = mouseX;
                ringY = mouseY;
            } else {
                // The ring follows with a small, smooth spring-like delay.
                ringX += dx * 0.17;
                ringY += dy * 0.17;
            }

            ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate3d(-50%, -50%, 0)`;
            ripple.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate3d(-50%, -50%, 0)`;

            if (pointerActive && !settled) {
                rafId = window.requestAnimationFrame(render);
            } else {
                rafId = 0;
            }
        };

        const wake = () => {
            if (!pointerActive) {
                pointerActive = true;
                pointer.classList.add("visible");
            }

            if (!rafId) {
                rafId = window.requestAnimationFrame(render);
            }
        };

        document.addEventListener("pointermove", (event) => {
            mouseX = event.clientX;
            mouseY = event.clientY;
            wake();
        }, { passive: true });

        document.addEventListener("pointerenter", (event) => {
            mouseX = event.clientX;
            mouseY = event.clientY;
            wake();
        }, { passive: true });

        document.addEventListener("pointerover", (event) => {
            const interactive = event.target.closest(
                "a, button, input, textarea, select, .liquid, .project-card, .skill-card, .experience-card"
            );

            if (interactive) {
                pointer.classList.add("pointer-hover");
            }
        }, { passive: true });

        document.addEventListener("pointerout", (event) => {
            const from = event.target.closest(
                "a, button, input, textarea, select, .liquid, .project-card, .skill-card, .experience-card"
            );

            if (!from) return;

            const to = event.relatedTarget;
            if (to && from.contains(to)) return;

            pointer.classList.remove("pointer-hover");
        }, { passive: true });

        document.addEventListener("pointerdown", () => {
            pointer.classList.add("clicking");

            ripple.classList.remove("play");
            void ripple.offsetWidth;
            ripple.classList.add("play");
        }, { passive: true });

        document.addEventListener("pointerup", () => {
            pointer.classList.remove("clicking");
        }, { passive: true });

        window.addEventListener("blur", () => {
            pointer.classList.remove("visible", "pointer-hover", "clicking");
            pointerActive = false;
            if (rafId) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
            }
        });
    }


        /* =========================================================
   CONTACT FORM — WEB3FORMS
   Validation + real email submission
========================================================= */

const form = $("#contactForm");
const note = $("#formNote");

if (form && note) {

    const name = $("#name", form);
    const email = $("#email", form);
    const message = $("#message", form);
    const autoMessageBtn = $("#autoMessageBtn", form);
    const submitButton = $('button[type="submit"]', form);
    const deliveryTrack = $("#contactDelivery");
    const deliveryDestLabel = deliveryTrack ? $(".delivery-dest-label", deliveryTrack) : null;
    let deliveryHideTimer = 0;

    const defaultMessageTemplates = [
        (sender) =>
            `Hi Ashik,\n\nI visited your portfolio and would like to connect regarding QA Engineering / Software Testing opportunities.${sender ? `\n\nBest regards,\n${sender}` : ""}`,
        (sender) =>
            `Hi Ashik,\n\nWe reviewed your QA automation and Software Engineering projects and would love to schedule a quick conversation.${sender ? `\n\nBest regards,\n${sender}` : ""}`,
        (sender) =>
            `Hi Ashik,\n\nI'm reaching out to discuss a potential testing or software development collaboration with you.${sender ? `\n\nBest regards,\n${sender}` : ""}`,
        (sender) =>
            `Hi Ashik,\n\nYour manual testing reports and Playwright/Selenium work look great. Let's connect when you're available.${sender ? `\n\nBest regards,\n${sender}` : ""}`
    ];

    let messageTemplateIndex = -1;
    let autoTypingTimer = 0;
    let isTypingAutoMessage = false;

    const buildDefaultMessage = (idx = 0) => {
        const sender = name ? name.value.trim() : "";
        const fn = defaultMessageTemplates[idx % defaultMessageTemplates.length];
        return fn(sender);
    };

    const syncSubmitState = () => {
        if (!submitButton) return;
        const hasMessage = Boolean(message && message.value.trim().length > 0);
        submitButton.disabled = isTypingAutoMessage || !hasMessage;
    };

    const stopAutoTyping = (sync = true) => {
        window.clearTimeout(autoTypingTimer);
        autoTypingTimer = 0;
        isTypingAutoMessage = false;
        autoMessageBtn?.classList.remove("is-typing");
        autoMessageBtn?.setAttribute("aria-busy", "false");
        if (sync) syncSubmitState();
    };

    const startAutoTyping = () => {
        if (!message) return;

        stopAutoTyping(false);
        messageTemplateIndex = (messageTemplateIndex + 1) % defaultMessageTemplates.length;

        const fullText = buildDefaultMessage(messageTemplateIndex);
        const tokens = fullText.match(/\S+\s*/g) || [fullText];

        message.value = "";
        message.classList.remove("invalid");
        message.removeAttribute("aria-invalid");
        clearNote();

        if (reducedMotion) {
            message.value = fullText;
            syncSubmitState();
            return;
        }

        isTypingAutoMessage = true;
        autoMessageBtn?.classList.add("is-typing");
        autoMessageBtn?.setAttribute("aria-busy", "true");
        syncSubmitState();

        let wordIndex = 0;
        const typeNextWord = () => {
            if (!isTypingAutoMessage) return;

            message.value += tokens[wordIndex];
            message.scrollTop = message.scrollHeight;
            wordIndex++;

            if (wordIndex < tokens.length) {
                autoTypingTimer = window.setTimeout(typeNextWord, 115);
            } else {
                stopAutoTyping(true);
            }
        };

        autoTypingTimer = window.setTimeout(typeNextWord, 90);
    };

    syncSubmitState();

    if (message) {
        message.addEventListener("input", () => {
            if (isTypingAutoMessage) {
                stopAutoTyping(true);
            } else {
                syncSubmitState();
            }
        });
    }

    if (autoMessageBtn) {
        autoMessageBtn.addEventListener("click", () => {
            startAutoTyping();
            message?.focus();
        });
    }

    const emailPattern =
        /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    const showNote = (messageText, type) => {
        note.textContent = messageText;

        note.classList.remove(
            "success",
            "error"
        );

        note.classList.add(type);
    };

    const clearNote = () => {
        note.textContent = "";

        note.classList.remove(
            "success",
            "error"
        );
    };

    const validateField = (
        field,
        valid
    ) => {
        if (!field) {
            return;
        }

        field.classList.toggle(
            "invalid",
            !valid
        );

        field.setAttribute(
            "aria-invalid",
            String(!valid)
        );
    };

    [name, email, message]
        .filter(Boolean)
        .forEach((field) => {
            field.addEventListener(
                "input",
                () => {
                    field.classList.remove("invalid");
                    field.removeAttribute("aria-invalid");
                    clearNote();
                }
            );
        });

    form.addEventListener(
        "submit",
        async (event) => {

            event.preventDefault();

            if (isTypingAutoMessage) {
                return;
            }

            const nameValue =
                name.value.trim();

            const emailValue =
                email.value.trim();

            const messageValue =
                message.value.trim();

            const nameValid =
                nameValue.length >= 2;

            const emailValid =
                emailPattern.test(emailValue);

            const messageValid =
                messageValue.length >= 10;

            validateField(name, nameValid);
            validateField(email, emailValid);
            validateField(message, messageValid);

            if (
                !nameValid ||
                !emailValid ||
                !messageValid
            ) {
                showNote(
                    "Please fill in all fields correctly.",
                    "error"
                );

                const firstInvalid =
                    [name, email, message]
                        .find(
                            (field) =>
                                field &&
                                field.classList.contains("invalid")
                        );

                if (firstInvalid) {
                    firstInvalid.focus();
                }

                return;
            }

            /*
             * The Access Key is already in index.html:
             * <input type="hidden" name="access_key" value="...">
             *
             * Read it from the form so it is not hard-coded twice.
             */
            const formData = new FormData(form);
            const accessKey = formData.get("access_key");

            if (
                !accessKey ||
                accessKey === "YOUR_ACCESS_KEY_HERE"
            ) {
                showNote(
                    "Please configure the Web3Forms Access Key.",
                    "error"
                );
                return;
            }

            const submitLabel = submitButton ? $(".btn-label", submitButton) : null;

            if (submitButton) {
                submitButton.disabled = true;
                submitButton.dataset.originalText =
                    (submitLabel ? submitLabel.textContent : submitButton.textContent);
                if (submitLabel) {
                    submitLabel.textContent = "Sending...";
                } else {
                    submitButton.textContent = "Sending...";
                }
            }

            if (deliveryTrack) {
                window.clearTimeout(deliveryHideTimer);
                deliveryTrack.classList.remove("is-active", "is-delivering", "is-delivered", "is-failed");
                if (deliveryDestLabel) deliveryDestLabel.textContent = "Ashik";
                window.requestAnimationFrame(() => {
                    deliveryTrack.classList.add("is-active");
                    window.requestAnimationFrame(() => {
                        deliveryTrack.classList.add("is-delivering");
                    });
                });
            }

            const sendStartedAt = performance.now();

            showNote(
                "Sending your message...",
                "success"
            );

            try {

                formData.set(
                    "subject",
                    "New Portfolio Contact Message"
                );

                formData.set(
                    "from_name",
                    "Ashik Portfolio"
                );

                const response =
                    await fetch(
                        "https://api.web3forms.com/submit",
                        {
                            method: "POST",
                            headers: {
                                "Accept": "application/json"
                            },
                            body: formData
                        }
                    );

                const result =
                    await response.json();

                if (
                    response.ok &&
                    result.success
                ) {
                    const elapsed = performance.now() - sendStartedAt;
                    const minTravelWait = reducedMotion ? 0 : Math.max(0, 2400 - elapsed);
                    if (minTravelWait > 0) {
                        await new Promise((r) => window.setTimeout(r, minTravelWait));
                    }

                    if (deliveryTrack) {
                        deliveryTrack.classList.remove("is-delivering", "is-failed");
                        deliveryTrack.classList.add("is-delivered");
                        if (deliveryDestLabel) deliveryDestLabel.textContent = "Delivered";
                        deliveryHideTimer = window.setTimeout(() => {
                            deliveryTrack.classList.remove("is-active", "is-delivered");
                            if (deliveryDestLabel) deliveryDestLabel.textContent = "Ashik";
                        }, 5200);
                    }

                    showNote(
                        "Message sent successfully! Thank you for contacting me.",
                        "success"
                    );

                    form.reset();
                    messageTemplateIndex = -1;
                    syncSubmitState();

                    [name, email, message]
                        .filter(Boolean)
                        .forEach((field) => {
                            field.classList.remove("invalid");
                            field.removeAttribute("aria-invalid");
                        });

                } else {
                    if (deliveryTrack) {
                        deliveryTrack.classList.remove("is-delivering", "is-delivered");
                        deliveryTrack.classList.add("is-failed");
                        if (deliveryDestLabel) deliveryDestLabel.textContent = "Failed";
                    }

                    showNote(
                        result.message ||
                        "Unable to send your message. Please try again.",
                        "error"
                    );
                }

            } catch (error) {
                if (deliveryTrack) {
                    deliveryTrack.classList.remove("is-delivering", "is-delivered");
                    deliveryTrack.classList.add("is-failed");
                    if (deliveryDestLabel) deliveryDestLabel.textContent = "Failed";
                }

                console.error(
                    "Web3Forms error:",
                    error
                );

                showNote(
                    "Something went wrong. Please check your internet connection and try again.",
                    "error"
                );

            } finally {

                if (submitButton) {
                    const original =
                        submitButton.dataset.originalText ||
                        "Send Message";
                    if (submitLabel) {
                        submitLabel.textContent = original;
                    } else {
                        submitButton.textContent = original;
                    }
                    syncSubmitState();
                }
            }
        }
    );
}


    /* =====================================================
       LIVE CALENDAR DATE & TIME WITH SECONDS (CONTACT)
    ===================================================== */

    const contactLiveClock = $("#contactLiveClock");

    if (contactLiveClock) {
        const weekdays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
        const pad2 = (n) => String(n).padStart(2, "0");

        const updateContactClock = () => {
            const now = new Date();
            const dayName = weekdays[now.getDay()];
            const dd = pad2(now.getDate());
            const mm = pad2(now.getMonth() + 1);
            const yyyy = now.getFullYear();

            let hours = now.getHours();
            const period = hours >= 12 ? "PM" : "AM";
            hours = hours % 12 || 12;

            const timeStr = `${pad2(hours)}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())} ${period}`;
            contactLiveClock.textContent = `${dayName}, ${dd}/${mm}/${yyyy} \u00b7 ${timeStr}`;
            contactLiveClock.setAttribute("datetime", now.toISOString());
        };

        updateContactClock();
        window.setInterval(updateContactClock, 1000);
    }

    /* =====================================================
       COPY CONTACT LINKS TO CLIPBOARD
    ===================================================== */

    const copyButtons = $$("[data-copy]");
    const copyLiveRegion = $("#copyLiveRegion");

    if (copyButtons.length) {
        const copyTextFallback = (text) => {
            const area = document.createElement("textarea");
            area.value = text;
            area.setAttribute("readonly", "");
            area.style.position = "fixed";
            area.style.opacity = "0";
            document.body.appendChild(area);
            area.select();
            let copied = false;
            try {
                copied = document.execCommand("copy");
            } catch (error) {
                copied = false;
            }
            area.remove();
            return copied;
        };

        const writeClipboard = async (text) => {
            if (navigator.clipboard && window.isSecureContext) {
                try {
                    await navigator.clipboard.writeText(text);
                    return true;
                } catch (error) {
                    return copyTextFallback(text);
                }
            }
            return copyTextFallback(text);
        };

        copyButtons.forEach((button) => {
            let resetTimer;
            const label = $(".copy-label", button);
            const defaultLabel = label ? label.textContent : "Copy";

            button.addEventListener("click", async () => {
                const value = button.dataset.copy;
                if (!value) return;

                const ok = await writeClipboard(value);
                if (!ok) return;

                button.classList.add("is-copied");
                if (label) {
                    label.textContent = "Copied!";
                }
                if (copyLiveRegion) {
                    copyLiveRegion.textContent = `Copied ${value} to clipboard.`;
                }

                window.clearTimeout(resetTimer);
                resetTimer = window.setTimeout(() => {
                    button.classList.remove("is-copied");
                    if (label) {
                        label.textContent = defaultLabel;
                    }
                }, 1800);
            });
        });
    }


    /* =====================================================
       AUTOMATION TESTING SIMULATOR
    ===================================================== */

    const qaSimulator = $("#qaSimulator");

    if (qaSimulator) {
        const fwButtons = $$("[data-qa-fw]", qaSimulator);
        const scenarioSelect = $("#qaScenarioSelect");
        const runBtn = $("#qaRunBtn");
        const resetBtn = $("#qaResetBtn");
        const statusDot = $("#qaStatusDot");
        const statusText = $("#qaStatusText");
        const counterSteps = $("#qaCounterSteps");
        const counterPass = $("#qaCounterPass");
        const counterFail = $("#qaCounterFail");
        const counterTime = $("#qaCounterTime");
        const fileNameEl = $("#qaFileName");
        const fwTagEl = $("#qaFwTag");
        const codeBlock = $("#qaCodeBlock");
        const stepList = $("#qaStepList");
        const browserUrl = $("#qaBrowserUrl");
        const browserBadge = $("#qaBrowserBadge");
        const browserStage = $("#qaBrowserStage");
        const consoleLog = $("#qaConsoleLog");

        const SCENARIOS = {
            checkout: {
                url: "https://ecoshop.test/products",
                files: {
                    playwright: { name: "eco-checkout.spec.ts", tag: "Playwright · TypeScript" },
                    selenium: { name: "EcoCheckoutTest.java", tag: "Selenium · TestNG" }
                },
                code: {
                    playwright: [
                        "test('Eco Shop cart & checkout flow', async ({ page }) => {",
                        "  await page.goto('/products');",
                        "  await page.getByPlaceholder('Search').fill('Bamboo Bottle');",
                        "  await page.getByRole('button', { name: 'Add to Cart' }).click();",
                        "  await expect(page.locator('#cart-count')).toHaveText('1');",
                        "  await page.getByRole('button', { name: 'Checkout' }).click();",
                        "  await expect(page.locator('.order-status')).toContainText('Confirmed');",
                        "});"
                    ],
                    selenium: [
                        "@Test public void verifyEcoShopCheckoutFlow() {",
                        "  driver.get(\"https://ecoshop.test/products\");",
                        "  driver.findElement(By.id(\"searchBox\")).sendKeys(\"Bamboo Bottle\");",
                        "  driver.findElement(By.cssSelector(\".add-cart-btn\")).click();",
                        "  Assert.assertEquals(cartBadge.getText(), \"1\");",
                        "  driver.findElement(By.id(\"checkoutBtn\")).click();",
                        "  Assert.assertTrue(orderStatus.getText().contains(\"Confirmed\"));",
                        "}"
                    ]
                },
                steps: [
                    {
                        title: "Navigate to Eco Shop catalog",
                        codeLine: 1,
                        ms: 340,
                        status: "pass",
                        log: "GET /products → 200 OK (DOM ready)",
                        ui: { badge: "LOADED", focus: "none", search: "", cart: 0, banner: "Catalog loaded · 24 eco products" }
                    },
                    {
                        title: "Search product: 'Bamboo Bottle'",
                        codeLine: 2,
                        ms: 420,
                        status: "pass",
                        log: "Typed 'Bamboo Bottle' → 1 matching item rendered",
                        ui: { badge: "SEARCHING", focus: "search", search: "Bamboo Bottle", cart: 0, banner: "1 product matched filter" }
                    },
                    {
                        title: "Click 'Add to Cart' action",
                        codeLine: 3,
                        ms: 390,
                        status: "pass",
                        log: "Triggered POST /api/cart/add → 201 Created",
                        ui: { badge: "UPDATED", focus: "add", search: "Bamboo Bottle", cart: 1, banner: "Bamboo Bottle added to cart" }
                    },
                    {
                        title: "Assert cart badge equals '1'",
                        codeLine: 4,
                        ms: 210,
                        status: "pass",
                        log: "Assertion passed: #cart-count === '1'",
                        ui: { badge: "ASSERT OK", focus: "cart", search: "Bamboo Bottle", cart: 1, banner: "Cart count verified (1 item)" }
                    },
                    {
                        title: "Submit checkout & verify order confirmation",
                        codeLine: 6,
                        ms: 510,
                        status: "pass",
                        log: "Order #ES-4092 confirmed · All assertions passed",
                        ui: { badge: "PASSED", focus: "checkout", search: "Bamboo Bottle", cart: 1, banner: "Order #ES-4092 Confirmed", success: true }
                    }
                ]
            },
            login: {
                url: "https://ecoshop.test/login",
                files: {
                    playwright: { name: "auth-validation.spec.ts", tag: "Playwright · TypeScript" },
                    selenium: { name: "AuthValidationTest.java", tag: "Selenium · TestNG" }
                },
                code: {
                    playwright: [
                        "test('Login validation & session flow', async ({ page }) => {",
                        "  await page.goto('/login');",
                        "  await page.getByRole('button', { name: 'Sign In' }).click();",
                        "  await expect(page.locator('.field-error')).toBeVisible();",
                        "  await page.fill('#email', 'qa.tester@ecoshop.test');",
                        "  await page.fill('#password', '••••••••••');",
                        "  await page.getByRole('button', { name: 'Sign In' }).click();",
                        "  await expect(page).toHaveURL(/dashboard/);",
                        "});"
                    ],
                    selenium: [
                        "@Test public void verifyLoginValidationFlow() {",
                        "  driver.get(\"https://ecoshop.test/login\");",
                        "  loginBtn.click();",
                        "  Assert.assertTrue(errorBanner.isDisplayed());",
                        "  emailInput.sendKeys(\"qa.tester@ecoshop.test\");",
                        "  passwordInput.sendKeys(\"••••••••••\");",
                        "  loginBtn.click();",
                        "  Assert.assertTrue(driver.getCurrentUrl().contains(\"dashboard\"));",
                        "}"
                    ]
                },
                steps: [
                    {
                        title: "Open /login page",
                        codeLine: 1,
                        ms: 310,
                        status: "pass",
                        log: "Loaded /login form · 2 required inputs detected",
                        ui: { mode: "login", badge: "LOADED", email: "", pw: "", msg: "Waiting for credentials", state: "idle" }
                    },
                    {
                        title: "Submit empty form to verify guard",
                        codeLine: 2,
                        ms: 280,
                        status: "pass",
                        log: "Empty submit blocked → inline validation visible",
                        ui: { mode: "login", badge: "GUARD OK", email: "", pw: "", msg: "Validation: Email & password required", state: "warn" }
                    },
                    {
                        title: "Fill valid QA test credentials",
                        codeLine: 4,
                        ms: 410,
                        status: "pass",
                        log: "Populated #email and masked #password fields",
                        ui: { mode: "login", badge: "TYPING", email: "qa.tester@ecoshop.test", pw: "••••••••••", msg: "Credentials entered", state: "idle" }
                    },
                    {
                        title: "Click Sign In & verify POST /auth/login",
                        codeLine: 6,
                        ms: 460,
                        status: "pass",
                        log: "POST /api/auth/login → 200 OK (JWT cookie set)",
                        ui: { mode: "login", badge: "AUTH 200", email: "qa.tester@ecoshop.test", pw: "••••••••••", msg: "Session token verified", state: "idle" }
                    },
                    {
                        title: "Assert redirect to /dashboard",
                        codeLine: 7,
                        ms: 290,
                        status: "pass",
                        log: "URL matched /dashboard · Welcome panel visible",
                        ui: { mode: "login", badge: "PASSED", email: "qa.tester@ecoshop.test", pw: "••••••••••", msg: "Signed in → /dashboard", state: "ok" }
                    }
                ]
            },
            coupon: {
                url: "https://ecoshop.test/cart",
                files: {
                    playwright: { name: "coupon-edge-case.spec.ts", tag: "Playwright · TypeScript" },
                    selenium: { name: "CouponEdgeCaseTest.java", tag: "Selenium · TestNG" }
                },
                code: {
                    playwright: [
                        "test('Reject malformed coupon code', async ({ page }) => {",
                        "  await page.goto('/cart');",
                        "  await page.fill('#couponCode', 'FREE-999%');",
                        "  await page.getByRole('button', { name: 'Apply' }).click();",
                        "  await expect(page.locator('.coupon-error')).toHaveText('Invalid code');",
                        "  await expect(page.locator('#order-total')).not.toContainText('NaN');",
                        "});"
                    ],
                    selenium: [
                        "@Test public void verifyInvalidCouponHandling() {",
                        "  driver.get(\"https://ecoshop.test/cart\");",
                        "  couponInput.sendKeys(\"FREE-999%\");",
                        "  applyBtn.click();",
                        "  Assert.assertEquals(couponError.getText(), \"Invalid code\");",
                        "  Assert.assertFalse(orderTotal.getText().contains(\"NaN\"));",
                        "}"
                    ]
                },
                steps: [
                    {
                        title: "Open cart with Rs. 649 item subtotal",
                        codeLine: 1,
                        ms: 320,
                        status: "pass",
                        log: "Loaded /cart · Initial subtotal: Rs. 649.00",
                        ui: { mode: "coupon", badge: "LOADED", coupon: "", total: "Rs. 649.00", msg: "Subtotal ready", state: "idle" }
                    },
                    {
                        title: "Enter malformed coupon 'FREE-999%'",
                        codeLine: 2,
                        ms: 360,
                        status: "pass",
                        log: "Filled #couponCode with negative-boundary string 'FREE-999%'",
                        ui: { mode: "coupon", badge: "INPUT", coupon: "FREE-999%", total: "Rs. 649.00", msg: "Coupon string injected", state: "idle" }
                    },
                    {
                        title: "Click Apply Coupon button",
                        codeLine: 3,
                        ms: 410,
                        status: "pass",
                        log: "POST /api/coupon/apply returned 200 (expected 400)",
                        ui: { mode: "coupon", badge: "APPLIED", coupon: "FREE-999%", total: "Rs. NaN", msg: "No validation error displayed", state: "fail" }
                    },
                    {
                        title: "Assert error banner & valid numeric total",
                        codeLine: 5,
                        ms: 260,
                        status: "fail",
                        log: "ASSERTION FAILED: Expected numeric total, received 'Rs. NaN' — Defect DEF_CART_04 logged",
                        ui: { mode: "coupon", badge: "DEFECT CAUGHT", coupon: "FREE-999%", total: "Rs. NaN", msg: "Bug Caught: Unhandled NaN total on invalid '%' token", state: "fail" }
                    }
                ]
            }
        };

        let activeFramework = "playwright";
        let activeScenarioKey = "checkout";
        let isRunning = false;
        let runToken = 0;

        const sleep = (ms) => new Promise((resolve) => window.setTimeout(resolve, ms));

        const escapeHtml = (value) =>
            String(value)
                .replace(/&/g, "&amp;")
                .replace(/</g, "&lt;")
                .replace(/>/g, "&gt;");

        const renderCode = (activeLine = -1) => {
            const lines = SCENARIOS[activeScenarioKey].code[activeFramework];
            codeBlock.innerHTML = lines
                .map((line, index) => {
                    const activeClass = index === activeLine ? " is-active-line" : "";
                    return `<span class="qa-code-line${activeClass}"><em>${String(index + 1).padStart(2, "0")}</em>${escapeHtml(line)}</span>`;
                })
                .join("");
        };

        const renderViewport = (stepData = null) => {
            const scenario = SCENARIOS[activeScenarioKey];
            browserUrl.textContent = scenario.url;

            if (!stepData) {
                browserBadge.textContent = "IDLE";
                browserBadge.className = "qa-browser-badge";
                browserStage.innerHTML = `
                    <div class="qa-mock-idle">
                        <strong>Headless Browser Ready</strong>
                        <span>Click <b>Run Test</b> to watch ${activeFramework === "playwright" ? "Playwright" : "Selenium"} execute each step live.</span>
                    </div>
                `;
                return;
            }

            const ui = stepData.ui;
            browserBadge.textContent = ui.badge;
            browserBadge.className = `qa-browser-badge${
                stepData.status === "fail" ? " is-fail" : (ui.success || ui.state === "ok" ? " is-pass" : "")
            }`;

            if (ui.mode === "login") {
                browserStage.innerHTML = `
                    <div class="qa-mock-app">
                        <div class="qa-mock-field ${ui.email ? "is-filled" : ""}">
                            <small>Email</small>
                            <span>${escapeHtml(ui.email || "user@domain.com")}</span>
                        </div>
                        <div class="qa-mock-field ${ui.pw ? "is-filled" : ""}">
                            <small>Password</small>
                            <span>${escapeHtml(ui.pw || "Enter password")}</span>
                        </div>
                        <div class="qa-mock-banner ${ui.state === "ok" ? "is-ok" : (ui.state === "warn" ? "is-warn" : "")}">
                            ${escapeHtml(ui.msg)}
                        </div>
                    </div>
                `;
                return;
            }

            if (ui.mode === "coupon") {
                browserStage.innerHTML = `
                    <div class="qa-mock-app">
                        <div class="qa-mock-toprow">
                            <span>Eco Shop Cart</span>
                            <strong>Total: ${escapeHtml(ui.total)}</strong>
                        </div>
                        <div class="qa-mock-field ${ui.coupon ? "is-filled" : ""}">
                            <small>Coupon Input</small>
                            <span>${escapeHtml(ui.coupon || "Enter promo code")}</span>
                        </div>
                        <div class="qa-mock-banner ${ui.state === "fail" ? "is-fail" : ""}">
                            ${escapeHtml(ui.msg)}
                        </div>
                    </div>
                `;
                return;
            }

            browserStage.innerHTML = `
                <div class="qa-mock-app">
                    <div class="qa-mock-toprow">
                        <span class="qa-mock-search ${ui.focus === "search" ? "is-focused" : ""}">
                            Search: <b>${escapeHtml(ui.search || "...")}</b>
                        </span>
                        <span class="qa-mock-cart ${ui.focus === "cart" ? "is-focused" : ""}">
                            Cart (<b>${ui.cart}</b>)
                        </span>
                    </div>
                    <div class="qa-mock-product ${ui.focus === "add" ? "is-focused" : ""}">
                        <span>Bamboo Bottle · Rs. 649</span>
                        <em>${ui.cart > 0 ? "Added ✓" : "Add to Cart"}</em>
                    </div>
                    <div class="qa-mock-banner ${ui.success ? "is-ok" : ""}">
                        ${escapeHtml(ui.banner)}
                    </div>
                </div>
            `;
        };

        const renderSteps = () => {
            const steps = SCENARIOS[activeScenarioKey].steps;
            stepList.innerHTML = steps
                .map((step, i) => `
                    <li class="qa-step-item" data-step-index="${i}">
                        <span class="qa-step-state" aria-hidden="true"></span>
                        <span class="qa-step-title">${escapeHtml(step.title)}</span>
                        <span class="qa-step-time">—</span>
                    </li>
                `)
                .join("");
        };

        const appendLog = (message, tone = "info") => {
            const line = document.createElement("div");
            line.className = `qa-log-line is-${tone}`;
            line.textContent = message;
            consoleLog.appendChild(line);
            consoleLog.scrollTop = consoleLog.scrollHeight;
        };

        const resetSimulator = () => {
            runToken += 1;
            isRunning = false;
            runBtn.disabled = false;
            const scenario = SCENARIOS[activeScenarioKey];
            const meta = scenario.files[activeFramework];
            fileNameEl.textContent = meta.name;
            fwTagEl.textContent = meta.tag;

            statusDot.className = "qa-sim-status-dot";
            statusText.textContent = "Ready · Select a scenario and click Run Test";
            counterSteps.textContent = `0 / ${scenario.steps.length}`;
            counterPass.textContent = "0";
            counterFail.textContent = "0";
            counterTime.textContent = "0.00s";

            renderCode(-1);
            renderSteps();
            renderViewport(null);
            consoleLog.innerHTML = `<div class="qa-log-line is-muted">Initialized ${meta.tag} runner for ${meta.name}</div>`;
        };

        const runSimulation = async () => {
            if (isRunning) return;
            resetSimulator();
            const currentToken = runToken;
            isRunning = true;
            runBtn.disabled = true;

            const scenario = SCENARIOS[activeScenarioKey];
            const totalSteps = scenario.steps.length;
            let passed = 0;
            let failed = 0;
            let totalMs = 0;

            statusDot.className = "qa-sim-status-dot is-running";
            statusText.textContent = `Running ${scenario.files[activeFramework].name}...`;
            appendLog(`▶ Starting ${scenario.files[activeFramework].tag} execution...`, "info");

            for (let i = 0; i < totalSteps; i++) {
                if (currentToken !== runToken) return;
                const step = scenario.steps[i];
                const stepEl = stepList.querySelector(`[data-step-index="${i}"]`);
                const timeEl = stepEl?.querySelector(".qa-step-time");

                if (stepEl) stepEl.classList.add("is-running");
                renderCode(step.codeLine);
                renderViewport(step);

                await sleep(reducedMotion ? 90 : Math.min(620, step.ms + 180));
                if (currentToken !== runToken) return;

                totalMs += step.ms;
                if (stepEl) {
                    stepEl.classList.remove("is-running");
                    stepEl.classList.add(step.status === "pass" ? "is-pass" : "is-fail");
                }
                if (timeEl) timeEl.textContent = `${step.ms}ms`;

                if (step.status === "pass") {
                    passed += 1;
                    appendLog(`✓ [${(totalMs / 1000).toFixed(2)}s] ${step.log}`, "pass");
                } else {
                    failed += 1;
                    appendLog(`✕ [${(totalMs / 1000).toFixed(2)}s] ${step.log}`, "fail");
                }

                counterSteps.textContent = `${i + 1} / ${totalSteps}`;
                counterPass.textContent = String(passed);
                counterFail.textContent = String(failed);
                counterTime.textContent = `${(totalMs / 1000).toFixed(2)}s`;
            }

            isRunning = false;
            runBtn.disabled = false;

            if (failed > 0) {
                statusDot.className = "qa-sim-status-dot is-fail";
                statusText.textContent = `Completed with ${failed} failure · Defect detected`;
                appendLog(`■ Suite finished: ${passed} passed, ${failed} failed in ${(totalMs / 1000).toFixed(2)}s`, "fail");
            } else {
                statusDot.className = "qa-sim-status-dot is-pass";
                statusText.textContent = `All ${passed} steps passed in ${(totalMs / 1000).toFixed(2)}s`;
                appendLog(`■ Suite finished: ${passed}/${totalSteps} passed in ${(totalMs / 1000).toFixed(2)}s`, "pass");
            }
        };

        fwButtons.forEach((btn) => {
            btn.addEventListener("click", () => {
                activeFramework = btn.dataset.qaFw || "playwright";
                fwButtons.forEach((b) => b.classList.toggle("is-active", b === btn));
                resetSimulator();
            });
        });

        scenarioSelect.addEventListener("change", () => {
            activeScenarioKey = scenarioSelect.value;
            resetSimulator();
        });

        runBtn.addEventListener("click", runSimulation);
        resetBtn.addEventListener("click", resetSimulator);

        resetSimulator();
    }


    /* =====================================================
       ECO SHOP EXCEL — IN-PAGE REPORT VIEWER
       Uses locally generated report-data.js so the viewer works
       on GitHub Pages and when the portfolio is opened locally.
       The original .xlsx file remains available for download.
    ===================================================== */

    const reportOpenButtons = $$('#openEcoShopReport, [data-open-report]');
    const reportModal = $('#reportModal');
    const reportCloseButton = $('#closeReportModal');
    const reportTableWrap = $('#reportTableWrap');
    const reportHeaderMeta = $('#reportHeaderMeta');
    const reportSheetTabs = $('#reportSheetTabs');
    const reportStatus = $('#reportStatus');

    let reportData = Array.isArray(window.ECO_SHOP_REPORT)
        ? window.ECO_SHOP_REPORT
        : [];

    let reportDataPromise = null;
    let activeReportSheet = 0;
    let reportLastFocused = null;

    const setReportStatus = (message) => {
        if (reportStatus) {
            reportStatus.textContent = message;
        }
    };

    const escapeText = (value) => {
        if (value === null || value === undefined) return '';
        return String(value);
    };

    const findHeaderIndex = (rows) => {
        if (!Array.isArray(rows)) return 0;

        const candidates = [
            'TEST ID',
            'BUG ID',
            'MODULE NAME',
            'SL NO'
        ];

        for (let i = 0; i < Math.min(rows.length, 10); i++) {
            const values = Array.isArray(rows[i]) ? rows[i] : [];
            const normalized = values.map(value =>
                escapeText(value).trim().toUpperCase()
            );

            if (candidates.some(candidate => normalized.includes(candidate))) {
                return i;
            }
        }

        return 0;
    };

    const getColumnCount = (rows) => {
        return Math.max(
            1,
            ...rows.map(row => Array.isArray(row) ? row.length : 0)
        );
    };

    const extractReportMeta = (rows, headerIndex, sheetName) => {
        const defaults = {
            project: 'ECO SHOP',
            env: 'OS:WINDOWS,BROWSER:CHROME',
            verifiedBy: 'VERIFIED BY : RAKHY BASIL',
            testedBy: 'TESTED BY: ASHIK E A',
            date: 'DATE :07/08/2026',
            page: (sheetName || 'TEST REPORT').replace(/_/g, ' ').toUpperCase()
        };

        const rawItems = [];
        if (headerIndex > 0) {
            rows.slice(0, headerIndex).forEach(row => {
                if (!Array.isArray(row)) return;
                row.forEach(cell => {
                    const text = escapeText(cell).trim();
                    if (text) rawItems.push(text);
                });
            });
        }

        if (rawItems.length >= 5) {
            return rawItems.map(item =>
                item.replace(/^OS:WINDOWS,BROWSE:CHROME$/i, 'OS:WINDOWS,BROWSER:CHROME')
            );
        }

        const pageTitle = rawItems.length ? rawItems[0] : defaults.page;
        return [
            defaults.project,
            defaults.env,
            defaults.verifiedBy,
            defaults.testedBy,
            defaults.date,
            pageTitle
        ];
    };

    const renderMetadata = (rows, headerIndex, sheetName) => {
        if (!reportHeaderMeta) return;

        const items = extractReportMeta(rows, headerIndex, sheetName);
        const frag = document.createDocumentFragment();

        items.forEach((text, index) => {
            const chip = document.createElement('span');
            const isPrimary = index === 0 || index === items.length - 1;
            chip.className = isPrimary
                ? 'report-meta-chip is-highlight'
                : 'report-meta-chip';
            chip.textContent = text;
            frag.appendChild(chip);
        });

        reportHeaderMeta.innerHTML = '';
        reportHeaderMeta.appendChild(frag);
    };

    const renderReportSheet = (sheetIndex) => {
        if (!reportTableWrap || !reportData.length) return;

        const sheet = reportData[sheetIndex];
        if (!sheet || !Array.isArray(sheet.rows)) return;

        activeReportSheet = sheetIndex;

        const rows = sheet.rows;
        if (!rows.length) {
            renderMetadata(rows, 0, sheet.name);
            reportTableWrap.innerHTML = '<div class="report-error"><strong>This sheet is empty.</strong></div>';
            setReportStatus(`${sheet.name} · Empty sheet`);
            return;
        }

        const headerIndex = findHeaderIndex(rows);
        renderMetadata(rows, headerIndex, sheet.name);

        const header = rows[headerIndex] || [];
        const dataRows = rows.slice(headerIndex + 1);
        const visibleRowsList = dataRows.filter(row =>
            Array.isArray(row) && row.some(value => escapeText(value).trim() !== '')
        );

        let columnCount = getColumnCount([header, ...visibleRowsList]);
        while (
            columnCount > 1 &&
            !escapeText(header[columnCount - 1]).trim() &&
            !visibleRowsList.some(row => escapeText(row[columnCount - 1]).trim() !== '')
        ) {
            columnCount--;
        }

        const container = document.createDocumentFragment();

        const tableOuter = document.createElement('div');
        tableOuter.className = 'report-table-scroll';

        const table = document.createElement('table');
        table.className = 'report-table';

        const thead = document.createElement('thead');
        const headerRow = document.createElement('tr');

        for (let col = 0; col < columnCount; col++) {
            const th = document.createElement('th');
            th.textContent = escapeText(header[col]);
            headerRow.appendChild(th);
        }

        thead.appendChild(headerRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');

        visibleRowsList.forEach(row => {
            const tr = document.createElement('tr');

            for (let col = 0; col < columnCount; col++) {
                const td = document.createElement('td');
                const value = escapeText(row[col]);
                td.textContent = value;

                const normalized = value.trim().toLowerCase();
                if (normalized === 'pass') {
                    td.classList.add('status-pass');
                } else if (normalized === 'fail') {
                    td.classList.add('status-fail');
                } else if (['new', 'closed', 'open'].includes(normalized)) {
                    td.classList.add('status-other');
                }

                tr.appendChild(td);
            }

            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        tableOuter.appendChild(table);
        container.appendChild(tableOuter);

        reportTableWrap.innerHTML = '';
        reportTableWrap.appendChild(container);
        tableOuter.scrollTop = 0;
        tableOuter.scrollLeft = 0;

        const visibleRows = visibleRowsList.length;

        setReportStatus(`${sheet.name} · ${visibleRows} rows`);

        $$('.report-sheet-tab', reportSheetTabs || document).forEach((tab, index) => {
            const selected = index === sheetIndex;
            tab.classList.toggle('active', selected);
            tab.setAttribute('aria-selected', String(selected));
            if (selected && typeof tab.scrollIntoView === 'function') {
                tab.scrollIntoView({
                    behavior: reducedMotion ? 'auto' : 'smooth',
                    block: 'nearest',
                    inline: 'center'
                });
            }
        });
    };

    const renderReportTabs = () => {
        if (!reportSheetTabs) return;

        reportSheetTabs.innerHTML = '';

        reportData.forEach((sheet, index) => {
            const tab = document.createElement('button');
            tab.type = 'button';
            tab.className = 'report-sheet-tab';
            tab.textContent = sheet.name.replace(/_/g, ' ');
            tab.setAttribute('aria-selected', String(index === activeReportSheet));

            tab.addEventListener('click', () => {
                renderReportSheet(index);
            });

            reportSheetTabs.appendChild(tab);
        });
    };

    const loadReportData = () => {
        if (reportData.length) return Promise.resolve(reportData);

        if (reportDataPromise) return reportDataPromise;

        reportDataPromise = new Promise((resolve, reject) => {
            const existing = document.querySelector('script[data-report-data]');

            if (existing) {
                existing.addEventListener('load', () => resolve(window.ECO_SHOP_REPORT || []), { once: true });
                existing.addEventListener('error', reject, { once: true });
                return;
            }

            const script = document.createElement('script');
            script.src = 'report-data.js';
            script.dataset.reportData = 'true';
            script.async = true;

            script.onload = () => {
                reportData = Array.isArray(window.ECO_SHOP_REPORT)
                    ? window.ECO_SHOP_REPORT
                    : [];
                resolve(reportData);
            };

            script.onerror = reject;
            document.body.appendChild(script);
        });

        return reportDataPromise;
    };

    const loadReport = async () => {
        if (!reportTableWrap) return;

        if (!reportData.length) {
            reportTableWrap.innerHTML = `
                <div class="report-loading">
                    <span class="report-spinner" aria-hidden="true"></span>
                    Preparing Excel report…
                </div>
            `;

            setReportStatus('Loading report…');

            try {
                await loadReportData();
            } catch (error) {
                reportTableWrap.innerHTML = `
                    <div class="report-error">
                        <strong>Report preview is unavailable.</strong>
                        <p>Please use the Download Excel button below.</p>
                    </div>
                `;
                setReportStatus('Preview unavailable');
                return;
            }
        }

        if (!reportData.length) {
            reportTableWrap.innerHTML = `
                <div class="report-error">
                    <strong>Report preview data is unavailable.</strong>
                    <p>Please use the Download Excel button below.</p>
                </div>
            `;
            setReportStatus('Preview unavailable');
            return;
        }

        renderReportTabs();
        renderReportSheet(activeReportSheet);
    };

    const openReport = () => {
        if (!reportModal) return;

        reportLastFocused = document.activeElement;
        reportModal.classList.add('open');
        reportModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('report-viewer-open');

        loadReport();

        window.setTimeout(() => {
            reportCloseButton?.focus();
        }, 40);
    };

    const closeReport = () => {
        if (!reportModal) return;

        reportModal.classList.remove('open');
        reportModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('report-viewer-open');

        if (reportLastFocused && typeof reportLastFocused.focus === 'function') {
            reportLastFocused.focus();
        }
    };

    if (reportOpenButtons.length && reportModal) {
        reportOpenButtons.forEach(button => {
            button.addEventListener('click', openReport);
        });
        reportCloseButton?.addEventListener('click', closeReport);

        $$('.report-modal [data-close-report]').forEach(element => {
            element.addEventListener('click', closeReport);
        });

        document.addEventListener('keydown', event => {
            if (
                event.key === 'Escape' &&
                reportModal.classList.contains('open')
            ) {
                closeReport();
            }
        });
    }


    /* =====================================================
       DUAL RESUME VIEWER & DOWNLOAD MODAL (QA & SOFTWARE ENG)
       Renders crisp scrollable PDF canvases (X & Y scroll) via
       PDF.js with graceful native iframe fallback on file://.
    ===================================================== */
    const resumeModal = $('#resumeModal');
    const resumeOpenButtons = $$('[data-open-resume]');
    const resumeCloseButtons = $$('[data-close-resume]');
    const resumeTabButtons = $$('[data-preview-resume]');
    const resumeViewerStage = $('#resumeViewerStage');
    const resumeCanvasStack = $('#resumeCanvasStack');
    const resumeLoader = $('#resumeLoader');
    const resumePreviewFrame = $('#resumePreviewFrame');
    const resumePreviewLabel = $('#resumePreviewLabel');
    const resumeActiveOpen = $('#resumeActiveOpen');
    const resumeActiveDownload = $('#resumeActiveDownload');
    const resumeClosePrimary = $('#closeResumeModal');
    const resumeZoomGroup = $('#resumeZoomGroup');
    const resumeZoomOut = $('#resumeZoomOut');
    const resumeZoomFit = $('#resumeZoomFit');
    const resumeZoomIn = $('#resumeZoomIn');
    const resumeZoomReadout = $('#resumeZoomReadout');

    const resumeFiles = {
        qa: {
            label: 'QA Engineer \u00b7 ASHIK_E_A.pdf',
            url: 'assets/docs/Ashik_E_A_QA_Engineer_Resume.pdf',
            filename: 'Ashik_E_A_QA_Engineer_Resume.pdf'
        },
        se: {
            label: 'Software Engineer \u00b7 Testing & Development',
            url: 'assets/docs/Ashik_E_A_Software_Engineer_Resume.pdf',
            filename: 'Ashik_E_A_Software_Engineer_Resume.pdf'
        }
    };

    let activeResumeKey = 'qa';
    let resumeZoomMode = 'fit'; // 'fit' | number
    let resumeScale = 1.25;
    let resumeRenderToken = 0;
    let resumeLastFocused = null;
    let pdfjsLoadPromise = null;
    const pdfDocCache = new Map();

    const loadPdfJs = () => {
        if (window.pdfjsLib) {
            return Promise.resolve(window.pdfjsLib);
        }
        if (pdfjsLoadPromise) return pdfjsLoadPromise;

        pdfjsLoadPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js';
            script.async = true;
            script.onload = () => {
                if (window.pdfjsLib) {
                    window.pdfjsLib.GlobalWorkerOptions.workerSrc =
                        'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
                    resolve(window.pdfjsLib);
                } else {
                    reject(new Error('pdfjsLib unavailable'));
                }
            };
            script.onerror = () => reject(new Error('Failed to load PDF.js'));
            document.head.appendChild(script);
        });

        return pdfjsLoadPromise;
    };

    const showIframeFallback = (meta) => {
        if (resumeLoader) resumeLoader.hidden = true;
        if (resumeCanvasStack) {
            resumeCanvasStack.innerHTML = '';
            resumeCanvasStack.hidden = true;
        }
        if (resumeZoomGroup) resumeZoomGroup.hidden = true;

        if (resumePreviewFrame) {
            resumePreviewFrame.hidden = false;
            const viewerUrl = `${meta.url}#toolbar=1&navpanes=0&scrollbar=1`;
            if (resumePreviewFrame.getAttribute('src') !== viewerUrl) {
                resumePreviewFrame.setAttribute('src', viewerUrl);
            }
        }
    };

    const updateZoomUI = (effectiveScale) => {
        if (resumeZoomFit) {
            const isFit = resumeZoomMode === 'fit';
            resumeZoomFit.classList.toggle('is-active', isFit);
            resumeZoomFit.setAttribute('aria-pressed', String(isFit));
        }
        if (resumeZoomReadout) {
            resumeZoomReadout.textContent = `${Math.round(effectiveScale * 100)}%`;
        }
    };

    const renderResumePdf = async (key, resetScroll = true) => {
        const meta = resumeFiles[key] || resumeFiles.qa;
        const token = ++resumeRenderToken;

        if (window.location.protocol === 'file:') {
            showIframeFallback(meta);
            return;
        }

        if (resumePreviewFrame) resumePreviewFrame.hidden = true;
        if (resumeZoomGroup) resumeZoomGroup.hidden = false;
        if (resumeLoader) resumeLoader.hidden = false;
        if (resumeCanvasStack) {
            resumeCanvasStack.hidden = false;
        }

        try {
            const pdfjsLib = await loadPdfJs();
            if (token !== resumeRenderToken) return;

            let pdfDoc = pdfDocCache.get(meta.url);
            if (!pdfDoc) {
                pdfDoc = await pdfjsLib.getDocument(meta.url).promise;
                pdfDocCache.set(meta.url, pdfDoc);
            }
            if (token !== resumeRenderToken) return;

            const firstPage = await pdfDoc.getPage(1);
            if (token !== resumeRenderToken) return;

            const baseViewport = firstPage.getViewport({ scale: 1 });
            const stageWidth = Math.max((resumeViewerStage?.clientWidth || 720) - 32, 260);
            const fitScale = Math.max(0.55, Math.min(stageWidth / baseViewport.width, 2.2));
            const targetScale = resumeZoomMode === 'fit'
                ? fitScale
                : Math.max(0.6, Math.min(2.6, resumeScale));

            resumeScale = targetScale;
            updateZoomUI(targetScale);

            const fragment = document.createDocumentFragment();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);

            for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
                const page = pageNum === 1 ? firstPage : await pdfDoc.getPage(pageNum);
                if (token !== resumeRenderToken) return;

                const cssViewport = page.getViewport({ scale: targetScale });
                const renderViewport = page.getViewport({ scale: targetScale * dpr });

                const sheet = document.createElement('div');
                sheet.className = 'resume-page-sheet';

                const canvas = document.createElement('canvas');
                canvas.width = Math.floor(renderViewport.width);
                canvas.height = Math.floor(renderViewport.height);
                canvas.style.width = `${Math.floor(cssViewport.width)}px`;
                canvas.style.height = `${Math.floor(cssViewport.height)}px`;

                const ctx = canvas.getContext('2d', { alpha: false });
                sheet.appendChild(canvas);
                fragment.appendChild(sheet);

                await page.render({ canvasContext: ctx, viewport: renderViewport }).promise;
                if (token !== resumeRenderToken) return;
            }

            if (resumeCanvasStack) {
                resumeCanvasStack.innerHTML = '';
                resumeCanvasStack.appendChild(fragment);
            }
            if (resumeLoader) resumeLoader.hidden = true;
            if (resetScroll && resumeViewerStage) {
                const prevBehavior = resumeViewerStage.style.scrollBehavior;
                resumeViewerStage.style.scrollBehavior = 'auto';
                resumeViewerStage.scrollTop = 0;
                resumeViewerStage.scrollLeft = 0;
                resumeViewerStage.style.scrollBehavior = prevBehavior;
            }
        } catch (err) {
            if (token !== resumeRenderToken) return;
            showIframeFallback(meta);
        }
    };

    const selectResumeTrack = (key) => {
        const meta = resumeFiles[key] || resumeFiles.qa;
        activeResumeKey = key in resumeFiles ? key : 'qa';

        resumeTabButtons.forEach(btn => {
            const isActive = btn.dataset.previewResume === activeResumeKey;
            btn.classList.toggle('is-active', isActive);
            btn.setAttribute('aria-selected', String(isActive));
        });

        if (resumePreviewLabel) {
            resumePreviewLabel.textContent = meta.label;
        }
        if (resumeActiveOpen) {
            resumeActiveOpen.href = meta.url;
        }
        if (resumeActiveDownload) {
            resumeActiveDownload.href = meta.url;
            resumeActiveDownload.download = meta.filename;
        }

        if (resumeModal?.classList.contains('open')) {
            renderResumePdf(activeResumeKey, true);
        }
    };

    const openResumeModal = () => {
        if (!resumeModal) return;

        resumeLastFocused = document.activeElement;
        resumeModal.classList.add('open');
        resumeModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('report-viewer-open');

        resumeZoomMode = 'fit';
        selectResumeTrack(activeResumeKey);

        window.setTimeout(() => {
            resumeClosePrimary?.focus();
        }, 40);
    };

    const closeResumeModal = () => {
        if (!resumeModal) return;

        resumeModal.classList.remove('open');
        resumeModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('report-viewer-open');

        if (resumeLastFocused && typeof resumeLastFocused.focus === 'function') {
            resumeLastFocused.focus();
        }
    };

    if (resumeModal && resumeOpenButtons.length) {
        resumeOpenButtons.forEach(button => {
            button.addEventListener('click', openResumeModal);
        });

        resumeCloseButtons.forEach(button => {
            button.addEventListener('click', closeResumeModal);
        });

        resumeTabButtons.forEach(button => {
            button.addEventListener('click', () => {
                selectResumeTrack(button.dataset.previewResume);
            });
        });

        resumeZoomIn?.addEventListener('click', () => {
            resumeZoomMode = 'manual';
            resumeScale = Math.min(2.6, Math.round((resumeScale + 0.2) * 100) / 100);
            renderResumePdf(activeResumeKey, false);
        });

        resumeZoomOut?.addEventListener('click', () => {
            resumeZoomMode = 'manual';
            resumeScale = Math.max(0.6, Math.round((resumeScale - 0.2) * 100) / 100);
            renderResumePdf(activeResumeKey, false);
        });

        resumeZoomFit?.addEventListener('click', () => {
            resumeZoomMode = 'fit';
            renderResumePdf(activeResumeKey, true);
        });

        let resumeResizeTimer = null;
        window.addEventListener('resize', () => {
            if (!resumeModal.classList.contains('open') || resumeZoomMode !== 'fit') return;
            window.clearTimeout(resumeResizeTimer);
            resumeResizeTimer = window.setTimeout(() => {
                renderResumePdf(activeResumeKey, false);
            }, 150);
        });

        document.addEventListener('keydown', event => {
            if (
                event.key === 'Escape' &&
                resumeModal.classList.contains('open')
            ) {
                closeResumeModal();
            }
        });
    }


    /* =====================================================
       EDUCATION & QA ROADMAP TRAVELING MODAL
       Triggered by clicking SCROLL TO INSPECT ME (.qa-scroll-cue)
    ===================================================== */
    const roadmapModal = $('#roadmapModal');
    const roadmapOpenButtons = $$('[data-open-roadmap], .qa-scroll-cue');
    const roadmapCloseButtons = $$('[data-close-roadmap]');
    const roadmapReplayBtn = $('#roadmapReplayBtn');
    const roadmapClosePrimary = $('#closeRoadmapModal');
    const roadmapStops = $$('[data-roadmap-stop]');
    const roadmapCards = $$('[data-roadmap-card]');
    const roadmapModules = $$('.roadmap-module-card');
    const roadmapRailFill = $('#roadmapRailFill');
    const roadmapTraveler = $('#roadmapTraveler');
    const roadmapSpineFill = $('#roadmapSpineFill');
    const roadmapScrollArea = $('#roadmapScrollArea');
    const roadmapStatusText = $('#roadmapStatusText');

    const roadmapLabels = [
        'Step 1 / 3 · BCA — Software Foundations (2021–2024)',
        'Step 2 / 3 · MCA — Full-Stack, AI & Python (2024–2026)',
        'Step 3 / 3 · Now: QA Engineering (Modules 1–10)'
    ];

    let roadmapStepTimers = [];
    let roadmapLastFocused = null;

    const clearRoadmapTimers = () => {
        roadmapStepTimers.forEach(id => window.clearTimeout(id));
        roadmapStepTimers = [];
    };

    const setRoadmapProgress = (stepIdx, scrollToCard = true) => {
        const clamped = Math.max(0, Math.min(stepIdx, roadmapStops.length - 1));
        const pct = roadmapStops.length > 1
            ? (clamped / (roadmapStops.length - 1)) * 100
            : 100;

        if (roadmapRailFill) {
            roadmapRailFill.style.transform = `scaleX(${pct / 100})`;
        }
        if (roadmapTraveler) {
            roadmapTraveler.style.left = `${pct}%`;
        }
        if (roadmapSpineFill) {
            roadmapSpineFill.style.transform = `scaleY(${pct / 100})`;
        }

        roadmapStops.forEach((stop, idx) => {
            stop.classList.toggle('is-reached', idx <= clamped);
            stop.classList.toggle('is-current', idx === clamped);
        });

        roadmapCards.forEach((card, idx) => {
            card.classList.toggle('is-reached', idx <= clamped);
            card.classList.toggle('is-current', idx === clamped);
        });

        if (roadmapStatusText) {
            roadmapStatusText.textContent = roadmapLabels[clamped] || '';
        }

        if (scrollToCard && roadmapScrollArea && roadmapCards[clamped]) {
            const cardEl = roadmapCards[clamped];
            const areaTop = roadmapScrollArea.getBoundingClientRect().top;
            const cardTop = cardEl.getBoundingClientRect().top;
            const targetScrollTop = roadmapScrollArea.scrollTop + (cardTop - areaTop) - 14;
            roadmapScrollArea.scrollTo({
                top: Math.max(0, targetScrollTop),
                behavior: reducedMotion ? 'auto' : 'smooth'
            });
        }
    };

    const scrollChildIntoRoadmapView = (childEl) => {
        if (!roadmapScrollArea || !childEl) return;
        const areaTop = roadmapScrollArea.getBoundingClientRect().top;
        const areaHeight = roadmapScrollArea.clientHeight || 420;
        const childRect = childEl.getBoundingClientRect();
        const offsetInArea = childRect.top - areaTop;
        if (offsetInArea < 16 || offsetInArea + childRect.height > areaHeight - 16) {
            const targetScrollTop = roadmapScrollArea.scrollTop + offsetInArea - 24;
            roadmapScrollArea.scrollTo({
                top: Math.max(0, targetScrollTop),
                behavior: reducedMotion ? 'auto' : 'smooth'
            });
        }
    };

    const setActiveRoadmapModule = (modIndex, statusPrefix = 'Traveling Modules') => {
        roadmapModules.forEach((mod, idx) => {
            mod.classList.toggle('is-lit', idx <= modIndex);
            mod.classList.toggle('is-traveling', idx === modIndex);
        });

        const currentMod = roadmapModules[modIndex];
        if (currentMod) {
            const modTitle = $('h4', currentMod)?.textContent?.trim() || `Module ${modIndex + 1}`;
            if (roadmapStatusText) {
                roadmapStatusText.textContent = `${statusPrefix} · MOD ${modIndex + 1} / ${roadmapModules.length}: ${modTitle}`;
            }
            scrollChildIntoRoadmapView(currentMod);
        }
    };

    const revealQaModulesSequentially = () => {
        roadmapModules.forEach(mod => mod.classList.remove('is-lit', 'is-traveling'));

        if (reducedMotion) {
            roadmapModules.forEach(mod => mod.classList.add('is-lit'));
            if (roadmapStatusText) {
                roadmapStatusText.textContent = 'Completed Route: BCA → MCA → QA Engineering (All 10 Modules)';
            }
            return;
        }

        const modIntervalMs = 620;
        const startDelayMs = 650;

        roadmapModules.forEach((_, idx) => {
            const tId = window.setTimeout(() => {
                setActiveRoadmapModule(idx, 'Traveling Modules');
            }, startDelayMs + idx * modIntervalMs);
            roadmapStepTimers.push(tId);
        });

        const finishTimer = window.setTimeout(() => {
            roadmapModules.forEach(mod => mod.classList.remove('is-traveling'));
            if (roadmapStatusText) {
                roadmapStatusText.textContent = 'Completed Route: BCA → MCA → QA Engineering (All 10 Modules)';
            }
        }, startDelayMs + roadmapModules.length * modIntervalMs + 600);
        roadmapStepTimers.push(finishTimer);
    };

    const playRoadmapJourney = () => {
        clearRoadmapTimers();
        roadmapModules.forEach(mod => mod.classList.remove('is-lit', 'is-traveling'));

        if (roadmapScrollArea) {
            roadmapScrollArea.scrollTo({ top: 0, behavior: 'auto' });
        }

        if (reducedMotion) {
            setRoadmapProgress(roadmapStops.length - 1, false);
            revealQaModulesSequentially();
            return;
        }

        setRoadmapProgress(0, false);

        const stepIntervalMs = 1500;
        for (let step = 1; step < roadmapStops.length; step++) {
            const timerId = window.setTimeout(() => {
                setRoadmapProgress(step, true);
                if (step === roadmapStops.length - 1) {
                    revealQaModulesSequentially();
                }
            }, step * stepIntervalMs);
            roadmapStepTimers.push(timerId);
        }
    };

    const openRoadmapModal = () => {
        if (!roadmapModal) return;

        roadmapLastFocused = document.activeElement;
        roadmapModal.classList.add('open');
        roadmapModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('report-viewer-open');

        playRoadmapJourney();

        window.setTimeout(() => {
            roadmapClosePrimary?.focus();
        }, 40);
    };

    const closeRoadmapModal = () => {
        if (!roadmapModal) return;

        clearRoadmapTimers();
        roadmapModal.classList.remove('open');
        roadmapModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('report-viewer-open');

        if (roadmapLastFocused && typeof roadmapLastFocused.focus === 'function') {
            roadmapLastFocused.focus();
        }
    };

    if (roadmapModal && roadmapOpenButtons.length) {
        roadmapOpenButtons.forEach(button => {
            button.addEventListener('click', openRoadmapModal);
        });

        roadmapCloseButtons.forEach(button => {
            button.addEventListener('click', closeRoadmapModal);
        });

        roadmapReplayBtn?.addEventListener('click', playRoadmapJourney);

        roadmapStops.forEach((stop, idx) => {
            stop.addEventListener('click', () => {
                clearRoadmapTimers();
                setRoadmapProgress(idx, true);
                if (idx === roadmapStops.length - 1) {
                    revealQaModulesSequentially();
                } else {
                    roadmapModules.forEach(mod => mod.classList.remove('is-lit', 'is-traveling'));
                }
            });
        });

        roadmapModules.forEach((mod, idx) => {
            mod.addEventListener('click', () => {
                clearRoadmapTimers();
                setRoadmapProgress(roadmapStops.length - 1, false);
                setActiveRoadmapModule(idx, 'Inspecting Module');
            });
        });

        document.addEventListener('keydown', event => {
            if (
                event.key === 'Escape' &&
                roadmapModal.classList.contains('open')
            ) {
                closeRoadmapModal();
            }
        });
    }


    /* =====================================================
       HERO TOOLS — SLOW RIGHT-TO-LEFT AD TICKER MARQUEE
       Clones each tool list once for a seamless -50% loop
       and pauses automatically when hero scrolls offscreen.
    ===================================================== */
    const heroToolsWrap = $('.hero-tools');
    if (heroToolsWrap && !reducedMotion) {
        $$('.hero-tool-marquee', heroToolsWrap).forEach((marquee) => {
            const track = $('.hero-tool-track', marquee);
            const list = track ? $('.hero-tool-list', track) : null;
            if (!track || !list || $('.hero-tool-list-clone', track)) return;

            const clone = list.cloneNode(true);
            clone.classList.add('hero-tool-list-clone');
            clone.setAttribute('aria-hidden', 'true');
            track.appendChild(clone);
            marquee.classList.add('is-ready');
        });

        if ('IntersectionObserver' in window) {
            const heroToolsObserver = new IntersectionObserver(
                (entries) => {
                    for (const entry of entries) {
                        heroToolsWrap.classList.toggle('is-offscreen', !entry.isIntersecting);
                    }
                },
                { threshold: 0.01 }
            );
            heroToolsObserver.observe(heroToolsWrap);
        }
    }

    /* =====================================================
       QA SHOWCASE HEADLINE & ABOUT SECTION REPLAYABLE MOTION
       Triggers smoothly after initial loader closes whenever
       the user scrolls or switches to #qa-showcase or #about.
    ===================================================== */
    const isPageReady = () => !document.body.classList.contains('is-loading');

    const qaShowcaseCopy = $('.qa-showcase-copy');
    let qaHeadlineTimer = 0;
    let qaInViewport = false;

    const replayQaHeadline = () => {
        if (!qaShowcaseCopy || reducedMotion || !isPageReady()) return;
        window.clearTimeout(qaHeadlineTimer);
        qaShowcaseCopy.classList.remove('qa-headline-play');
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
                qaShowcaseCopy.classList.add('qa-headline-play');
            });
        });
    };

    window.replayQaHeadline = replayQaHeadline;

    if (qaShowcaseCopy && 'IntersectionObserver' in window && !reducedMotion) {
        const qaHeadlineObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        qaInViewport = true;
                        if (isPageReady() && !qaShowcaseCopy.classList.contains('qa-headline-play')) {
                            window.clearTimeout(qaHeadlineTimer);
                            qaHeadlineTimer = window.setTimeout(replayQaHeadline, 80);
                        }
                    } else {
                        qaInViewport = false;
                        window.clearTimeout(qaHeadlineTimer);
                        qaShowcaseCopy.classList.remove('qa-headline-play');
                    }
                }
            },
            { rootMargin: '0px 0px -6% 0px', threshold: 0.14 }
        );

        qaHeadlineObserver.observe(qaShowcaseCopy);
    } else if (qaShowcaseCopy) {
        qaShowcaseCopy.classList.add('qa-headline-play');
    }

    /* =====================================================
       ABOUT SECTION — SLOW ZERO-REFLOW WORD TYPING
       Pre-measures layout inside a single fragment so card
       height stays fixed with zero layout shifts during typing.
       Replays cleanly on scrolling into or switching to #about.
    ===================================================== */
    const aboutTextCard = $('#about .about-card');
    const aboutParagraphs = aboutTextCard ? $$('p', aboutTextCard) : [];

    if (aboutTextCard && aboutParagraphs.length && !reducedMotion && 'IntersectionObserver' in window) {
        const wordQueue = [];

        aboutParagraphs.forEach((p, pIdx) => {
            const fullText = p.textContent.replace(/\s+/g, ' ').trim();
            if (!fullText) return;

            p.setAttribute('aria-label', fullText);
            const words = fullText.split(' ');
            const frag = document.createDocumentFragment();

            words.forEach((word, wIdx) => {
                const span = document.createElement('span');
                span.className = 'about-word';
                span.setAttribute('aria-hidden', 'true');
                span.textContent = word;
                frag.appendChild(span);

                if (wIdx < words.length - 1) {
                    frag.appendChild(document.createTextNode(' '));
                }

                const isParaEnd = wIdx === words.length - 1 && pIdx < aboutParagraphs.length - 1;
                wordQueue.push({
                    el: span,
                    delayAfter: isParaEnd ? 340 : 125
                });
            });

            p.replaceChildren(frag);
        });

        let aboutTypingTimer = 0;
        let typingIndex = 0;
        let isTypingAbout = false;
        let aboutInViewport = false;

        const resetAboutTyping = () => {
            window.clearTimeout(aboutTypingTimer);
            aboutTypingTimer = 0;
            isTypingAbout = false;
            typingIndex = 0;
            wordQueue.forEach(item => {
                item.el.classList.remove('is-typed', 'is-current-word');
            });
        };

        const stepAboutTyping = () => {
            if (!isTypingAbout) return;

            if (typingIndex > 0) {
                wordQueue[typingIndex - 1].el.classList.remove('is-current-word');
            }

            if (typingIndex >= wordQueue.length) {
                isTypingAbout = false;
                return;
            }

            const item = wordQueue[typingIndex];
            item.el.classList.add('is-typed', 'is-current-word');
            typingIndex++;

            if (typingIndex < wordQueue.length) {
                aboutTypingTimer = window.setTimeout(stepAboutTyping, item.delayAfter);
            } else {
                aboutTypingTimer = window.setTimeout(() => {
                    item.el.classList.remove('is-current-word');
                    isTypingAbout = false;
                }, 900);
            }
        };

        const replayAboutTyping = () => {
            if (!isPageReady()) return;
            resetAboutTyping();
            isTypingAbout = true;
            aboutTypingTimer = window.setTimeout(stepAboutTyping, 180);
        };

        window.replayAboutTyping = replayAboutTyping;

        const aboutObserver = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        aboutInViewport = true;
                        if (isPageReady() && !isTypingAbout && typingIndex === 0) {
                            replayAboutTyping();
                        }
                    } else {
                        aboutInViewport = false;
                        resetAboutTyping();
                    }
                }
            },
            { rootMargin: '0px 0px -8% 0px', threshold: 0.12 }
        );

        aboutObserver.observe(aboutTextCard);

        window.addEventListener('portfolio:ready', () => {
            if (qaInViewport && !qaShowcaseCopy?.classList.contains('qa-headline-play')) {
                replayQaHeadline();
            }
            if (aboutInViewport && !isTypingAbout && typingIndex === 0) {
                replayAboutTyping();
            }
        }, { once: true });
    } else {
        window.addEventListener('portfolio:ready', () => {
            if (qaInViewport) replayQaHeadline();
        }, { once: true });
    }

})();

