// Regenerates the editable parts of the site from content/*.json.
// Usage: node scripts/build.mjs
// Each editable region in an HTML file sits between <!-- content:NAME:start --> and <!-- content:NAME:end -->.
import fs from "node:fs";

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Photos are stored as "./assets/x.jpg" (existing) or "/assets/uploads/x.jpg" (uploaded in the editor).
// Pages live at the site root, so make both relative.
const sitePath = (p) => (p.startsWith("/") ? "." + p : p);

const renderers = {
    gallery: (home) => home.gallery.map((photo, i) => {
        const src = esc(sitePath(photo.image));
        // Only reuse the resized versions while the photo is unchanged; a replaced photo gets a plain src.
        const srcset = photo.srcset && photo.srcset.startsWith(sitePath(photo.image)) ? ` srcset="${esc(photo.srcset)}" sizes="(max-width: 980px) 100vw, 50vw"` : "";
        return `<div class="et_pb_gallery_item et_pb_gallery_item_0_${i}"><div class="et_pb_gallery_image landscape">` +
            `<a href="${src}"><img alt="${esc(photo.alt)}" decoding="async" loading="lazy" src="${src}"${srcset}/>` +
            `<span class="et_overlay"></span></a></div></div>`;
    }).join(""),

    awards: (home) =>
        `<h3 class="preFade fadeIn">${esc(home.awards_heading)}</h3>\n<ul>\n` +
        home.awards.map((a) =>
            `<li>\n<p class="preFade fadeIn"><span class="sqsrte-text-color--accent"><strong>${esc(a.text)}</strong></span></p>\n</li>\n`
        ).join("") + "</ul>",
};

const pages = [{ file: "index.html", content: "content/home.json", regions: ["gallery", "awards"] }];

for (const page of pages) {
    const data = JSON.parse(fs.readFileSync(page.content, "utf8"));
    let html = fs.readFileSync(page.file, "utf8");
    for (const name of page.regions) {
        const start = `<!-- content:${name}:start -->`;
        const end = `<!-- content:${name}:end -->`;
        const from = html.indexOf(start);
        const to = html.indexOf(end);
        if (from === -1 || to === -1 || to < from) throw new Error(`Markers for "${name}" not found in ${page.file}`);
        html = html.slice(0, from + start.length) + renderers[name](data) + html.slice(to);
    }
    fs.writeFileSync(page.file, html);
    console.log(`Updated ${page.file} from ${page.content}`);
}
