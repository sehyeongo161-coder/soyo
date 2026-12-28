// 앱에서 쓰는 작은 그림과 조작 기호. 지도 마커와 같은 굵기와 모서리를 쓴다.
const { glyphParts, pen } = require("./categoryArt");
const ink = "#392F26", paper = "#FFFCF3", gold = "#FFDA70", coral = "#FF8875";
const sea = "#AEE3EA", mint = "#9CDECA";
const { path: p, box: b, dot: c } = pen(ink, 1.8);
const ring = c(12, 12, 10, paper);
const tick = p("M7 12L10.5 15.5L17 8.5", "none", 2.5);
const pin = [p("M12 22Q4 14 4 10A8 8 0 0 1 20 10Q20 14 12 22Z", coral), c(12, 10, 3, paper)];
const globe = [c(12, 12, 10, sea), p("M2 12H22M12 2C6 6 6 18 12 22C18 18 18 6 12 2Z")];
const calendar = [b(2, 5, 20, 16, 3, paper), p("M2 10V8Q2 5 5 5H19Q22 5 22 8V10Z", coral),
  p("M7 3V7M17 3V7M6 14H7M11 14H12M16 14H17M6 17H7M11 17H12")];
const cloud = p("M6 18A5 5 0 0 1 5 8A7 7 0 0 1 18.5 8A5.2 5.2 0 0 1 18 18Z", sea);
const star = "M12 2L15.3 8L22 9L17 14L18.5 21L12 17.8L5.5 21L7 14L2 9L8.7 8Z";
const art = {
  footprints: [
    p("M4 16C1 13 2 8 6 8S11 12 10 15L10 19C10 23 5 23 5 20Z", gold, 1.5),
    c(8,5,1.45,coral,1.2), c(4,5.5,1,gold,1),
    p("M20 13C23 9 22 5 18 5S13 9 14 12L14 16C14 20 19 20 19 17Z", mint, 1.5),
    c(16,2,1.35,coral,1.1), c(20,2.5,1,mint,1),
  ],
  map: [p("M2 6L9 3L15 6L22 3V18L15 21L9 18L2 21Z", mint), p("M9 3L15 6V21L9 18Z", paper),
    p("M5 13L9 11L14 14L19 12", "none", 1.4), c(17, 8, 3, coral)],
  location: pin, earth: globe, calendar, "calendar-outline": calendar,
  compass: [ring, c(12, 12, 7.5, sea, 1.1), p("M17 6L14 14L7 18L10 10Z", paper),
    p("M17 6L14 14L10 10Z", coral, 1.2)],
  camera: glyphParts("관광"), airplane: glyphParts("항공"),
  navigate: [p("M2 11L22 2L13 22L11 13Z", sea), p("M11 13L22 2")],
  settings: [p("M9 3L10 1H14L15 4L18 5L20 5L22 9L20 11V13L22 15L20 19L17 18L15 20L14 23H10L9 20L6 18L4 19L2 15L4 13V11L2 9L4 5L7 5Z", mint), c(12, 12, 4, paper)],
  search: [p("M15 15L21 21", "none", 3.6), c(10, 10, 7.5, sea), p("M6 10Q6 7 9 6", "none", 1.3)],
  card: [b(2, 5, 20, 15, 3, gold), b(2, 9, 20, 3, 0, mint), p("M6 16H10")],
  pricetag: [p("M2 3H12L22 13L13 22L2 11Z", coral), c(7, 8, 2, paper)],
  pencil: [p("M3 21L5 14L17 2L22 7L10 19Z", gold), p("M14 5L17 2L22 7L19 10Z", coral), p("M5 14L10 19")],
  time: [ring, p("M12 5V12L16 15", "none", 2.2), c(12, 12, 1.7, coral, 1)],
  "document-text": [b(4, 3, 16, 19, 2, paper), b(8, 2, 8, 4, 1, gold), p("M8 11H16M8 15H16M8 18H12")],
  "images-outline": [b(2, 6, 17, 15, 2, gold), b(5, 3, 17, 15, 2, sea),
    p("M5 15L11 9L15 13L18 11L22 15V18H5Z", mint), c(17, 7, 1.5, gold, 1)],
  "checkmark-circle": [c(12, 12, 10, mint), tick], checkbox: [b(2, 2, 20, 20, 4, mint), tick],
  "close-circle": [ring, p("M8 8L16 16M8 16L16 8")],
  star: [p(star, gold)], "star-outline": [p(star, paper)],
  "lock-closed-outline": [p("M7 10V7A5 5 0 0 1 17 7V10"), b(4, 10, 16, 11, 2, gold), p("M12 14V17")],
  "build-outline": [p("M14 3A6 6 0 0 0 7 11L2 17L7 22L13 16A7 7 0 0 0 21 8L16 12L11 7Z", sea)],
  "cloud-download-outline": [cloud, p("M12 10V20M8 16L12 20L16 16", paper)],
  "cloud-upload-outline": [cloud, p("M12 20V10M8 14L12 10L16 14")],
  "cloud-offline-outline": [cloud, p("M3 3L21 21", "none", 2.4)],
  "eye-outline": [p("M2 12Q12 -3 22 12Q12 27 2 12Z", paper), c(12, 12, 3.5, mint)],
  "eye-off-outline": [p("M3 9Q12 23 21 9M5 12L3 15M10 15L9 19M15 15L17 19M19 12L22 15")],
  "ellipse-outline": [ring], "square-outline": [b(2, 2, 20, 20, 4, paper)],
  locate: [c(12, 12, 7, paper), c(12, 12, 3, coral), p("M2 12H5M19 12H22M12 2V5M12 19V22")],
};
const lines = {
  add: "M4 12H20M12 4V20", remove: "M4 12H20", close: "M5 5L19 19M5 19L19 5",
  checkmark: "M3 12L9 18L21 5", "chevron-forward": "M9 5L16 12L9 19", "chevron-back": "M15 5L8 12L15 19",
  "chevron-up": "M5 15L12 8L19 15", "chevron-down": "M5 9L12 16L19 9",
  "arrow-back": "M21 12H3M11 4L3 12L11 20", "arrow-forward": "M3 12H21M13 4L21 12L13 20",
  "open-outline": "M10 5H4V20H19V14M11 13L21 3M14 3H21V10",
  expand: "M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15",
  "swap-horizontal": "M3 8H21L16 3M21 16H3L8 21", "reorder-three-outline": "M4 6H20M4 12H20M4 18H20",
  sync: "M3 9Q10 -4 21 8M21 3V9H15M21 15Q14 28 3 16M3 21V15H9",
  refresh: "M20 10A8 8 0 1 0 19 17M20 4V10H14",
  "download-outline": "M12 3V15M6 9L12 15L18 9M3 16V21H21V16",
  "trash-outline": "M3 6H21M9 6V3H15V6M5 6L6 21H18L19 6M10 10V17M14 10V17",
};
function iconParts(name, color) {
  if (Object.hasOwn(art, name)) return art[name];
  if (Object.hasOwn(lines, name)) return [pen(color, 2.5).path(lines[name])];
  return null;
}
module.exports = { iconParts };
