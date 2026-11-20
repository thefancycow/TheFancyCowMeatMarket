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

    awards: (home) =>
        `<h3 class="preFade fadeIn">${esc(home.awards_heading)}</h3>\n<ul>\n` +
        home.awards.map((a) =>
            `<li>\n<p class="preFade fadeIn"><span class="sqsrte-text-color--accent"><strong>${esc(a.text)}</strong></span></p>\n</li>\n`
        ).join("") + "</ul>",
};

const pages = [
    { file: "index.html", prefix: "./", content: "content/home.json", regions: ["gallery", "awards", "testimonials"] },
    { file: "contact/index.html", prefix: "../", content: "content/contact.json", regions: ["store_heading", "store_details", "reach_heading", "reach_text"] },
    { file: "about/index.html", prefix: "../", content: "content/about.json", regions: ["carousel"] },
];

for (const page of pages) {
    const data = JSON.parse(fs.readFileSync(page.content, "utf8"));
    let html = fs.readFileSync(page.file, "utf8");
    for (const name of page.regions) {
        const start = `<!-- content:${name}:start -->`;
        const end = `<!-- content:${name}:end -->`;
        const from = html.indexOf(start);
        const to = html.indexOf(end);
        if (from === -1 || to === -1 || to < from) throw new Error(`Markers for "${name}" not found in ${page.file}`);
        html = html.slice(0, from + start.length) + renderers[name](data, page.prefix) + html.slice(to);
    }
    fs.writeFileSync(page.file, html);
    console.log(`Updated ${page.file} from ${page.content}`);
}
