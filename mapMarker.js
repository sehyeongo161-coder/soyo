const { categorySvg, getCategoryStyle, resolveCategoryKey } = require("./categoryArt");

const MARKER_WIDTH = 30;
const MARKER_HEIGHT = 30;
// 상단 일차 버튼과 하단 범례가 마커를 가리지 않게 하되, 가로 화면에도 지도를 남긴다.
function routePadding(height) {
  const edge = Math.min(104, Math.floor((height || 400) * 0.3));
  return { top: edge, right: 65, bottom: edge, left: 45 };
}

const CANDIDATE_SIZE = 28;
// WebView와 SDK 마커는 React 트리 밖에 있다. 앱의 page/press와 같은 시간과 곡선을 쓴다.
const PIN_MOTION = { select: 220, clear: 160, easing: "cubic-bezier(0.22, 1, 0.36, 1)", scale: 1.17 };
const pinKey = stop => stop && (stop.n != null ? "stop:" + stop.n : "candidate:" + stop.id);

// Google과 네이버는 갱신할 때 DOM을 교체하므로 실제로 선택이 바뀐 두 배지만 움직인다.
function createPinMotion() {
  let previous;
  return (day, selected) => {
    const from = previous;
    const key = pinKey(selected);
    previous = { day, key };
    if (!from || from.day !== day || from.key === key ||
        globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    return (node, stop) => {
      const active = stop === selected;
      if (!active && pinKey(stop) !== from.key) return;
      const normal = { transform: "scale(1)", outline: "3px solid transparent" };
      const focused = { transform: "scale(" + PIN_MOTION.scale + ")", outline: "3px solid #ffbf60" };
      node.querySelector?.("[data-pin-badge]")?.animate?.(active ? [normal, focused] : [focused, normal], {
        duration: active ? PIN_MOTION.select : PIN_MOTION.clear, easing: PIN_MOTION.easing,
      });
    };
  };
}

// 선택 이름은 핀 확대의 영향을 받지 않도록 배지와 같은 레벨에 놓는다.
const SELECTED_NAME_STYLE = [
  "position:absolute;bottom:calc(100% + 4px);left:50%;box-sizing:border-box",
  "transform:translateX(clamp(var(--left-edge,-50%),-50%,calc(var(--right-edge,50%) - 100%)))",
  "width:max-content;max-width:min(220px,80vw);padding:6px 4px;margin:0",
  "appearance:none;border:0;background:transparent;pointer-events:auto;cursor:pointer",
  "white-space:nowrap;overflow:hidden;text-overflow:ellipsis",
  "font:800 15px/21px system-ui;color:#124E46",
  "text-shadow:-1px -1px white,1px -1px white,-1px 1px white,1px 1px white,0 0 4px white,0 0 6px white",
].join(";");

function badge(category, size, selected, number, color, title, label = category) {
  const draft = number === "+";
  const aria = draft ? "위치 지정" : number ? number + "번 " + label : label;
  const caption = String(title || "").replace(/^\d{1,2}:\d{2}\s+/, "").replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  const accent = selected ? "outline:3px solid #ffbf60;transform:scale(" + PIN_MOTION.scale + ");" : "";
  const count = number && !draft ? '<span style="position:absolute;right:-7px;top:-7px;min-width:16px;height:16px;padding:0 2px;box-sizing:border-box;border-radius:12px;background:' + color + ';color:white;font:800 11px/16px system-ui;text-align:center;box-shadow:0 0 0 1.5px white">' + number + '</span>' : "";
  return '<div data-pin-badge aria-label="' + aria + '" style="position:relative;width:' + size + 'px;height:' + size +
    'px;box-sizing:border-box;display:grid;place-items:center;border:2px solid white;border-radius:50%;background:' +
    (draft ? color : getCategoryStyle(category).bg) + ';box-shadow:0 1px 4px #30261955;color:white;font:bold 20px system-ui;' + accent + '">' +
    (draft ? "+" : categorySvg(category, number ? 19 : 23)) + count + '</div>' +
    (caption && !selected ? '<span data-place-name aria-hidden="true" style="display:none;position:absolute;pointer-events:none;top:calc(100% + 3px);left:50%;transform:translateX(-50%);width:96px;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#302c2a;font:700 12px/18px system-ui;text-shadow:-1px -1px white,1px -1px white,-1px 1px white,1px 1px white,0 0 4px white">' + caption + '</span>' : "") +
    (selected && !draft ? '<button type="button" data-selected-name style="' + SELECTED_NAME_STYLE + '">' + (caption || "장소") + '</button>' : "");
}
const markerLabel = type => type === "교통" ? "교통" : resolveCategoryKey(type);
function markerMarkup(n, type, tint, selected = false, title) {
  const number = n === "+" || (Number.isSafeInteger(n) && n > 0) ? String(n) : "?";
  const color = typeof tint === "string" && /^#[0-9a-f]{6}$/i.test(tint) ? tint : "#196B62";
  return badge(resolveCategoryKey(type), MARKER_WIDTH, selected, number, color, title, markerLabel(type));
}
function candidateMarkerMarkup(type, selected = false, title) {
  return badge(resolveCategoryKey(type), CANDIDATE_SIZE, selected, "", "", title, markerLabel(type));
}
function markerNode(html) {
  const node = document.createElement("div");
  node.style.position = "relative";
  node.innerHTML = html;
  return node;
}
function createMarkerNode(...args) {
  return markerNode(markerMarkup(...args));
}
function createCandidateNode(...args) {
  return markerNode(candidateMarkerMarkup(...args));
}
function bindPlaceDetails(node, onOpen) {
  node.querySelector?.("[data-selected-name]")?.addEventListener("click", event => {
    event.stopPropagation();
    onOpen();
  });
}

// 좌표는 고정하고, 다른 아이콘이나 이름과 겹치지 않을 때만 장소명을 표시한다.
function layoutNames(pins, width, height) {
  const visible = [];
  const names = [];
  let selectedName;
  for (const pin of pins) {
    const { x, y, detail } = pin;
    if (x < 0 || y < 0 || x > width || y > height) {
      if (detail) detail.style.display = "none";
      if (pin.label) pin.label.style.display = "none";
      continue;
    }
    visible.push(pin);
    if (!detail) continue;
    // 상단 일차 버튼을 피하되, 짧은 화면에서 아래로 잘리면 위에 둔다.
    const below = y < 125 && y + 52 <= height;
    detail.style.display = "block";
    detail.style.top = below ? "calc(100% + 4px)" : "auto";
    detail.style.bottom = below ? "auto" : "calc(100% + 4px)";
    detail.style.setProperty("--left-edge", 4 - x + "px");
    detail.style.setProperty("--right-edge", width - x - 4 + "px");
    // 최대 너비 220px인 선택 이름과 일반 이름의 중심을 기준으로 충돌을 판단한다.
    const inset = Math.min(114, width / 2);
    selectedName = { x: Math.max(inset, Math.min(width - inset, x)), y: y + (below ? 35 : -35) };
  }
  for (const pin of visible.sort((a, b) => b.priority - a.priority)) {
    if (!pin.label) continue;
    const { x, y } = pin;
    const show = x >= 48 && x <= width - 48 && y + 38 <= height &&
      !(selectedName && Math.abs(x - selectedName.x) < 164 && Math.abs(y + 28 - selectedName.y) < 27) &&
      !visible.some(p => p !== pin && Math.abs(x - p.x) < 72 && p.y > y - 12 && p.y < y + 62) &&
      !names.some(p => Math.abs(x - p.x) < 100 && Math.abs(y - p.y) < 22);
    pin.label.style.display = show ? "block" : "none";
    if (show) names.push(pin);
  }
}
module.exports = { layoutNames, routePadding, candidateMarkerMarkup, createCandidateNode, CANDIDATE_SIZE, markerMarkup, createMarkerNode, MARKER_WIDTH, MARKER_HEIGHT, SELECTED_NAME_STYLE, bindPlaceDetails, PIN_MOTION, createPinMotion };
