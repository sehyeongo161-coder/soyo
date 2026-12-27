const { categorySvg, getCategoryStyle, resolveCategoryKey } = require("./categoryArt");

const MARKER_WIDTH = 56;
const MARKER_HEIGHT = 34;
// 상단 일차 버튼과 하단 범례가 마커를 가리지 않게 하되, 가로 화면에도 지도를 남긴다.
function routePadding(height) {
  const edge = Math.min(104, Math.floor((height || 400) * 0.3));
  return { top: edge, right: 65, bottom: edge, left: 45 };
}
function markerMarkup(n, type, tint, selected = false) {
  const draft = n === "+";
  const label = draft ? "+" : Number.isSafeInteger(n) && n > 0 ? String(n) : "?";
  const color = typeof tint === "string" && /^#[0-9a-f]{6}$/i.test(tint) ? tint : "#196B62";
  const category = resolveCategoryKey(type);
  const palette = getCategoryStyle(category);
  return '<div aria-label="' + (draft ? "위치 지정" : label + "번 " + category) +
    '" style="width:' + (draft ? MARKER_HEIGHT : MARKER_WIDTH) +
    'px;height:' + MARKER_HEIGHT + 'px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:2px;padding:1px;background:#FFFCF3;border:1.8px solid #392F26;border-radius:9px;box-shadow:1px 2px 0 #392F26;outline:' +
    (selected ? '3px solid #ffbf60' : 'none') + '">' +
    '<span style="width:25px;height:26px;flex:none;display:grid;place-items:center;border-radius:9px;background:' + color +
    ';color:white;font:800 14px system-ui;line-height:1">' + label + '</span>' +
    (draft ? '' : '<span style="width:22px;height:26px;flex:none;display:grid;place-items:center;background:' + palette.bg +
      ';border-radius:9px">' + categorySvg(category, 19) + '</span>') + '</div>';
}
function createMarkerNode(n, type, tint, selected = false) {
  const node = document.createElement("div");
  node.innerHTML = markerMarkup(n, type, tint, selected);
  return node;
}
const CANDIDATE_SIZE = 32;
function candidateMarkerMarkup(type, selected = false) {
  const category = resolveCategoryKey(type);
  const palette = getCategoryStyle(category);
  return '<div aria-label="후보 장소 · ' + category + '" style="width:' + CANDIDATE_SIZE +
    'px;height:' + CANDIDATE_SIZE + 'px;box-sizing:border-box;display:grid;place-items:center;border:1.8px solid #392F26;border-radius:9px;background:' +
    palette.bg + ';box-shadow:1px 2px 0 #392F26;outline:' + (selected ? '3px solid #ffbf60' : 'none') + '">' +
    categorySvg(category, 23) + '</div>';
}
function createCandidateNode(type, selected) {
  const node=document.createElement("div");
  node.innerHTML=candidateMarkerMarkup(type, selected);
  return node;
}
module.exports = { routePadding, candidateMarkerMarkup, createCandidateNode, CANDIDATE_SIZE, markerMarkup, createMarkerNode, MARKER_WIDTH, MARKER_HEIGHT };
