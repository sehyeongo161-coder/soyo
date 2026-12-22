const { categorySvg, getCategoryStyle, resolveCategoryKey } = require("./categoryArt");

const MARKER_WIDTH = 56;
const MARKER_HEIGHT = 34;
function markerMarkup(n, type, tint, selected = false) {
  const draft = n === "+";
  const label = draft ? "+" : Number.isSafeInteger(n) && n > 0 ? String(n) : "?";
  const color = typeof tint === "string" && /^#[0-9a-f]{6}$/i.test(tint) ? tint : "#49B838";
  const category = resolveCategoryKey(type);
  const palette = getCategoryStyle(category);
  return '<div aria-label="' + (draft ? "위치 지정" : label + "번 " + category) +
    '" style="width:' + (draft ? MARKER_HEIGHT : MARKER_WIDTH) +
    'px;height:' + MARKER_HEIGHT + 'px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:2px;padding:2px;background:white;border:1px solid #ffffff;border-radius:18px;box-shadow:0 2px 6px #0005;outline:' +
    (selected ? '3px solid #ffbf60' : 'none') + '">' +
    '<span style="width:28px;height:28px;flex:none;display:grid;place-items:center;border-radius:50%;background:' + color +
    ';color:white;font:800 14px system-ui;line-height:1">' + label + '</span>' +
    (draft ? '' : '<span style="width:20px;height:25px;flex:none;display:grid;place-items:center;background:' + palette.bg +
      ';border-radius:12px">' + categorySvg(category, 19) + '</span>') + '</div>';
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
    'px;height:' + CANDIDATE_SIZE + 'px;box-sizing:border-box;display:grid;place-items:center;border:2px solid white;border-radius:50%;background:' +
    palette.bg + ';box-shadow:0 2px 6px #0005;outline:' + (selected ? '3px solid #ffbf60' : 'none') + '">' +
    categorySvg(category, 23) + '</div>';
}
function createCandidateNode(type, selected) {
  const node=document.createElement("div");
  node.innerHTML=candidateMarkerMarkup(type, selected);
  return node;
}
module.exports = { candidateMarkerMarkup, createCandidateNode, CANDIDATE_SIZE, markerMarkup, createMarkerNode, MARKER_WIDTH, MARKER_HEIGHT };
