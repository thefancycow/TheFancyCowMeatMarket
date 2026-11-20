// Live preview for the editor: shows the Awards & Prizes section as she types.
// It is an approximation of the real page (same photos and wording, simplified styling).
(function () {
  var CMS = window.CMS;
  var h = window.h;
  var createClass = window.createClass;
  if (!CMS || !h || !createClass) {
    console.warn("Preview helpers not available; the editor will show its default preview.");
    return;
  }

  CMS.registerPreviewStyle("preview.css");

  var toPlain = function (value) {
    return value && typeof value.toJS === "function" ? value.toJS() : value;
  };

  var photoGrid = function (photos, photoUrl, withFocus) {
    var first = photos[0];
    return h("div", null,
      first
        ? h("div", { className: "carousel-main" },
            h("img", { src: photoUrl(first.image), alt: first.alt || "", style: withFocus ? { objectPosition: first.focus || "50% 50%" } : null }),
            h("span", { className: "carousel-count" }, "1 of " + photos.length))
        : h("p", { className: "empty" }, "No photos yet."),
      photos.length > 1
        ? h("div", { className: "carousel-thumbs" },
            photos.map(function (p, i) {
              return h("img", { key: i, src: photoUrl(p.image), alt: p.alt || "", style: withFocus ? { objectPosition: p.focus || "50% 50%" } : null });
            }))
        : null);
  };

  // New uploads resolve through getAsset; existing photos live next to the site, one folder up from /admin/.
  var makePhotoUrl = function (getAsset) {
    return function (path) {
      if (!path) return "";
      var asset = getAsset ? String(getAsset(path)) : "";
      if (asset && asset !== "undefined" && asset.indexOf("[object") !== 0 && asset !== path) return asset;
      return "../" + String(path).replace(/^\.?\//, "");
    };
  };

  var AboutPreview = createClass({
    render: function () {
      var data = toPlain(this.props.entry.get("data")) || {};
      return h("div", { className: "about-preview" },
        h("p", { className: "preview-note" }, "Preview: the About Us carousel shows these photos in this order, cropped to a wide frame."),
        photoGrid(data.carousel || [], makePhotoUrl(this.props.getAsset), true));
    },
  });

  // Home page: every section in page order. An approximation of the real page (same wording, simplified styling).
  var HomePreview = createClass({
    render: function () {
      var data = toPlain(this.props.entry.get("data")) || {};
      var photoUrl = makePhotoUrl(this.props.getAsset);
      var hero = data.hero || {};
      var mission = data.mission || {};
      var who = data.who || {};
      var wwd = data.what_we_do || {};
      var ts = data.testimonials_section || {};
      var practices = data.practices || {};
      var awardsButton = data.awards_button || {};
      var awards = data.awards || [];
      var testimonials = data.testimonials || [];
      var strip = (data.strip || []).filter(function (s) { return s.image; });

      var paras = function (text) {
        return splitLines(text).map(function (t, i) { return h("p", { key: i }, t); });
      };
      var button = function (text, url) {
        return text && url ? h("span", { className: "product-button" }, text) : null;
      };
      var block = function (title, children) {
        return h("div", { className: "home-block" }, title ? h("h3", null, title) : null, children);
      };

      return h("div", { className: "home-preview" },
        h("p", { className: "preview-note" }, "Preview: sections appear in page order. Anything left empty is not shown."),
        h("div", { className: "home-hero" },
          hero.title ? h("h1", null, hero.title) : null,
          button(hero.button_text, hero.button_url)),
        block(mission.heading, paras(mission.text)),
        h("div", { className: "product-row" },
          h("div", { className: "product-photo" }, who.image ? h("img", { src: photoUrl(who.image), alt: who.alt || "" }) : null),
          h("div", null,
            who.heading ? h("h3", null, who.heading) : null,
            paras(who.text),
            button(who.button_text, who.button_url))),
        strip.length
          ? h("div", { className: "home-strip" }, strip.map(function (s, i) { return h("img", { key: i, src: photoUrl(s.image), alt: s.alt || "" }); }))
          : null,
        block(wwd.heading,
          h("div", { className: "contact-columns" },
            h("div", null,
              wwd.intro ? h("p", null, wwd.intro) : null,
              wwd.points_intro ? h("p", null, wwd.points_intro) : null,
              (wwd.points || []).length
                ? h("ul", null, (wwd.points || []).map(function (p, i) { return h("li", { key: i }, p.text || ""); }))
                : null,
              wwd.closing ? h("p", null, wwd.closing) : null),
            h("div", null,
              paras(wwd.store_text),
              wwd.tagline ? h("p", null, h("strong", { style: { color: "#e40187" } }, wwd.tagline)) : null,
              button(wwd.button_text, wwd.button_url)))),
        h("div", { className: "awards-preview" },
          photoGrid(data.gallery || [], photoUrl, false),
          h("div", null,
            h("h3", null, data.awards_heading || ""),
            awards.length
              ? h("ul", null, awards.map(function (a, i) { return h("li", { key: i }, a.text || ""); }))
              : h("p", { className: "empty" }, "No awards yet."),
            button(awardsButton.text, awardsButton.url))),
        h("div", { className: "testimonials-preview" },
          ts.heading ? h("h4", null, ts.heading) : null,
          testimonials.length
            ? testimonials.map(function (t, i) {
                return h("blockquote", { key: i }, h("strong", null, t.name || ""), paras(t.text));
              })
            : h("p", { className: "empty" }, "No testimonials yet."),
          ts.review_text && ts.review_url ? h("p", null, h("a", { href: ts.review_url }, ts.review_text)) : null,
          button(ts.shop_text, ts.shop_url)),
        h("div", { className: "product-row" },
          h("div", { className: "product-photo" }, practices.image ? h("img", { src: photoUrl(practices.image), alt: practices.alt || "" }) : null),
          h("div", null,
            practices.heading ? h("h3", null, practices.heading) : null,
            paras(practices.text),
            button(practices.button_text, practices.button_url))));
    },
  });

  // Contact page: same wording and order as the real page; empty fields leave nothing behind.
  var splitLines = function (text) {
    return String(text || "").split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  };
  var withBreaks = function (parts) {
    var out = [];
    parts.forEach(function (p, i) { if (i) out.push(h("br", { key: "b" + i })); out.push(p); });
    return out;
  };

  var ContactPreview = createClass({
    render: function () {
      var c = toPlain(this.props.entry.get("data")) || {};
      var linkTo = function (url, label) { return url && label ? h("a", { href: url }, label) : label || null; };
      var address = splitLines(c.address);
      var addressParts = address.concat(c.phone_display ? [h("span", null, h("strong", null, "Phone: "), c.phone_display)] : []);
      var hours = splitLines(c.hours);
      var orderBits = [c.order_text, c.order_link_text ? h("a", { href: c.store_url || "#" }, c.order_link_text) : null, c.order_text_after].filter(Boolean);
      var events = (c.events || []).filter(function (e) { return e.title || e.details; });

      return h("div", { className: "contact-preview" },
        h("p", { className: "preview-note" }, "Preview: the map stays as it is. Empty sections do not appear on the page."),
        h("div", { className: "contact-columns" },
          h("div", null,
            c.store_heading ? h("h3", null, c.store_heading) : null,
            addressParts.length ? h("p", null, withBreaks(addressParts)) : null,
            hours.length ? h("p", null, h("strong", null, c.hours_heading || "Store Hours"), h("br"), withBreaks(hours)) : null,
            orderBits.length ? h("p", null, h("strong", null, c.order_heading || "Order Fulfillment"), h("br"), orderBits.map(function (b, i) { return h("span", { key: i }, i ? " " : "", b); })) : null,
            events.map(function (e, i) {
              return h("p", { key: i }, withBreaks([e.title ? (e.link ? h("a", { href: e.link }, e.title) : h("strong", null, e.title)) : null].concat(splitLines(e.details)).filter(Boolean)));
            })),
          h("div", { className: "contact-map-stub" }, "Map (not editable)")),
        h("div", { className: "contact-columns" },
          h("div", null,
            c.reach_heading ? h("h3", null, c.reach_heading) : null,
            c.reach_intro ? h("p", null, c.reach_intro) : null,
            c.reach_store_prompt || c.reach_store_link_text
              ? h("p", null, c.reach_store_prompt, c.reach_store_prompt && c.reach_store_link_text ? h("br") : null,
                  c.reach_store_link_text ? h("strong", null, h("a", { href: c.store_url || "#" }, c.reach_store_link_text)) : null)
              : null),
          h("div", null)));
    },
  });

  // Products page: product blocks alternate photo side, then the FAQs.
  var ProductsPreview = createClass({
    render: function () {
      var data = toPlain(this.props.entry.get("data")) || {};
      var photoUrl = makePhotoUrl(this.props.getAsset);
      var paragraphs = function (text) {
        return splitLines(text).map(function (t, i) { return h("p", { key: i }, t); });
      };
      var products = (data.products || []).filter(function (p) { return p.title || p.text || p.image; });
      var faqs = (data.faqs || []).filter(function (f) { return f.question || f.answer; });
      return h("div", { className: "products-preview" },
        h("p", { className: "preview-note" }, "Preview: the photo switches sides down the page. Sections without a button link show no button."),
        data.page_title ? h("h1", { style: { margin: "1rem", font: "2.4rem/1.2 Georgia, serif", color: "#353132" } }, data.page_title) : null,
        products.map(function (p, i) {
          return h("div", { key: i, className: "product-row" + (i % 2 ? " flip" : "") },
            h("div", { className: "product-photo" }, p.image ? h("img", { src: photoUrl(p.image), alt: p.alt || "" }) : null),
            h("div", null,
              p.title ? h("h3", null, p.title) : null,
              paragraphs(p.text),
              p.button_text && p.button_url ? h("span", { className: "product-button" }, p.button_text) : null));
        }),
        h("div", { className: "faq-preview" },
          data.faq_heading ? h("h2", null, data.faq_heading) : null,
          faqs.length
            ? faqs.map(function (f, i) {
                return h("div", { key: i, className: "faq-item" }, h("h4", null, f.question || ""), paragraphs(f.answer));
              })
            : h("p", { className: "empty" }, "No questions yet.")));
    },
  });

  // Site-wide: a sketch of the header and footer, then how each page looks in a Google result.
  var SitePreview = createClass({
    render: function () {
      var s = toPlain(this.props.entry.get("data")) || {};
      var logo = s.logo || {};
      var seo = s.seo || {};
      var self = this;
      var pages = [["home", "Home page"], ["about", "About page"], ["products", "Products page"], ["contact", "Contact page"]];
      return h("div", { className: "site-preview" },
        h("p", { className: "preview-note" }, "Preview: a sketch of the header and footer, and how pages appear in Google."),
        h("div", { className: "site-header" },
          logo.image ? h("img", { src: makePhotoUrl(this.props.getAsset)(logo.image), alt: logo.alt || "" }) : null,
          h("span", null, "Home  About  Products  Contact"),
          s.facebook_url ? h("span", null, "Facebook") : null,
          s.instagram_url ? h("span", null, "Instagram") : null,
          s.store_url && s.shop_text ? h("span", { className: "product-button" }, s.shop_text) : null),
        h("div", { className: "site-footer" },
          s.subscribe_heading ? h("h3", null, s.subscribe_heading) : null,
          s.subscribe_text ? h("p", null, s.subscribe_text) : null,
          h("p", { className: "empty" }, "First Name  |  Last Name  |  Email  |  Sign-Up")),
        h("div", { className: "serp-list" },
          pages.map(function (p) {
            var d = seo[p[0]] || {};
            return h("div", { key: p[0], className: "serp" },
              h("div", { className: "serp-title" }, d.title || "(no title)"),
              h("div", { className: "serp-desc" }, d.description || ""),
              d.image ? h("img", { className: "serp-image", src: makePhotoUrl(self.props.getAsset)(d.image), alt: d.image_alt || "" }) : null,
              h("div", { className: "serp-count" }, p[1] + ": title " + String(d.title || "").length + " characters, description " + String(d.description || "").length));
          })));
    },
  });

  CMS.registerPreviewTemplate("home", HomePreview);
  CMS.registerPreviewTemplate("site", SitePreview);
  CMS.registerPreviewTemplate("products", ProductsPreview);
  CMS.registerPreviewTemplate("about", AboutPreview);
  CMS.registerPreviewTemplate("contact", ContactPreview);
})();
