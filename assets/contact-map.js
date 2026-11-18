const marketLocation = [35.2444018, -89.3512364];
const map = L.map("contact-map", {scrollWheelZoom: false})
    .setView([35.2444191, -89.3509614], 13);

L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
}).addTo(map);

L.marker(marketLocation, {alt: "The Fancy Cow Meat Market"})
    .addTo(map)
    .bindPopup("<strong>The Fancy Cow Meat Market</strong><br>123 W Market Street<br>Somerville, TN 38068");
