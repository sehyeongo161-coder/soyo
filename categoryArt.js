// 24칸 도안 하나를 앱의 SVG와 지도 제공업체의 HTML 마커에서 같이 쓴다.
const ink = "#392F26", paper = "#FFFCF3", gold = "#FFDA70", coral = "#FF8875";
const blue = "#AEE3EA", mint = "#9CDECA", lilac = "#CCBDE8";
const tone = (bg, accent) => ({ bg, accent, fg: ink, border: ink });
const PALETTE = {
  식사: tone("#FFE1D7", coral), 카페: tone("#F6E7D2", mint),
  간식: tone("#FFDDB8", "#EBA75F"),
  술집: tone("#FFF0CC", "#FFB736"),
  집: tone("#FFE8DC", coral),
  편의점: tone("#DDF3EA", mint),
  관광: tone("#DDF4F5", blue), 산책: tone("#E6F3CF", "#B4D772"),
  숙소: tone("#F0E9FB", lilac), 이동: tone("#D5EEE5", mint),
  쇼핑: tone("#FFE2E6", "#FFABAE"), 기타: tone("#FFEEBE", gold),
  도보: tone("#FFE7D4", coral), 자동차: tone("#D5EEE5", mint),
  대중교통: tone("#DDF4F5", blue), 택시: tone("#FFF0C0", gold),
  자전거: tone("#E1F6E9", mint), 기차: tone("#EEE8FA", lilac), 항공: tone("#E3F3FA", blue),
};
const ALIAS = { 식비: "식사", 교통: "기차", 숙박: "숙소" };

function resolveCategoryKey(type) {
  const mapped = Object.hasOwn(ALIAS, type) ? ALIAS[type] : type;
  return Object.hasOwn(PALETTE, mapped) ? mapped : "기타";
}

function getCategoryStyle(type) {
  return PALETTE[resolveCategoryKey(type)];
}

function pen(stroke, strokeWidth = 1.7) {
  const attrs = { stroke, strokeWidth, strokeLinecap: "round", strokeLinejoin: "round" };
  const path = (d, fill = "none", width = strokeWidth) => ["Path", { ...attrs, d, fill, strokeWidth: width }];
  const box = (x, y, width, height, rx, fill = "none") => ["Rect", { ...attrs, x, y, width, height, rx, fill }];
  const dot = (cx, cy, r, fill = "none", width = strokeWidth) => ["Circle", { ...attrs, cx, cy, r, fill, strokeWidth: width }];
  return { path, box, dot };
}

function glyphParts(type, inverted = false) {
  const key = resolveCategoryKey(type);
  const { path, box, dot } = pen(inverted ? "#FFFFFF" : ink);
  const a = PALETTE[key].accent, glass = inverted ? ink : paper;
  const wheels = [5, 19].map(x => dot(x, 17, 2.4, glass));
  switch (key) {
    case "식사":
      return [path("M8 7Q6 6 8 3M12 7Q10 6 12 3M16 7Q14 6 16 3"),
        box(8, 18, 8, 3, 1, gold), path("M2 10H22Q21 19 12 19T2 10Z", a), path("M3 13H21")];
    case "카페":
      return [path("M8 6Q6 5 8 2M13 6Q11 4 13 2M17 10H19A3 3 0 0 1 19 16H16M3 21H20"),
        path("M3 9H17V13A7 7 0 0 1 3 13Z", a), path("M6 12V14", paper, 1.3)];
    case "간식":
      return [path("M4 12C0 10 2 4 7 5C9 3 15 3 17 5C22 4 24 10 20 12V19Q20 20 19 20H5Q4 20 4 19Z", a),
        path("M8 9L10 12M12 8L14 11M16 8L17.5 10.5", glass, 1.5), path("M8 16H16", "none", 1.3)];
    case "술집":
      return [path("M17 10H19Q22 10 22 13V15Q22 18 17 18", glass),
        box(4, 7, 13, 15, 2, a), path("M8 12V18M13 12V18", "none", 1.3),
        path("M4 9C1 9 1 4 5 4Q7 1 10 3Q14 0 16 4C21 4 20 10 16 9H12V11C12 13 9 13 9 11V9Z", glass)];
    case "관광":
      return [path("M3 7H7L9 4H15L17 7H21V18Q21 20 19 20H5Q3 20 3 18Z", a),
        path("M3 11H21"), dot(12, 13, 4.3, glass), dot(12, 13, 1.8, mint, 1.1), dot(18, 9, 1, ink, 0)];
    case "산책":
      return [path("M8 16C1 16 1 9 6 8C6 0 18 0 18 8C23 9 23 16 16 16Z", a),
        path("M12 10V21M8 12L12 15L16 11M5 21H19")];
    case "집":
      return [path("M4 10L12 4L20 10V20Q20 21 19 21H5Q4 21 4 20Z", glass),
        path("M2 10L12 2L22 10L20 12L12 6L4 12Z", a),
        path("M9 21V14H15V21Z", mint), dot(13, 17.5, .7, ink, 0)];
    case "숙소":
      return [box(4, 6, 6, 6, 2, glass), path("M10 12V7H17Q21 7 21 12", a),
        box(2, 12, 20, 5, 1, a), path("M2 5V20M22 16V20")];
    case "이동":
    case "자동차":
      return [path("M3 12L6 6H14L19 12", blue), path("M11 6V12"),
        path("M2 11H18Q22 11 22 15V17H2Z", a), ...wheels, path("M9 4H14", coral, 2)];
    case "편의점":
      return [box(3, 7, 18, 14, 1, glass), box(6, 13, 6, 5, 0.6, blue),
        path("M15 21V13H18V21", gold), path("M2 8L4 3H20L22 8V10H2Z", a),
        path("M3 7H21", coral, 2)];
    case "쇼핑":
      return [path("M4 8H20L21 21H3Z", a), path("M8 11V7A4 4 0 0 1 16 7V11"),
        path("M6 17H18", "none", 1.3)];
    case "도보":
      return [path("M3 7L8 4L13 11L20 13Q22 14 22 18H2Z", a),
        box(2, 17, 20, 3, 1, glass), path("M12 10L10 12M15 12L13 14")];
    case "대중교통":
      return [path("M6 18V21M18 18V21M2 9V12M22 9V12", "none", 2.6),
        box(4, 2, 16, 17, 3, a), box(6, 7, 12, 6, 1, glass), path("M10 4.5H14"),
        dot(8, 16, 1.2, gold, 1), dot(16, 16, 1.2, gold, 1)];
    case "택시":
      return [box(9, 3, 6, 4, 1, coral), path("M4 12L7 7H17L20 12", blue),
        path("M6 18V20M18 18V20", "none", 3), box(2, 12, 20, 6, 2, a),
        path("M5 15H7M17 15H19")];
    case "자전거":
      return [dot(5.5, 16, 4, glass), dot(18.5, 16, 4, glass),
        path("M5.5 16L9 9H16L12 16Z", a), path("M12 16L8 6M6 6H10M18.5 16L15 4H19")];
    case "기차":
      return [path("M5 22L9 17M19 22L15 17M7 20H17"), box(5, 2, 14, 16, 4, a),
        box(7, 5, 10, 6, 1.5, blue), path("M12 5V11M8 14.5H9M15 14.5H16")];
    case "항공":
      return [path("M2 8L5 6L13 8L18 3Q23 1 21 6L16 11L18 19L16 21L12 14L8 18V21L6 22L4 19L1 17L3 15L6 16L10 12Z", a),
        path("M13 8L10 12M16 11L12 14", "none", 1.2)];
    default:
      return [box(8, 3, 8, 6, 2, glass), box(2, 7, 20, 13, 3, a), path("M7 7V20M17 7V20"),
        dot(12, 13, 2.2, coral, 1.2)];
  }
}

function categorySvg(type, size = 20) {
  const tags = { Path: "path", Rect: "rect", Circle: "circle" };
  const attrs = { strokeWidth: "stroke-width", strokeLinecap: "stroke-linecap", strokeLinejoin: "stroke-linejoin" };
  const px = Number.isFinite(size) && size > 0 ? size : 20;
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
    glyphParts(type).map(([tag, props]) => '<' + tags[tag] + ' ' +
      Object.entries(props).map(([k,v]) => (attrs[k] || k) + '="' + v + '"').join(" ") + '/>').join("") + '</svg>';
}
module.exports = { resolveCategoryKey, getCategoryStyle, glyphParts, categorySvg, pen };
