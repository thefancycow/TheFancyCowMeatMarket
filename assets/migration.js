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
    showSlide(0);
});
