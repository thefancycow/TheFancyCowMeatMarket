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

  var HomePreview = createClass({
    render: function () {
      var entry = this.props.entry;
      var getAsset = this.props.getAsset;
      var data = toPlain(entry.get("data")) || {};
      var photos = data.gallery || [];
      var awards = data.awards || [];

      // New uploads resolve through getAsset; existing photos live next to the site, one folder up from /admin/.
      var photoUrl = function (path) {
        if (!path) return "";
        var asset = getAsset ? String(getAsset(path)) : "";
        if (asset && asset !== "undefined" && asset.indexOf("[object") !== 0 && asset !== path) return asset;
        return "../" + String(path).replace(/^\.?\//, "");
      };

      var first = photos[0];
      return h("div", null,
        h("p", { className: "preview-note" }, "Preview: the live carousel shows these photos one at a time, in this order."),
        h("div", { className: "awards-preview" },
          h("div", null,
            first
              ? h("div", { className: "carousel-main" },
                  h("img", { src: photoUrl(first.image), alt: first.alt || "" }),
                  h("span", { className: "carousel-count" }, "1 of " + photos.length))
              : h("p", { className: "empty" }, "No photos yet."),
            photos.length > 1
              ? h("div", { className: "carousel-thumbs" },
                  photos.map(function (p, i) {
                    return h("img", { key: i, src: photoUrl(p.image), alt: p.alt || "" });
                  }))
              : null),
          h("div", null,
            h("h3", null, data.awards_heading || ""),
            awards.length
              ? h("ul", null, awards.map(function (a, i) { return h("li", { key: i }, a.text || ""); }))
              : h("p", { className: "empty" }, "No awards yet."))));
    },
  });

  CMS.registerPreviewTemplate("home", HomePreview);
})();
