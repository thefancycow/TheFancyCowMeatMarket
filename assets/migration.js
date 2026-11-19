const stickyHeader = document.querySelector("#et-boc > header.et-l--header");

if (stickyHeader) {
    function updateHeaderSize() {
        const compact = stickyHeader.classList.contains("migration-header-compact");
        // Leave enough distance to absorb the header's change in height.
        const threshold = compact ? 1 : Math.max(1, stickyHeader.offsetHeight * 0.15);
        stickyHeader.classList.toggle("migration-header-compact", window.scrollY > threshold);
    }

    window.addEventListener("scroll", updateHeaderSize, {passive: true});
    window.addEventListener("pageshow", updateHeaderSize);
    updateHeaderSize();
}

document.querySelectorAll(".et_pb_accordion").forEach((accordion) => {
    const items = Array.from(accordion.querySelectorAll(".et_pb_accordion_item"));
    function setExpanded(item, open) {
        item.classList.toggle("et_pb_toggle_open", open);
        item.classList.toggle("et_pb_toggle_close", !open);
        item.querySelector(".et_pb_toggle_title").setAttribute("aria-expanded", String(open));
        item.querySelector(".et_pb_toggle_content").hidden = !open;
    }
    items.forEach((item) => {
        const title = item.querySelector(".et_pb_toggle_title");
        title.tabIndex = 0;
        title.setAttribute("role", "button");
        setExpanded(item, item.classList.contains("et_pb_toggle_open"));
        title.addEventListener("click", () => {
            const next = title.getAttribute("aria-expanded") !== "true";
            items.forEach((other) => setExpanded(other, other === item && next));
        });
        enableKeyboardActivation(title);
    });
});

function enableKeyboardActivation(control) {
    control.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            control.click();
        }
    });
}

async function rotateTestimonials(track, direction, reducedMotion) {
    const forward = direction === 1;
    const card = forward ? track.firstElementChild : track.lastElementChild;
    const moveCard = () => forward ? track.append(card) : track.prepend(card);

    if (reducedMotion.matches) {
        moveCard();
        return;
    }

    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    const step = card.getBoundingClientRect().width + gap;
    const duplicate = card.cloneNode(true);
    duplicate.inert = true;
    duplicate.setAttribute("aria-hidden", "true");
    duplicate.removeAttribute("id");
    duplicate.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    if (forward) track.append(duplicate);
    else track.prepend(duplicate);

    const frames = forward
        ? [{translate: "0"}, {translate: `-${step}px`}]
        : [{translate: `-${step}px`}, {translate: "0"}];
    try {
        const animations = Array.from(track.children, (slide) =>
            slide.animate(frames, {duration: 280, easing: "ease-in-out"})
        );
        await Promise.allSettled(animations.map((animation) => animation.finished));
    } finally {
        moveCard();
        duplicate.remove();
    }
}

document.querySelectorAll(".et_pb_group_carousel").forEach((carousel) => {
    const track = carousel.querySelector(".et_pb_group_carousel_track");
    if (!track || !track.firstElementChild) return;
    track.classList.add("migration-track");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const isTestimonials = carousel.closest("body.home") && track.children.length > 1;
    if (isTestimonials) track.classList.add("migration-testimonials-track");
    let pendingRotation = Promise.resolve();
    for (const [selector, direction] of [[".et_pb_group_carousel_arrow_prev", -1], [".et_pb_group_carousel_arrow_next", 1]]) {
        const control = carousel.querySelector(selector);
        if (!control) continue;
        control.addEventListener("click", () => {
            if (isTestimonials) {
                pendingRotation = pendingRotation.then(() => rotateTestimonials(track, direction, reducedMotion));
                return;
            }
            const slideWidth = track.firstElementChild.offsetWidth;
            const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
            track.scrollBy({left: direction * (slideWidth + gap), behavior: reducedMotion.matches ? "auto" : "smooth"});
        });
        enableKeyboardActivation(control);
    }
});

document.querySelectorAll(".et_pb_gallery_fullwidth").forEach((gallery) => {
    const slides = Array.from(gallery.querySelectorAll(".et_pb_gallery_item"));
    if (slides.length < 2) return;
    let index = 0;
    let advanceTimer;
    let finishFade;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const controls = document.createElement("div");
    controls.className = "migration-gallery-controls";

    slides.forEach((slide, position) => {
        slide.classList.add("migration-gallery-item");
        slide.hidden = position !== index;
    });

    function showSlide(next) {
        window.clearTimeout(advanceTimer);
        finishFade?.();
        const outgoing = slides[index];
        index = (next + slides.length) % slides.length;
        slides[index].hidden = false;

        if (outgoing !== slides[index] && !reducedMotion.matches) {
            outgoing.classList.add("migration-gallery-fading");
            outgoing.inert = true;
            const fade = outgoing.animate([{opacity: 1}, {opacity: 0}], {
                duration: 500,
                easing: "ease-in-out",
                fill: "forwards",
            });
            finishFade = () => {
                outgoing.hidden = true;
                outgoing.classList.remove("migration-gallery-fading");
                outgoing.inert = false;
                fade.cancel();
                finishFade = undefined;
            };
            fade.onfinish = finishFade;
        } else if (outgoing !== slides[index]) {
            outgoing.hidden = true;
        }

        advanceTimer = window.setTimeout(() => showSlide(index + 1), 3000);
    }
    for (const [label, direction] of [["Previous photo", -1], ["Next photo", 1]]) {
        const control = document.createElement("button");
        control.type = "button";
        control.className = direction === -1 ? "migration-gallery-prev" : "migration-gallery-next";
        control.setAttribute("aria-label", label);
        control.addEventListener("click", () => showSlide(index + direction));
        controls.append(control);
    }
    gallery.append(controls);

    const viewer = document.createElement("dialog");
    const photoLinks = slides.map((slide) => slide.querySelector("a[href]:has(img)"));
    if (typeof viewer.showModal === "function" && photoLinks.every(Boolean)) {
        viewer.className = "migration-photo-viewer";
        viewer.setAttribute("aria-label", "Carousel photo");
        let viewedIndex = 0;

        function viewerButton(className, label, action) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = className;
            button.setAttribute("aria-label", label);
            button.addEventListener("click", action);
            return button;
        }

        const frame = document.createElement("div");
        frame.className = "migration-photo-frame";
        let closing = false;
        async function close() {
            if (!viewer.open || closing) return;
            if (reducedMotion.matches || typeof frame.animate !== "function") {
                viewer.close();
                return;
            }

            closing = true;
            const exit = frame.animate([
                {transform: "translate(0, 0) scale(1)"},
                {transform: "translate(-6vw, -100vh) scale(.35)"},
            ], {duration: 250, easing: "ease-in", fill: "forwards"});

            try {
                await exit.finished;
            } finally {
                viewer.close();
                exit.cancel();
                closing = false;
            }
        }
        const closeButton = viewerButton("migration-photo-close", "Close photo", close);
        closeButton.autofocus = true;
        const nextPhoto = viewerButton("migration-photo-image", "Next photo",
            () => displayPhoto(viewedIndex + 1));
        const photo = document.createElement("img");
        nextPhoto.append(photo);
        frame.append(closeButton, nextPhoto);
        viewer.append(frame);

        function displayPhoto(next) {
            if (closing) return;
            viewedIndex = (next + photoLinks.length) % photoLinks.length;
            const link = photoLinks[viewedIndex];
            photo.alt = link.querySelector("img").alt;
            photo.src = link.href;
        }

        for (const [direction, side, label] of [[-1, "prev", "Previous photo"], [1, "next", "Next photo"]]) {
            viewer.append(viewerButton(`migration-photo-arrow migration-photo-${side}`, label,
                () => displayPhoto(viewedIndex + direction)));
        }

        document.body.append(viewer);
        viewer.addEventListener("click", (event) => {
            if (event.target === viewer) close();
        });
        viewer.addEventListener("keydown", (event) => {
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                displayPhoto(viewedIndex + (event.key === "ArrowLeft" ? -1 : 1));
            }
        });
        viewer.addEventListener("cancel", (event) => {
            event.preventDefault();
            close();
        });
        viewer.addEventListener("close", () => showSlide(viewedIndex));

        gallery.addEventListener("click", (event) => {
            if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            const clicked = photoLinks.indexOf(event.target.closest(".et_pb_gallery_item a[href]"));
            if (clicked === -1) return;

            event.preventDefault();
            window.clearTimeout(advanceTimer);
            displayPhoto(clicked);
            viewer.showModal();
        });
    }

    showSlide(0);
});

const dismissalCookie = "fancy_cow_newsletter_dismissed";
const cookieLifetime = 30 * 24 * 60 * 60;

function rememberNewsletterDismissed() {
    document.cookie = `${dismissalCookie}=yes; Max-Age=${cookieLifetime}; Path=/; SameSite=Lax`;
}

// Mailchimp signup forms: the popup on the home page and the footer on every page.
document.querySelectorAll("form.newsletter-form").forEach((form) => {
    const status = form.nextElementSibling;
    form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const submit = form.querySelector("button[type=submit]");
        submit.disabled = true;
        status.textContent = "Subscribing…";
        try {
            // no-cors: Mailchimp can't be read cross-origin, so we only learn that the request was sent.
            await fetch(form.action, {method: "POST", mode: "no-cors", body: new URLSearchParams(new FormData(form))});
            form.hidden = true;
            status.textContent = "Thanks! Check your email to confirm your subscription.";
            rememberNewsletterDismissed(); // don't pop up the signup for someone who just subscribed
        } catch {
            submit.disabled = false;
            status.textContent = "Sorry, something went wrong. Please try again.";
        }
    });
});

const newsletter = document.getElementById("newsletter-popup");

if (newsletter && typeof newsletter.showModal === "function") {
    let shown = false;

    function canAutoShow() {
        return !shown && !document.cookie.split(";").some(
            (cookie) => cookie.trim() === dismissalCookie + "=yes"
        );
    }

    function openNewsletter() {
        if (document.querySelector("dialog[open]")) return;
        shown = true;
        window.removeEventListener("scroll", maybeShowOnScroll);
        newsletter.showModal();
    }

    function maybeShowNewsletter() {
        if (canAutoShow()) openNewsletter();
    }

    function maybeShowOnScroll() {
        const scrollableDistance = document.documentElement.scrollHeight - window.innerHeight;
        if (scrollableDistance > 0 && window.scrollY >= scrollableDistance / 4) {
            maybeShowNewsletter();
        }
    }

    newsletter.querySelector(".newsletter-close").addEventListener("click", () => newsletter.close());
    newsletter.addEventListener("close", rememberNewsletterDismissed);

    for (const button of document.querySelectorAll(".newsletter-reopen")) {
        button.hidden = false;
        button.addEventListener("click", openNewsletter);
    }

    if (canAutoShow()) {
        window.setTimeout(maybeShowNewsletter, 5000);
        window.addEventListener("scroll", maybeShowOnScroll, {passive: true});
    }
}
