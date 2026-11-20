// Regenerates the editable parts of the site from content/*.json.
// Usage: node scripts/build.mjs
// Each editable region in an HTML file sits between <!-- content:NAME:start --> and <!-- content:NAME:end -->.
import fs from "node:fs";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Photos are stored as "./assets/x.jpg" (existing) or "/assets/uploads/x.jpg" (uploaded in the editor).
// Both mean "from the site root"; each page turns that into a path relative to itself (prefix "./" or "../").
// Full web addresses (https://...) are left alone.
const isUrl = (p) => /^https?:\/\//i.test(String(p));
const rootPath = (p) => isUrl(p) ? String(p) : "./" + String(p).replace(/^(\.\/|\/)/, "");
const sitePath = (p, prefix) => isUrl(p) ? String(p) : prefix + rootPath(p).slice(2);
const sitePathSrcset = (srcset, prefix) =>
    srcset.split(",").map((s) => sitePath(s.trim(), prefix)).join(", ");

// Only reuse the resized versions while the photo is unchanged; a replaced photo gets a plain src.
const resizedVersions = (photo) => photo.srcset && rootPath(photo.srcset).startsWith(rootPath(photo.image));


// Text helpers for the Contact page. Empty fields produce no markup, so a removed section simply disappears.
const lines = (text) => String(text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map(esc).join("<br/>");
const safeUrl = (u) => (/^(https?:|tel:|mailto:|\/|\.)/i.test(String(u ?? "").trim()) ? esc(String(u).trim()) : "");
const link = (url, label) => {
    const href = safeUrl(url);
    return href && label ? `<a href="${href}" rel="noopener" target="_blank">${esc(label)}</a>` : "";
};
const para = (html, cls = "preFade fadeIn") => (html ? `<p class="${cls}">${html}</p>
` : "");

// Links typed in the editor: full web addresses open in a new tab; "/about/" or "./about/" mean pages on this site.
const linkHref = (url, prefix) => {
    const u = String(url ?? "").trim();
    if (isUrl(u)) return { href: esc(u), external: true };
    if (/^(tel:|mailto:)/i.test(u)) return { href: esc(u), external: false };
    if (/^(\/|\.\/|\.\.\/)/.test(u)) return { href: esc(u.startsWith("../") ? u : sitePath(u, prefix)), external: false };
    return { href: "", external: false };
};
const plainLink = (url, text, prefix) => {
    const { href, external } = linkHref(url, prefix);
    return href && text ? `<a href="${href}"${external ? ' rel="noopener" target="_blank"' : ""}>${esc(text)}</a>` : "";
};
// A Divi button. Divi styled six of them by number, so each button on the page keeps its own number.
// The hero button has its own Divi style (white pill); the others share the outlined style.
const buttonPreset = (n) => (n === 0
    ? "preset--group--divi-button--divi-button--h1c8vfa--l25x2oe8u2 preset--module--divi-button--default"
    : "preset--group--divi-button--divi-button--hi917qs--default preset--module--divi-button--default");
const anchor = (n, text, url, prefix) => {
    const { href, external } = linkHref(url, prefix);
    return href && text
        ? `<a class="et_pb_button_${n} et_pb_button et_pb_bg_layout_dark et_pb_module et_flex_module ${buttonPreset(n)}" href="${href}"${external ? ' rel="noopener" target="_blank"' : ""}>${esc(text)}</a>`
        : "";
};
const h3 = (t) => (t ? `<h3>${esc(t)}</h3>\n` : "");
const spanParas = (text) => lines(text).split("<br/>").filter(Boolean).map((t) => `<p><span>${t}</span></p>\n`).join("");
const picture = (n, p, prefix) => {
    if (!p?.image) return "";
    const src = esc(sitePath(p.image, prefix));
    const srcset = resizedVersions(p) ? ` srcset="${esc(sitePathSrcset(p.srcset, prefix))}" sizes="(max-width: 980px) 100vw, 50vw"` : "";
    return `<div class="et_pb_image_${n} et_pb_image et_pb_module et_flex_module"><span class="et_pb_image_wrap">` +
        `<img alt="${esc(p.alt)}" decoding="async" loading="lazy" src="${src}"${srcset}/></span></div>`;
};

const renderers = {
    gallery: (home, prefix) => home.gallery.map((photo, i) => {
        const src = esc(sitePath(photo.image, prefix));
        const srcset = resizedVersions(photo) ? ` srcset="${esc(sitePathSrcset(photo.srcset, prefix))}" sizes="(max-width: 980px) 100vw, 50vw"` : "";
        return `<div class="et_pb_gallery_item et_pb_gallery_item_0_${i}"><div class="et_pb_gallery_image landscape">` +
            `<a href="${src}"><img alt="${esc(photo.alt)}" decoding="async" loading="lazy" src="${src}"${srcset}/>` +
            `<span class="et_overlay"></span></a></div></div>`;
    }).join(""),

    carousel: (about, prefix) => about.carousel.map((photo, i) => {
        const src = esc(sitePath(photo.image, prefix));
        const srcset = resizedVersions(photo) ? ` srcset="${esc(sitePathSrcset(photo.srcset, prefix))}" sizes="(max-width: 767px) 100vw, 40vw"` : "";
        // The focus point keeps the crop on the subject (default: the middle of the photo).
        const focus = /^\d{1,3}% \d{1,3}%$/.test(photo.focus || "") ? photo.focus : "50% 50%";
        return `<div class="et_pb_group_carousel_slide"><div class="et_pb_group_${i} et_pb_group et_pb_module et_flex_group et_pb_css_mix_blend_mode_passthrough">
` +
            `<div class="et_pb_image_${i} et_pb_image et_pb_module et_flex_module"><span class="et_pb_image_wrap">` +
            `<img alt="${esc(photo.alt)}" decoding="async" loading="lazy" src="${src}"${srcset} style="object-position: ${focus}"/></span></div>
</div></div>`;
    }).join(""),

    store_heading: (c) => (c.store_heading ? `<h3 class="preFade fadeIn">${esc(c.store_heading)}</h3>
` : ""),

    store_details: (c) => {
        const phone = c.phone_number && c.phone_display
            ? `<strong>Phone:</strong> ${link("tel:" + String(c.phone_number).replace(/[^\d+]/g, ""), c.phone_display)}` : "";
        const address = [lines(c.address), phone].filter(Boolean).join("<br/>");
        const hours = lines(c.hours);
        const order = [esc(c.order_text), link(c.store_url, c.order_link_text), esc(c.order_text_after)].filter(Boolean).join(" ");
        const events = (c.events || []).filter((e) => e.title || e.details).map((e) => {
            const title = e.title ? (link(e.link, e.title) || `<strong>${esc(e.title)}</strong>`) : "";
            return para([title, lines(e.details)].filter(Boolean).join("<br/>"));
        }).join("");
        return para(address) +
            para(hours && `<strong>${esc(c.hours_heading || "Store Hours")}<br/></strong>${hours}`) +
            para(order && `<strong>${esc(c.order_heading || "Order Fulfillment")}</strong><br/>${order}`) +
            events;
    },

    reach_heading: (c) => (c.reach_heading ? `<h3 class="preFade fadeIn">${esc(c.reach_heading)}</h3>
` : ""),

    reach_text: (c) => {
        const store = link(c.store_url, c.reach_store_link_text);
        return para(lines(c.reach_intro), "") +
            para([esc(c.reach_store_prompt), store && `<strong>${store}</strong>`].filter(Boolean).join("<br/>"), "");
    },

    testimonials: (home) => (home.testimonials || []).filter((t) => t.name || t.text).map((t) => {
        // Every card reuses the first card's Divi classes, which carry the styling.
        const paragraphs = lines(t.text).split("<br/>").filter(Boolean).map((p) => `<p class="">${p}</p>`).join("\n");
        return `<div class="et_pb_group_carousel_slide"><div class="et_pb_group_1 et_pb_group et_pb_module et_flex_group et_pb_css_mix_blend_mode_passthrough">` +
            `<div class="et_pb_icon_0 et_pb_icon et_pb_module et_flex_module"><span class="et_pb_icon_wrap"><span class="et-pb-icon">{</span></span></div>` +
            `<div class="et_pb_heading_2 et_pb_heading et_pb_module et_block_module"><div class="et_pb_heading_container"><h3 class="et_pb_module_header">${esc(t.name)}</h3></div></div>` +
            `<div class="et_pb_text_7 et_pb_text et_pb_bg_layout_light et_pb_module et_block_module preset--group--divi-text--divi-font-body--h19rs5u--default preset--group--divi-text--divi-font-body--h1yjkjr--default"><div class="et_pb_text_inner">${paragraphs}</div></div>` +
            `</div></div>`;
    }).join(""),

    // ---- Home page sections (hero, mission, who we are, photo strip, what we do, testimonial links, practices)
    hero_title: (c) => (c.hero?.title ? `<h1 class="et_pb_module_header">${esc(c.hero.title)}</h1>` : ""),
    hero_button: (c, prefix) => anchor(0, c.hero?.button_text, c.hero?.button_url, prefix),

    mission_heading: (c) => h3(c.mission?.heading),
    mission_text: (c) => spanParas(c.mission?.text),

    who_image: (c, prefix) => picture(0, c.who, prefix),
    who_heading: (c) => h3(c.who?.heading),
    who_text: (c) => spanParas(c.who?.text),
    who_button: (c, prefix) => anchor(1, c.who?.button_text, c.who?.button_url, prefix),

    strip: (c, prefix) => (c.strip || []).filter((s) => s.image).map((s) =>
        `<figure class="deg-gallery-item deg-with-animation deg-fade-in" style="width:200px;">\n` +
        `<img alt="${esc(s.alt)}" class="deg-img-element" loading="lazy" src="${esc(sitePath(s.image, prefix))}"/>\n` +
        `<span class="et_overlay et_pb_inline_icon"></span>\n</figure>\n`).join(""),

    wwd_heading: (c) => h3(c.what_we_do?.heading),
    wwd_left: (c) => {
        const w = c.what_we_do || {};
        const fade = (t) => (t ? `<p class="preFade fadeIn">${esc(t)}</p>\n` : "");
        const points = (w.points || []).filter((x) => x.text);
        return fade(w.intro) + fade(w.points_intro) +
            (points.length ? `<ul>\n${points.map((x) => `<li>\n${fade(x.text)}</li>\n`).join("")}</ul>\n` : "") +
            fade(w.closing);
    },
    wwd_right: (c) => {
        const w = c.what_we_do || {};
        return lines(w.store_text).split("<br/>").filter(Boolean)
            .map((t) => `<p class="preFade fadeIn"><span style="color: #000000;">${t}</span></p>\n`).join("") +
            (w.tagline ? `<p class="preFade fadeIn"><span class="sqsrte-text-color--accent"><strong>${esc(w.tagline)}</strong> </span></p>\n` : "");
    },
    wwd_button: (c, prefix) => anchor(2, c.what_we_do?.button_text, c.what_we_do?.button_url, prefix),

    tm_heading: (c) => (c.testimonials_section?.heading ? `<h2 class="et_pb_module_header">${esc(c.testimonials_section.heading)}</h2>` : ""),
    tm_review: (c, prefix) => {
        const t = c.testimonials_section || {};
        const a = plainLink(t.review_url, t.review_text, prefix);
        return a ? `<p>${a}</p>\n` : "";
    },
    tm_button: (c, prefix) => anchor(3, c.testimonials_section?.shop_text, c.testimonials_section?.shop_url, prefix),

    practices_image: (c, prefix) => picture(1, c.practices, prefix),
    practices_text: (c) => h3(c.practices?.heading) + spanParas(c.practices?.text),
    practices_button: (c, prefix) => anchor(4, c.practices?.button_text, c.practices?.button_url, prefix),

    awards_button: (c, prefix) => anchor(5, c.awards_button?.text, c.awards_button?.url, prefix),

    // ---- site-wide parts, repeated on every page (header, footer, popup, Mailchimp)
    logo: (s, prefix) => {
        const p = s.logo;
        if (!p?.image) return "";
        const same = resizedVersions(p);
        const srcset = same ? ` srcset="${esc(sitePathSrcset(p.srcset, prefix))}" sizes="(max-width: 980px) 480px, 1280px"` : "";
        const dims = same && p.width && p.height ? ` height="${esc(p.height)}" width="${esc(p.width)}"` : "";
        return `<img alt="${esc(p.alt)}" decoding="async"${dims} loading="lazy" src="${esc(sitePath(p.image, prefix))}"${srcset}/>`;
    },
    shop_button: (s, prefix) => {
        const { href } = linkHref(s.store_url, prefix);
        return href && s.shop_text
            ? `<a class="et_pb_button_0_tb_header et_pb_button et_pb_bg_layout_dark et_pb_module et_flex_module ${buttonPreset(1)}" href="${href}" rel="noopener" target="_blank">${esc(s.shop_text)}</a>`
            : "";
    },
    shop_link: (s, prefix) => {
        const { href } = linkHref(s.store_url, prefix);
        return href && s.shop_text ? `<a href="${href}" rel="noopener" target="_blank">${esc(s.shop_text)}</a>` : "";
    },
    shop_mobile: (s, prefix) => {
        const { href } = linkHref(s.store_url, prefix);
        return href && s.shop_text ? `<a class="" href="${href}">${esc(s.shop_text)}</a>` : "";
    },
    ...Object.fromEntries(["facebook", "instagram"].flatMap((kind) =>
        [["header", "_tb_header"], ["footer", "_tb_footer"], ["page", ""]].map(([where, suffix]) => [
            `social_${kind}_${where}`,
            (s) => {
                const url = String(s[`${kind}_url`] ?? "").trim();
                if (!isUrl(url)) return "";
                const label = kind === "facebook" ? "Facebook" : "Instagram";
                return `<li class="et_pb_social_media_follow_network_${kind === "facebook" ? 0 : 1}${suffix} et_pb_social_media_follow_network et_pb_social_icon et_pb_social_network_link et-social-${kind} et_pb_module et_flex_module preset--group--divi-social-media-follow-network--divi-button--hi917qs--default">` +
                    `<a class="icon" href="${esc(url)}" rel="noopener" target="_blank" title="Follow on ${label}"><span class="et_pb_social_media_follow_network_name">Follow</span></a></li>`;
            },
        ]))),
    subscribe_heading: (s) => (s.subscribe_heading ? `<h1 class="et_pb_module_header">${esc(s.subscribe_heading)}</h1>` : ""),
    subscribe_text: (s) => (s.subscribe_text ? `<p style="text-align: center;">${esc(s.subscribe_text)}</p>\n` : ""),
    mailchimp_hidden: (s) => {
        const mc = mailchimp(s);
        const honeypot = mc ? mc.honeypot : "b_383abebeb1ac706862b05a65e_4372fe23cf"; // address not readable: keep the last known name
        const tag = String(s.mailchimp_tag ?? "").trim();
        return (/^\d+$/.test(tag) ? `<input type="hidden" name="tags" value="${tag}">` : "") +
            `<div style="position:absolute;left:-5000px" aria-hidden="true"><input type="text" name="${esc(honeypot)}" tabindex="-1" value=""></div>`;
    },
    popup_heading: (s) => esc(s.popup_heading),
    popup_text: (s) => esc(s.popup_text),

    page_title: (p) => (p.page_title ? `<h1 class="et_pb_module_header">${esc(p.page_title)}</h1>` : ""),

    products: (p, prefix) => (p.products || []).filter((x) => x.title || x.text || x.image).map((x, pos) => {
        // Divi styled the first five blocks by position (left, right, left, right, left). Later blocks borrow the
        // classes of block 1-4, which keeps the left/right alternation going.
        const k = pos < 5 ? pos : 1 + ((pos - 1) % 4);
        const src = x.image ? esc(sitePath(x.image, prefix)) : "";
        const srcset = x.image && resizedVersions(x) ? ` srcset="${esc(sitePathSrcset(x.srcset, prefix))}" sizes="(max-width: 980px) 100vw, 45vw"` : "";
        const image = src
            ? `<div class="et_pb_image_${k} et_pb_image et_pb_module et_flex_module"><span class="et_pb_image_wrap"><img alt="${esc(x.alt)}" decoding="async" loading="lazy" src="${src}"${srcset}/></span></div>`
            : "";
        const paragraphs = lines(x.text).split("<br/>").filter(Boolean).map((t) => `<p><span>${t}</span></p>`).join("\n");
        const textClasses = "et_pb_bg_layout_light et_pb_module et_flex_module preset--group--divi-text--divi-font-body--h19rs5u--default preset--group--divi-text--divi-font-body--h1yjkjr--default";
        const href = safeUrl(x.button_url);
        const button = href && x.button_text
            ? `<div class="et_pb_module et_pb_button_module_wrapper et_pb_button_${k}_wrapper preset--group--divi-button--divi-button--hi917qs--default_wrapper preset--module--divi-button--default_wrapper">` +
              `<a class="et_pb_button_${k} et_pb_button et_pb_bg_layout_dark et_pb_module et_flex_module preset--group--divi-button--divi-button--hi917qs--default preset--module--divi-button--default" href="${href}" rel="noopener" target="_blank">${esc(x.button_text)}</a></div>`
            : "";
        return `<div class="et_pb_row_${k + 1} et_pb_row et_flex_row">\n` +
            `<div class="et_pb_column_${2 * k + 1} et_pb_column et_flex_column et_pb_css_mix_blend_mode_passthrough et_flex_column_12_24 et_flex_column_12_24_tablet et_flex_column_24_24_phone">\n${image}\n</div>\n` +
            `<div class="et_pb_column_${2 * k + 2} et_pb_column et-last-child et_flex_column et_pb_css_mix_blend_mode_passthrough et_flex_column_12_24 et_flex_column_12_24_tablet et_flex_column_24_24_phone">\n` +
            `<div class="et_pb_group_${k} et_pb_group et_pb_module et_flex_group et_pb_css_mix_blend_mode_passthrough">\n` +
            `<div class="et_pb_text_${2 * k} et_pb_text ${textClasses}"><div class="et_pb_text_inner">${x.title ? `<h3><span>${esc(x.title)}</span></h3>` : ""}\n</div></div>\n` +
            `<div class="et_pb_text_${2 * k + 1} et_pb_text ${textClasses}"><div class="et_pb_text_inner">${paragraphs}\n</div></div>\n</div>\n${button}\n</div>\n</div>\n`;
    }).join(""),

    faq_heading: (p) => (p.faq_heading ? `<h2>${esc(p.faq_heading)}</h2>` : ""),

    faqs: (p) => (p.faqs || []).filter((f) => f.question || f.answer).map((f, i) => {
        // The first question starts open. Divi styled item 0 (top border) and items 1-3 separately; later items reuse item 1.
        const k = i === 0 ? 0 : 1;
        const state = i === 0 ? "et_pb_toggle_open" : "et_pb_toggle_close";
        const answer = lines(f.answer).split("<br/>").filter(Boolean).map((t) => `<p><span>${t}</span></p>`).join("\n");
        return `<div class="et_pb_accordion_item_${k} et_pb_accordion_item et_pb_toggle et_pb_module ${state} et_flex_module preset--group--divi-accordion-item--divi-font-body--h19rs5u--default">` +
            `<h3 class="et_pb_toggle_title">${esc(f.question)}</h3><div class="et_pb_toggle_content et_flex_module">${answer}\n</div></div>\n`;
    }).join(""),

    awards: (home) =>
        `<h3 class="preFade fadeIn">${esc(home.awards_heading)}</h3>\n<ul>\n` +
        home.awards.map((a) =>
            `<li>\n<p class="preFade fadeIn"><span class="sqsrte-text-color--accent"><strong>${esc(a.text)}</strong></span></p>\n</li>\n`
        ).join("") + "</ul>",
};

// Site-wide settings (header, footer, popup, search descriptions, Mailchimp) apply to every page.
const siteRegions = [
    "logo", "shop_button", "shop_link", "shop_mobile",
    "social_facebook_header", "social_instagram_header", "social_facebook_footer", "social_instagram_footer",
    "subscribe_heading", "subscribe_text", "mailchimp_hidden",
];

// Pieces of <head> that are rewritten from the search descriptions (no markers: they are attribute values).
// Width, height and type of a PNG, JPEG or WebP file, read from its header (no image library needed).
const imageInfo = (p) => {
    try {
        const b = fs.readFileSync(rootPath(p).slice(2));
        if (b.readUInt32BE(0) === 0x89504e47) return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), type: "image/png" };
        if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
            const kind = b.toString("ascii", 12, 16);
            if (kind === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, type: "image/webp" };
            if (kind === "VP8L") return { width: 1 + (b[21] | ((b[22] & 0x3f) << 8)), height: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0xf) << 10)), type: "image/webp" };
            if (kind === "VP8X") return { width: 1 + (b[24] | (b[25] << 8) | (b[26] << 16)), height: 1 + (b[27] | (b[28] << 8) | (b[29] << 16)), type: "image/webp" };
        }
        if (b[0] === 0xff && b[1] === 0xd8) {
            for (let i = 2; i < b.length - 9;) {
                if (b[i] !== 0xff) { i++; continue; }
                const marker = b[i + 1];
                if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
                    return { width: b.readUInt16BE(i + 7), height: b.readUInt16BE(i + 5), type: "image/jpeg" };
                }
                i += 2 + b.readUInt16BE(i + 2);
            }
        }
    } catch { /* unreadable image: leave the size tags as they are */ }
    return null;
};

const patchHead = (html, seo, origin) => {
    if (!seo) return html;
    if (seo.image && origin) {
        const url = esc(origin.replace(/\/+$/, "") + rootPath(seo.image).slice(1));
        const info = imageInfo(seo.image);
        const sw = (re, to) => html = html.replace(re, () => to);
        sw(/<meta content="[^"]*" property="og:image"\/>/, `<meta content="${url}" property="og:image"/>`);
        sw(/<meta content="[^"]*" property="og:image:secure_url"\/>/, `<meta content="${url}" property="og:image:secure_url"/>`);
        sw(/<meta content="[^"]*" name="twitter:image"\/>/, `<meta content="${url}" name="twitter:image"/>`);
        if (seo.image_alt) sw(/<meta content="[^"]*" property="og:image:alt"\/>/, `<meta content="${esc(seo.image_alt)}" property="og:image:alt"/>`);
        if (info) {
            sw(/<meta content="[^"]*" property="og:image:width"\/>/, `<meta content="${info.width}" property="og:image:width"/>`);
            sw(/<meta content="[^"]*" property="og:image:height"\/>/, `<meta content="${info.height}" property="og:image:height"/>`);
            sw(/<meta content="[^"]*" property="og:image:type"\/>/, `<meta content="${info.type}" property="og:image:type"/>`);
        }
    }
    const title = esc(seo.title);
    const desc = esc(seo.description);
    const swap = (re, to) => html = html.replace(re, () => to);
    if (seo.title) {
        swap(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
        swap(/<meta content="[^"]*" property="og:title"\/>/, `<meta content="${title}" property="og:title"/>`);
        swap(/<meta content="[^"]*" name="twitter:title"\/>/, `<meta content="${title}" name="twitter:title"/>`);
    }
    if (seo.description) {
        swap(/<meta content="[^"]*" name="description"\/>/, `<meta content="${desc}" name="description"/>`);
        swap(/<meta content="[^"]*" property="og:description"\/>/, `<meta content="${desc}" property="og:description"/>`);
        swap(/<meta content="[^"]*" name="twitter:description"\/>/, `<meta content="${desc}" name="twitter:description"/>`);
    }
    return html;
};

// Mailchimp: accept the form address (".../subscribe/post?u=...&id=...") or the hosted signup page address
// (".../subscribe?u=...&id=...") and point every signup form at it.
const mailchimp = (site) => {
    try {
        const url = new URL(String(site.mailchimp_form_url || "").trim());
        const u = url.searchParams.get("u");
        const id = url.searchParams.get("id");
        if (!u || !id || !/^[\w.-]+$/.test(u + id)) return null;
        const f = url.searchParams.get("f_id");
        return {
            action: `${url.origin}/subscribe/post?u=${u}&id=${id}${f ? `&f_id=${f}` : ""}`,
            honeypot: `b_${u}_${id}`,
        };
    } catch {
        return null;
    }
};
const patchForms = (html, site) => {
    const mc = mailchimp(site);
    if (!mc) return html;
    return html.replace(/(<form class="newsletter-form[^"]*" action=")[^"]*(")/g, (m, a, b) => a + esc(mc.action) + b);
};

const pages = [
    { file: "index.html", prefix: "./", seo: "home", popup: true, content: "content/home.json", regions: ["hero_title", "hero_button", "mission_heading", "mission_text", "who_image", "who_heading", "who_text", "who_button", "strip", "wwd_heading", "wwd_left", "wwd_right", "wwd_button", "gallery", "awards", "awards_button", "tm_heading", "tm_review", "tm_button", "testimonials", "practices_image", "practices_text", "practices_button"] },
    { file: "contact/index.html", prefix: "../", seo: "contact", page_social: true, content: "content/contact.json", regions: ["store_heading", "store_details", "reach_heading", "reach_text"] },
    { file: "products/index.html", prefix: "../", seo: "products", content: "content/products.json", regions: ["page_title", "products", "faq_heading", "faqs"] },
    { file: "about/index.html", prefix: "../", seo: "about", content: "content/about.json", regions: ["carousel"] },
];

// Replace the content between every pair of markers named `name` (a region may appear more than once).
function fill(html, name, render, file) {
    const start = `<!-- content:${name}:start -->`;
    const end = `<!-- content:${name}:end -->`;
    let out = "";
    let pos = 0;
    let count = 0;
    for (;;) {
        const from = html.indexOf(start, pos);
        if (from === -1) break;
        const to = html.indexOf(end, from);
        if (to === -1) throw new Error(`Missing end marker for "${name}" in ${file}`);
        out += html.slice(pos, from + start.length) + render + html.slice(to, to + end.length);
        pos = to + end.length;
        count++;
    }
    if (!count) throw new Error(`Markers for "${name}" not found in ${file}`);
    return out + html.slice(pos);
}

const site = JSON.parse(fs.readFileSync("content/site.json", "utf8"));

for (const page of pages) {
    const data = JSON.parse(fs.readFileSync(page.content, "utf8"));
    let html = fs.readFileSync(page.file, "utf8");
    for (const name of page.regions) html = fill(html, name, renderers[name](data, page.prefix), page.file);

    const siteList = [...siteRegions];
    if (page.popup) siteList.push("popup_heading", "popup_text");
    if (page.page_social) siteList.push("social_facebook_page", "social_instagram_page");
    for (const name of siteList) html = fill(html, name, renderers[name](site, page.prefix), page.file);

    html = patchHead(html, site.seo?.[page.seo], site.site_url);
    html = patchForms(html, site);
    fs.writeFileSync(page.file, html);
    console.log(`Updated ${page.file} from ${page.content} and content/site.json`);
}
