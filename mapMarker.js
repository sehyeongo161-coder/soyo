const { categorySvg, getCategoryStyle, resolveCategoryKey } = require("./categoryArt");

const MARKER_WIDTH = 30;
const MARKER_HEIGHT = 30;
// 상단 일차 버튼과 하단 범례가 마커를 가리지 않게 하되, 가로 화면에도 지도를 남긴다.
function routePadding(height) {
  const edge = Math.min(104, Math.floor((height || 400) * 0.3));
  return { top: edge, right: 65, bottom: edge, left: 45 };
}

const CANDIDATE_SIZE = 28;
function badge(category, size, selected, number, color, title) {
  const draft = number === "+";
  const aria = draft ? "위치 지정" : number ? number + "번 " + category : "후보 장소 · " + category;
  const caption = String(title || "").replace(/^\d{1,2}:\d{2}\s+/, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const accent = selected ? "outline:3px solid #ffbf60;transform:scale(1.17);" : "";
  const count = number && !draft ? '<span style="position:absolute;right:-7px;top:-7px;min-width:16px;height:16px;padding:0 2px;box-sizing:border-box;border-radius:12px;background:' + color + ';color:white;font:800 11px/16px system-ui;text-align:center;box-shadow:0 0 0 1.5px white">' + number + '</span>' : "";
  return '<div aria-label="' + aria + '" style="position:relative;width:' + size + 'px;height:' + size +
    'px;box-sizing:border-box;display:grid;place-items:center;border:2px solid white;border-radius:50%;background:' +
    (draft ? color : getCategoryStyle(category).bg) + ';box-shadow:0 1px 4px #30261955;color:white;font:bold 20px system-ui;' + accent + '">' +
    (draft ? "+" : categorySvg(category, number ? 19 : 23)) + count +
    (caption && !selected ? '<span data-place-name aria-hidden="true" style="display:none;position:absolute;pointer-events:none;top:calc(100% + 5px);left:50%;transform:translateX(-50%);width:96px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#302c2a;font:700 12px/18px system-ui;text-shadow:-1px -1px white,1px -1px white,-1px 1px white,1px 1px white,0 0 4px white">' + caption + '</span>' : "") + '</div>';
}
function markerMarkup(n, type, tint, selected = false, title) {
  const number = n === "+" || (Number.isSafeInteger(n) && n > 0) ? String(n) : "?";
  const color = typeof tint === "string" && /^#[0-9a-f]{6}$/i.test(tint) ? tint : "#196B62";
  return badge(resolveCategoryKey(type), MARKER_WIDTH, selected, number, color, title);
}
function candidateMarkerMarkup(type, selected = false, title) {
  return badge(resolveCategoryKey(type), CANDIDATE_SIZE, selected, "", "", title);
}
function createMarkerNode(...args) {
  const node = document.createElement("div");
  node.innerHTML = markerMarkup(...args);
  return node;
}
function createCandidateNode(...args) {
  const node = document.createElement("div");
  node.innerHTML = candidateMarkerMarkup(...args);
  return node;
}

// 좌표는 고정하고, 다른 아이콘이나 이름과 겹치지 않을 때만 장소명을 표시한다.
function layoutNames(pins, width, height) {
  const visible = pins.filter(p => p.x >= -24 && p.y >= -24 && p.x <= width + 24 && p.y <= height + 24);
  const names = [];
  for (const pin of visible.sort((a, b) => b.priority - a.priority)) {
    if (!pin.label) continue;
    const { x, y } = pin;
    const show = x >= 48 && x <= width - 48 && y + 38 <= height &&
      !visible.some(p => p !== pin && Math.abs(x - p.x) < 72 && p.y > y - 12 && p.y < y + 62) &&
      !names.some(p => Math.abs(x - p.x) < 100 && Math.abs(y - p.y) < 22);
    pin.label.style.display = show ? "block" : "none";
    if (show) names.push(pin);
  }
}
module.exports = { layoutNames, routePadding, candidateMarkerMarkup, createCandidateNode, CANDIDATE_SIZE, markerMarkup, createMarkerNode, MARKER_WIDTH, MARKER_HEIGHT };
