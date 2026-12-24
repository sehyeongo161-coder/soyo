import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Modal, Platform, useWindowDimensions } from "react-native";
import Svg, { Path, Text as SvgText } from "react-native-svg";
import { theme, floatShadow, TossPressable, TossButton, AppIcon as Icon } from "./ui";

const mapData = require("./koreaCitiesMap.json");

const METRO_PROVINCES = new Set([
  "서울",
  "인천",
  "대전",
  "세종",
  "광주",
  "대구",
  "울산",
  "부산",
]);

const REGION_GROUPS = [
  { id: "전국", provinces: null },
  { id: "수도권", provinces: ["서울", "인천", "경기"] },
  { id: "강원권", provinces: ["강원"] },
  { id: "충청권", provinces: ["대전", "세종", "충북", "충남"] },
  { id: "전라권", provinces: ["광주", "전북", "전남"] },
  { id: "경상권", provinces: ["대구", "부산", "울산", "경북", "경남"] },
  { id: "제주", provinces: ["제주"] },
];

function regionGroupOf(province) {
  const found = REGION_GROUPS.find(
    (g) => g.provinces && g.provinces.includes(province),
  );
  return found ? found.id : "전국";
}

function combinedViewBox(provinces) {
  if (!provinces || !provinces.length) return mapData.viewBox;
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const p of provinces) {
    const vb = mapData.provinceViewBoxes[p];
    if (!vb) continue;
    const [x, y, w, h] = vb.split(" ").map(Number);
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (x + w > maxX) maxX = x + w;
    if (y + h > maxY) maxY = y + h;
  }
  if (!Number.isFinite(minX)) return mapData.viewBox;
  return `${Math.round(minX)} ${Math.round(minY)} ${Math.round(maxX - minX)} ${Math.round(maxY - minY)}`;
}

function stripUnit(name) {
  return String(name || "")
    .trim()
    .replace(/(특별시|광역시|특별자치시|특별자치도|시|군)$/, "");
}

function matchTripCityId(trip) {
  if (!trip || !trip.province) return null;
  const prov = trip.province;
  if (METRO_PROVINCES.has(prov)) return `${prov}:${prov}`;

  const provCities = mapData.cities.filter((c) => c.province === prov);
  if (!provCities.length) return null;

  const muni = String(trip.municipality || "").trim();
  if (muni) {
    const exact = provCities.find(
      (c) => c.city === muni || stripUnit(c.city) === stripUnit(muni),
    );
    if (exact) return exact.id;
  }

  const tripName = String(trip.name || "").trim();
  if (tripName) {
    const byName = provCities.find((c) => {
      const base = stripUnit(c.city);
      return base && tripName.includes(base);
    });
    if (byName) return byName.id;
  }

  return null;
}

function shortCityLabel(city) {
  return String(city || "").replace(/(시|군)$/, "");
}

function clampVal(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function InteractiveMapViewport({ height, isFull, suppressClickRef, hoverTooltip, children }) {
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [pointerPos, setPointerPos] = useState(null);
  const boxRef = useRef(null);
  const viewRef = useRef(view);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, origX: 0, origY: 0, moved: false });
  const pinchRef = useRef(null);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    if (Platform.OS !== "web") return undefined;
    const el = boxRef.current;
    if (!el || typeof el.addEventListener !== "function") return undefined;

    const clampPan = (nx, ny, nz) => {
      const w = el.clientWidth || 360;
      const h = el.clientHeight || 360;
      const maxX = Math.max(w * 0.25, (w * nz) / 2);
      const maxY = Math.max(h * 0.25, (h * nz) / 2);
      return {
        x: clampVal(nx, -maxX, maxX),
        y: clampVal(ny, -maxY, maxY),
      };
    };

    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const cur = viewRef.current;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      const nextZoom = clampVal(Math.round(cur.zoom * factor * 100) / 100, 1, 4);
      if (nextZoom <= 1.01) {
        setView({ zoom: 1, x: 0, y: 0 });
        return;
      }
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;
      const ratio = nextZoom / cur.zoom;
      const rawX = cx - (cx - cur.x) * ratio;
      const rawY = cy - (cy - cur.y) * ratio;
      const clamped = clampPan(rawX, rawY, nextZoom);
      setView({ zoom: nextZoom, x: clamped.x, y: clamped.y });
    };

    const onMouseDown = (e) => {
      if (e.button !== 0) return;
      const cur = viewRef.current;
      dragRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origX: cur.x,
        origY: cur.y,
        moved: false,
      };
    };

    const onMouseMove = (e) => {
      const d = dragRef.current;
      if (!d.active) return;
      const dx = e.clientX - d.startX;
      const dy = e.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) > 4) {
        d.moved = true;
        setDragging(true);
      }
      if (d.moved) {
        const curZoom = viewRef.current.zoom;
        const clamped = clampPan(d.origX + dx, d.origY + dy, curZoom);
        setView((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
      }
    };

    const onMouseUp = () => {
      const d = dragRef.current;
      if (!d.active) return;
      const wasMoved = d.moved;
      d.active = false;
      d.moved = false;
      setDragging(false);
      if (wasMoved && suppressClickRef) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const [a, b] = e.touches;
        const rect = el.getBoundingClientRect();
        pinchRef.current = {
          distance: Math.max(1, Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)),
          cx: (a.clientX + b.clientX) / 2 - rect.left - rect.width / 2,
          cy: (a.clientY + b.clientY) / 2 - rect.top - rect.height / 2,
          ...viewRef.current,
        };
        dragRef.current.active = false;
        if (suppressClickRef) suppressClickRef.current = true;
        return;
      }
      if (e.touches.length !== 1) return;
      if (viewRef.current.zoom <= 1) return;
      const t = e.touches[0];
      const cur = viewRef.current;
      dragRef.current = {
        active: true,
        startX: t.clientX,
        startY: t.clientY,
        origX: cur.x,
        origY: cur.y,
        moved: false,
      };
    };

    const onTouchMove = (e) => {
      if (e.touches.length === 2 && pinchRef.current) {
        e.preventDefault();
        const [a, b] = e.touches;
        const start = pinchRef.current;
        const zoom = clampVal(start.zoom * Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) / start.distance, 1, 4);
        const rect = el.getBoundingClientRect();
        const cx = (a.clientX + b.clientX) / 2 - rect.left - rect.width / 2;
        const cy = (a.clientY + b.clientY) / 2 - rect.top - rect.height / 2;
        const ratio = zoom / start.zoom;
        const pan = clampPan(cx - (start.cx - start.x) * ratio, cy - (start.cy - start.y) * ratio, zoom);
        const next = zoom <= 1.01 ? { zoom: 1, x: 0, y: 0 } : { zoom, ...pan };
        viewRef.current = next;
        setView(next);
        return;
      }
      const d = dragRef.current;
      if (!d.active || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - d.startX;
      const dy = t.clientY - d.startY;
      if (!d.moved && Math.hypot(dx, dy) > 5) {
        d.moved = true;
      }
      if (d.moved) {
        e.preventDefault();
        const curZoom = viewRef.current.zoom;
        const clamped = clampPan(d.origX + dx, d.origY + dy, curZoom);
        setView((prev) => ({ ...prev, x: clamped.x, y: clamped.y }));
      }
    };

    const onTouchEnd = (e) => {
      if (pinchRef.current) {
        // Keep remaining fingers from selecting a city or jumping into a drag.
        if (e.touches.length) return;
        pinchRef.current = null;
        if (suppressClickRef) {
          setTimeout(() => { suppressClickRef.current = false; }, 80);
        }
        return;
      }
      const d = dragRef.current;
      if (!d.active) return;
      const wasMoved = d.moved;
      d.active = false;
      d.moved = false;
      if (wasMoved && suppressClickRef) {
        suppressClickRef.current = true;
        setTimeout(() => {
          suppressClickRef.current = false;
        }, 80);
      }
    };

    const onBoxMouseMove = (e) => {
      const rect = el.getBoundingClientRect();
      setPointerPos({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        w: rect.width,
        h: rect.height,
      });
    };

    const onBoxMouseLeave = () => {
      setPointerPos(null);
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("mousedown", onMouseDown);
    el.addEventListener("mousemove", onBoxMouseMove);
    el.addEventListener("mouseleave", onBoxMouseLeave);
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    el.addEventListener("touchstart", onTouchStart, { passive: false });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    window.addEventListener("touchend", onTouchEnd);
    window.addEventListener("touchcancel", onTouchEnd);

    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("mousedown", onMouseDown);
      el.removeEventListener("mousemove", onBoxMouseMove);
      el.removeEventListener("mouseleave", onBoxMouseLeave);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
      window.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [suppressClickRef]);

  const stepZoom = (delta) => {
    setView((prev) => {
      const nextZoom = clampVal(Math.round((prev.zoom + delta) * 100) / 100, 1, 4);
      if (nextZoom <= 1.01) return { zoom: 1, x: 0, y: 0 };
      const ratio = nextZoom / prev.zoom;
      return { zoom: nextZoom, x: prev.x * ratio, y: prev.y * ratio };
    });
  };

  const isMoved = view.zoom !== 1 || Math.abs(view.x) > 1 || Math.abs(view.y) > 1;
  const resetCenter = () => setView({ zoom: 1, x: 0, y: 0 });

  return (
    <View style={{ width: "100%", gap: 8 }}>
      <View
        style={{
          width: "100%",
          flexDirection: "row",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <Text style={{ fontSize: 11, color: theme.gray, fontWeight: "600" }}>
          드래그 이동 · 휠/핀치 확대
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <TossPressable
            accessibilityLabel="지도 가운데 정렬"
            hitSlop={6}
            onPress={resetCenter}
            hoverBg={isMoved ? theme.greenSoftHover : "#E6ECE7"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 4,
              paddingHorizontal: 9,
              height: 36,
              borderRadius: 8,
              backgroundColor: isMoved ? theme.greenSoft : theme.surface,
              borderWidth: 1,
              borderColor: isMoved ? "#BCE3C2" : theme.line,
            }}
          >
            <Icon name="locate" size={14} color={isMoved ? theme.greenDark : theme.inkSub} />
            <Text style={{ fontSize: 11.5, fontWeight: "700", color: isMoved ? theme.greenDark : theme.inkSub }}>
              가운데
            </Text>
          </TossPressable>
          <TossPressable
            accessibilityLabel="지도 축소"
            hitSlop={6}
            onPress={() => stepZoom(-0.35)}
            hoverBg="#E6ECE7"
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "700", color: theme.ink }}>−</Text>
          </TossPressable>
          <TossPressable
            accessibilityLabel="지도 위치·배율 초기화"
            hitSlop={6}
            onPress={resetCenter}
            hoverBg="#E6ECE7"
            style={{
              paddingHorizontal: 7,
              minWidth: 44,
              height: 36,
              borderRadius: 8,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: "700", color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
              {Math.round(view.zoom * 100)}%
            </Text>
          </TossPressable>
          <TossPressable
            accessibilityLabel="지도 확대"
            hitSlop={6}
            onPress={() => stepZoom(0.35)}
            hoverBg="#E6ECE7"
            style={{
              width: 36,
              height: 36,
              borderRadius: 8,
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.line,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 14, fontWeight: "700", color: theme.ink }}>+</Text>
          </TossPressable>
        </View>
      </View>

      <View
        ref={boxRef}
        style={{
          width: "100%",
          height,
          borderRadius: 12,
          overflow: "hidden",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#F5F7F5",
          position: "relative",
          cursor: dragging ? "grabbing" : "grab",
          userSelect: "none",
          touchAction: view.zoom > 1 ? "none" : "pan-y",
        }}
      >
        <View
          style={{
            width: "100%",
            height: "100%",
            alignItems: "center",
            justifyContent: "center",
            padding: isFull ? 8 : 4,
            transform: [
              { translateX: view.x },
              { translateY: view.y },
              { scale: view.zoom },
            ],
          }}
        >
          {typeof children === "function" ? children(view.zoom) : children}
        </View>

        {hoverTooltip && pointerPos && !dragging && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: clampVal(pointerPos.x + 12, 10, Math.max(10, pointerPos.w - 148)),
              top: pointerPos.y < 44 ? pointerPos.y + 14 : pointerPos.y - 36,
              backgroundColor: "rgba(255, 255, 255, 0.96)",
              borderRadius: 99,
              borderWidth: 1,
              borderColor: theme.line,
              paddingHorizontal: 10,
              paddingVertical: 5,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              ...floatShadow,
            }}
          >
            <View
              style={{
                width: 7,
                height: 7,
                borderRadius: 99,
                backgroundColor: hoverTooltip.statusColor,
              }}
            />
            <Text
              numberOfLines={1}
              style={{ fontSize: 12, fontWeight: "700", color: theme.ink }}
            >
              {hoverTooltip.text}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export default function KoreaCityMap({
  trips = [],
  visitedCities = [],
  visitedCityMeta = {},
  onToggleVisited,
  onOpenTrip,
  onCreateInCity,
  compact = false,
}) {
  const { width: winWidth } = useWindowDimensions();
  const isWideModal = winWidth >= 820;
  const [zoomProv, setZoomProv] = useState("전국");
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showCityList, setShowCityList] = useState(false);
  const [citySearch, setCitySearch] = useState({ region: "전국", text: "" });
  const [editingVisit, setEditingVisit] = useState(null);
  const suppressClickRef = useRef(false);

  const manualVisitedSet = useMemo(() => new Set(visitedCities), [visitedCities]);

  const tripCityStats = useMemo(() => {
    const map = {};
    for (const t of trips) {
      const cid = matchTripCityId(t);
      if (!cid) continue;
      if (!map[cid]) map[cid] = { visited: 0, planned: 0, trips: [] };
      if (t.basic?.status === "여행 완료") map[cid].visited += 1;
      else map[cid].planned += 1;
      map[cid].trips.push(t);
    }
    return map;
  }, [trips]);

  const summary = useMemo(() => {
    let visited = 0;
    let planned = 0;
    for (const c of mapData.cities) {
      const st = tripCityStats[c.id];
      const isVisited = manualVisitedSet.has(c.id) || (st && st.visited > 0);
      if (isVisited) visited += 1;
      else if (st && st.planned > 0) planned += 1;
    }
    const total = mapData.cities.length;
    const pct = total ? Math.round((visited / total) * 1000) / 10 : 0;
    return { visited, planned, total, pct };
  }, [manualVisitedSet, tripCityStats]);

  const activeGroup = useMemo(
    () => REGION_GROUPS.find((g) => g.id === zoomProv) || REGION_GROUPS[0],
    [zoomProv],
  );

  const activeViewBox = useMemo(
    () => combinedViewBox(activeGroup.provinces),
    [activeGroup],
  );

  const vbParts = activeViewBox.split(" ").map(Number);
  const vbWidth = vbParts[2] || mapData.width;

  const selectedCity = useMemo(
    () => mapData.cities.find((c) => c.id === selectedId) || null,
    [selectedId],
  );
  const hoveredCity = useMemo(
    () => mapData.cities.find((c) => c.id === hoveredId) || null,
    [hoveredId],
  );

  const handleCityPress = (cityObj) => {
    if (suppressClickRef.current) return;
    if (zoomProv === "전국") {
      // 전국 뷰에서 어느 시·군(광역시 포함)을 눌러도 해당 권역으로 확대하면서 바로 선택한다.
      setZoomProv(regionGroupOf(cityObj.province));
      setSelectedId(cityObj.id);
      return;
    }
    setSelectedId((cur) => (cur === cityObj.id ? null : cityObj.id));
  };

  const selectedTripInfo = selectedCity ? tripCityStats[selectedCity.id] : null;
  const isSelectedManual = selectedCity ? manualVisitedSet.has(selectedCity.id) : false;
  const isSelectedTripDone = !!(selectedTripInfo && selectedTripInfo.visited > 0);
  const isSelectedVisited = isSelectedManual || isSelectedTripDone;

  const focusProvinces = useMemo(() => {
    if (!activeGroup.provinces) return null;
    return new Set(activeGroup.provinces);
  }, [activeGroup]);

  const zoomCities = useMemo(() => {
    if (!focusProvinces) return [];
    return mapData.cities.filter((c) => focusProvinces.has(c.province));
  }, [focusProvinces]);

  const baseLabelSize = Math.max(3.6, Math.min(6.4, vbWidth / 44));
  const minReadableSvgFont = Math.max(2.5, vbWidth / 64);

  const cityLabelFontSize = (c, label) => {
    const charUnits = Math.max(1.2, label.length * 1.05);
    const fitW = c.mw ? (c.mw * 0.66) / charUnits : baseLabelSize;
    const fitH = c.mh ? c.mh * 0.56 : baseLabelSize;
    return Math.max(1.8, Math.min(baseLabelSize, fitW, fitH));
  };

  const hoverTooltip = useMemo(() => {
    if (!hoveredCity) return null;
    const st = tripCityStats[hoveredCity.id];
    const isVisited = manualVisitedSet.has(hoveredCity.id) || (st && st.visited > 0);
    const isPlanned = !isVisited && st && st.planned > 0;
    const text =
      hoveredCity.province === hoveredCity.city
        ? hoveredCity.city
        : `${hoveredCity.province} · ${hoveredCity.city}`;
    return {
      text,
      statusColor: isVisited ? "#44AD53" : isPlanned ? "#F6AD55" : "#C5CEC3",
    };
  }, [hoveredCity, manualVisitedSet, tripCityStats]);

  const sortedZoomCities = useMemo(
    () => [...zoomCities].sort((a, b) => a.city.localeCompare(b.city, "ko")),
    [zoomCities],
  );

  const renderSvgMap = (isFull = false) => {
    const viewportHeight = isFull
      ? isWideModal
        ? 540
        : 440
      : zoomProv === "전국"
        ? compact
          ? 340
          : 400
        : 440;

    return (
      <View
        style={{
          backgroundColor: "#F5F7F5",
          borderRadius: 16,
          padding: isFull ? 14 : 10,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          flex: isFull && isWideModal ? 1 : undefined,
        }}
      >
        <InteractiveMapViewport
          key={`${zoomProv}-${isFull ? "full" : "card"}`}
          height={viewportHeight}
          isFull={isFull}
          suppressClickRef={suppressClickRef}
          hoverTooltip={hoverTooltip}
        >
          {(currentZoom) => (
            <Svg width="100%" height="100%" viewBox={activeViewBox}>
              {[...mapData.cities]
                .sort((a, b) => (a.id === selectedId ? 1 : b.id === selectedId ? -1 : 0))
                .map((c) => {
                  const inFocusProv = !focusProvinces || focusProvinces.has(c.province);
                  const st = tripCityStats[c.id];
                  const isVisited = manualVisitedSet.has(c.id) || (st && st.visited > 0);
                  const isPlanned = !isVisited && st && st.planned > 0;
                  const isSelected = selectedId === c.id;
                  const isHovered = hoveredId === c.id;

                  let fill = "#E6EBE5";
                  if (!inFocusProv) {
                    fill = "#EFF2EE";
                  } else if (isVisited) {
                    fill = isSelected || isHovered ? "#2E8B3D" : "#44AD53";
                  } else if (isPlanned) {
                    fill = isSelected || isHovered ? "#D97706" : "#F6AD55";
                  } else if (isSelected || isHovered) {
                    fill = "#D3DFD1";
                  }

                  const stroke = isSelected
                    ? "#1E5F29"
                    : inFocusProv
                      ? "#FFFFFF"
                      : "#E5EAE3";
                  const strokeWidth = isSelected
                    ? Math.max(0.9, vbWidth / 280)
                    : Math.max(0.5, vbWidth / 560);

                  return (
                    <Path
                      key={c.id}
                      d={c.d}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                      style={{ cursor: "pointer" }}
                      onPress={() => handleCityPress(c)}
                      onMouseEnter={() => setHoveredId(c.id)}
                      onMouseLeave={() => setHoveredId((cur) => (cur === c.id ? null : cur))}
                    />
                  );
                })}

              {zoomProv !== "전국" &&
                zoomCities.map((c) => {
                  const st = tripCityStats[c.id];
                  const isVisited = manualVisitedSet.has(c.id) || (st && st.visited > 0);
                  const label = shortCityLabel(c.city);
                  const fontSize = cityLabelFontSize(c, label);
                  // 100% 배율에서 깨알처럼 안 보이는 초소형 시·군은 숨겼다가 확대 시 자연스럽게 표시
                  const isVisible =
                    fontSize * currentZoom >= minReadableSvgFont || selectedId === c.id;
                  if (!isVisible) return null;
                  return (
                    <SvgText
                      key={c.id + "-lbl"}
                      x={c.cx}
                      y={c.cy}
                      fill={isVisited ? "#FFFFFF" : "#2D362F"}
                      fontSize={fontSize}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="central"
                      alignmentBaseline="central"
                      pointerEvents="none"
                      style={{ pointerEvents: "none", userSelect: "none" }}
                    >
                      {label}
                    </SvgText>
                  );
                })}
            </Svg>
          )}
        </InteractiveMapViewport>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            marginTop: isFull ? 10 : 8,
          }}
        >
          {[
            { label: "다녀온 곳", color: "#44AD53" },
            { label: "예정", color: "#F6AD55" },
            { label: "미방문", color: "#DCE3DA" },
          ].map((item) => (
            <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: item.color }} />
              <Text style={{ fontSize: 11.5, color: theme.inkSub, fontWeight: "600" }}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const selectedMeta = selectedCity ? visitedCityMeta[selectedCity.id] || null : null;
  const isEditingSelected = !!(selectedCity && editingVisit && editingVisit.cityId === selectedCity.id);

  const openVisitEditor = (cityObj) => {
    const existing = visitedCityMeta[cityObj.id] || {};
    setEditingVisit({
      cityId: cityObj.id,
      date: existing.date || "",
      note: existing.note || "",
    });
  };

  const renderSelectionCard = (closeOnAction = false) =>
    selectedCity ? (
      <View
        style={{
          backgroundColor: theme.surfaceTint,
          borderRadius: 16,
          padding: 14,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>
              {selectedCity.province === selectedCity.city
                ? selectedCity.city
                : `${selectedCity.province} · ${selectedCity.city}`}
            </Text>
            <Text style={{ fontSize: 12, color: theme.inkSub }}>
              {isSelectedVisited
                ? selectedMeta?.date
                  ? `${selectedMeta.date} 다녀왔어요${selectedMeta.note ? ` · ${selectedMeta.note}` : ""}`
                  : isSelectedTripDone
                    ? `완료한 여행 ${selectedTripInfo.visited}개`
                    : selectedMeta?.note
                      ? `다녀온 곳 · ${selectedMeta.note}`
                      : "다녀온 곳 · 날짜 미기록"
                : selectedTripInfo?.planned
                  ? `예정된 여행 ${selectedTripInfo.planned}개`
                  : "미방문"}
            </Text>
          </View>
          <TossPressable
            accessibilityLabel="선택 해제"
            onPress={() => {
              setSelectedId(null);
              setEditingVisit(null);
            }}
            style={{ width: 28, height: 28, borderRadius: 99, backgroundColor: theme.inputBg, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="x" size={14} color={theme.inkSub} />
          </TossPressable>
        </View>

        {isEditingSelected ? (
          <View style={{ gap: 8, paddingTop: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: theme.inkSub }}>
              언제 다녀왔나요? (선택)
            </Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
              {["2026", "2025", "2024", "2023", "2022"].map((yr) => {
                const active = editingVisit.date.startsWith(yr);
                return (
                  <Pressable
                    key={yr}
                    accessibilityRole="button"
                    onPress={() =>
                      setEditingVisit((cur) =>
                        cur ? { ...cur, date: cur.date.startsWith(yr) ? "" : `${yr}-` } : cur,
                      )
                    }
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: active ? theme.greenSoft : theme.surface,
                    }}
                  >
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: active ? theme.greenDark : theme.inkSub }}>
                      {yr}년
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <TextInput
              value={editingVisit.date}
              onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, date: v } : cur))}
              placeholder="예: 2024-08-15 또는 2023년 여름"
              placeholderTextColor={theme.gray}
              style={{
                backgroundColor: theme.surface,
                borderRadius: 10,
                paddingHorizontal: 11,
                minHeight: 38,
                fontSize: 13,
                color: theme.ink,
              }}
            />
            <TextInput
              value={editingVisit.note}
              onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, note: v } : cur))}
              placeholder="짧은 메모 (예: 당일치기, 친구랑)"
              placeholderTextColor={theme.gray}
              style={{
                backgroundColor: theme.surface,
                borderRadius: 10,
                paddingHorizontal: 11,
                minHeight: 38,
                fontSize: 13,
                color: theme.ink,
              }}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TossButton
                small
                title="닫기"
                onPress={() => setEditingVisit(null)}
                style={{ flex: 1, minHeight: 38, borderRadius: 10, backgroundColor: theme.inputBg }}
              />
              <TossButton
                small
                solid
                title="저장하기"
                icon="check"
                onPress={() => {
                  onToggleVisited?.(selectedCity.id, {
                    date: editingVisit.date,
                    note: editingVisit.note,
                  });
                  setEditingVisit(null);
                }}
                style={{ flex: 1.4, minHeight: 38, borderRadius: 10 }}
              />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 8 }}>
            {onToggleVisited && (
              isSelectedManual ? (
                <>
                  <TossButton
                    small
                    title={selectedMeta?.date ? "날짜 수정" : "날짜 기록"}
                    icon="calendar"
                    onPress={() => openVisitEditor(selectedCity)}
                    style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
                  />
                  <TossButton
                    small
                    title="체크 해제"
                    onPress={() => onToggleVisited(selectedCity.id, null)}
                    style={{ flex: 1, minHeight: 38, borderRadius: 10, backgroundColor: theme.inputBg }}
                  />
                </>
              ) : (
                <TossButton
                  small
                  solid
                  title="다녀왔어요"
                  icon="check"
                  onPress={() => openVisitEditor(selectedCity)}
                  style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
                />
              )
            )}
            {!isSelectedManual && (selectedTripInfo?.trips?.length === 1 && onOpenTrip ? (
              <TossButton
                small
                title="여행 열기"
                icon="arrow-right"
                onPress={() => {
                  if (closeOnAction) setFullscreen(false);
                  onOpenTrip(selectedTripInfo.trips[0]);
                }}
                style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
              />
            ) : (
              onCreateInCity && (
                <TossButton
                  small
                  title="여행 만들기"
                  icon="plus"
                  onPress={() => {
                    if (closeOnAction) setFullscreen(false);
                    onCreateInCity(selectedCity.province, selectedCity.city);
                  }}
                  style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
                />
              )
            ))}
          </View>
        )}
      </View>
    ) : (
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2 }}>
        <Text style={{ fontSize: 12, color: theme.gray }}>
          {hoveredCity
            ? hoveredCity.province === hoveredCity.city
              ? hoveredCity.city
              : `${hoveredCity.province} · ${hoveredCity.city}`
            : zoomProv === "전국"
              ? "도를 누르면 시·군으로 확대돼요"
              : `${zoomProv} 시·군을 눌러 다녀온 곳을 체크해요`}
        </Text>
        <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>
          시·군 눌러 체크
        </Text>
      </View>
    );

  const renderProvinceChips = () => (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        gap: 6,
      }}
    >
      {REGION_GROUPS.map((g) => {
        const active = zoomProv === g.id;
        return (
          <Pressable
            key={g.id}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => {
              setZoomProv(g.id);
              setSelectedId(null);
            }}
            style={{
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: 9,
              backgroundColor: active ? theme.greenSoft : theme.inputBg,
            }}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: active ? "700" : "600",
                color: active ? theme.greenDark : theme.inkSub,
              }}
            >
              {g.id}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );

  const renderRegionCityList = () => {
    if (zoomProv === "전국" || !sortedZoomCities.length) return null;
    const searchText = citySearch.region === zoomProv ? citySearch.text : "";
    const filteredCities = sortedZoomCities.filter((c) =>
      `${c.province}${c.city}`.includes(searchText.trim().replace(/\s+/g, "")),
    );
    return (
      <View
        style={{
          borderTopWidth: 1,
          borderColor: theme.line,
          paddingTop: 10,
          gap: 8,
        }}
      >
        <TossPressable
          accessibilityRole="button"
          onPress={() => setShowCityList((v) => !v)}
          hoverBg={theme.inputBg}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingVertical: 6,
            paddingHorizontal: 8,
            borderRadius: 10,
          }}
        >
          <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.inkSub }}>
            {zoomProv} 시·군 목록 ({sortedZoomCities.length}곳)
          </Text>
          <Icon
            name={showCityList ? "chevron-up" : "chevron-down"}
            size={15}
            color={theme.inkSub}
          />
        </TossPressable>

        {showCityList && (
          <View style={{ gap: 10 }}>
          <TextInput
            accessibilityLabel="권역 시·군 검색"
            placeholder="시·군 이름 검색"
            placeholderTextColor={theme.gray}
            value={searchText}
            onChangeText={(text) => setCitySearch({ region: zoomProv, text })}
            style={{ minHeight: 40, paddingHorizontal: 12, paddingVertical: 10, borderWidth: 1, borderColor: theme.line, borderRadius: 10, color: theme.ink, backgroundColor: theme.surface }}
          />
          {!filteredCities.length && <Text style={{ color: theme.gray }}>검색 결과가 없어요</Text>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {filteredCities.map((c) => {
              const st = tripCityStats[c.id];
              const isVisited = manualVisitedSet.has(c.id) || (st && st.visited > 0);
              const isPlanned = !isVisited && st && st.planned > 0;
              const isSelected = selectedId === c.id;
              return (
                <Pressable
                  key={c.id + "-chip"}
                  accessibilityRole="button"
                  onPress={() => setSelectedId((cur) => (cur === c.id ? null : c.id))}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    paddingHorizontal: 9,
                    paddingVertical: 10,
                    minHeight: 36,
                    borderRadius: 8,
                    borderWidth: 1,
                    borderColor: isSelected
                      ? theme.greenDark
                      : isVisited
                        ? "#BCE3C2"
                        : isPlanned
                          ? "#FBD38D"
                          : theme.line,
                    backgroundColor: isVisited
                      ? theme.greenSoft
                      : isPlanned
                        ? "#FFF7ED"
                        : theme.surfaceTint,
                  }}
                >
                  {isVisited && <Icon name="check" size={11} color={theme.greenDark} />}
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: isSelected || isVisited ? "700" : "600",
                      color: isVisited
                        ? theme.greenDark
                        : isPlanned
                          ? "#C05621"
                          : theme.inkSub,
                    }}
                  >
                    {shortCityLabel(c.city)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          </View>
        )}
      </View>
    );
  };

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: 24,
        padding: compact ? 18 : 20,
        gap: 12,
      }}
    >
      {/* 헤더 + 진행률 + 전체보기 버튼 */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: theme.ink, letterSpacing: -0.4 }}>
            대한민국 여행 지도
          </Text>
          <Text style={{ fontSize: 12, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
            {summary.visited} / {summary.total}개 시·군 ({summary.pct}%)
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {zoomProv !== "전국" && (
            <TossPressable
              accessibilityLabel="전국 지도로 돌아가기"
              onPress={() => {
                setZoomProv("전국");
                setSelectedId(null);
              }}
              hoverBg={theme.greenSoftHover}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 3,
                paddingHorizontal: 9,
                paddingVertical: 6,
                borderRadius: 9,
                backgroundColor: theme.greenSoft,
              }}
            >
              <Icon name="chevron-left" size={13} color={theme.greenDark} />
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>전국</Text>
            </TossPressable>
          )}
          <TossPressable
            accessibilityLabel="지도 전체보기"
            onPress={() => setFullscreen(true)}
            hoverBg="#E6ECE7"
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 4,
              paddingHorizontal: 9,
              paddingVertical: 6,
              borderRadius: 9,
              backgroundColor: theme.inputBg,
            }}
          >
            <Icon name="maximize" size={13} color={theme.inkSub} />
            <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.inkSub }}>전체보기</Text>
          </TossPressable>
        </View>
      </View>

      {/* 진행률 바 */}
      <View
        style={{
          height: 6,
          borderRadius: 99,
          backgroundColor: theme.inputBg,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: `${Math.min(100, Math.max(summary.visited > 0 ? 2 : 0, summary.pct))}%`,
            height: "100%",
            borderRadius: 99,
            backgroundColor: theme.green,
          }}
        />
      </View>

      {renderProvinceChips()}
      {renderSvgMap(false)}
      {renderSelectionCard(false)}
      {renderRegionCityList()}

      {/* 지도 전체보기 모달 */}
      <Modal
        visible={fullscreen}
        transparent
        animationType="fade"
        onRequestClose={() => setFullscreen(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(17, 25, 23, 0.5)",
            justifyContent: "center",
            alignItems: "center",
            padding: isWideModal ? 24 : 0,
          }}
        >
          <Pressable
            accessibilityLabel="전체보기 닫기"
            style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
            onPress={() => setFullscreen(false)}
          />
          <View
            style={{
              width: "100%",
              maxWidth: 940,
              height: isWideModal ? "88%" : "100%",
              backgroundColor: theme.surface,
              borderRadius: isWideModal ? 24 : 0,
              overflow: "hidden",
              ...floatShadow,
            }}
          >
            {/* 모달 헤더 */}
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                paddingHorizontal: 20,
                paddingVertical: 16,
                borderBottomWidth: 1,
                borderColor: theme.line,
                gap: 12,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text style={{ fontSize: 18, fontWeight: "800", color: theme.ink, letterSpacing: -0.4 }}>
                  대한민국 여행 지도
                </Text>
                <Text style={{ fontSize: 12.5, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
                  총 {summary.total}개 시·군 중 {summary.visited}곳 방문 ({summary.pct}%) · 예정 {summary.planned}곳
                </Text>
              </View>
              {zoomProv !== "전국" && (
                <TossPressable
                  accessibilityLabel="전국 보기"
                  onPress={() => {
                    setZoomProv("전국");
                    setSelectedId(null);
                  }}
                  hoverBg={theme.greenSoftHover}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 4,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: theme.greenSoft,
                  }}
                >
                  <Icon name="chevron-left" size={14} color={theme.greenDark} />
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.greenDark }}>전국 보기</Text>
                </TossPressable>
              )}
              <TossPressable
                accessibilityLabel="전체보기 닫기"
                onPress={() => setFullscreen(false)}
                hoverBg={theme.inputBg}
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 99,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="x" size={20} color={theme.inkSub} />
              </TossPressable>
            </View>

            {/* 모달 본문 */}
            <ScrollView
              contentContainerStyle={{
                padding: 20,
                gap: 16,
                flexGrow: 1,
              }}
              showsVerticalScrollIndicator={false}
            >
              {renderProvinceChips()}
              <View
                style={{
                  flexDirection: isWideModal ? "row" : "column",
                  gap: 18,
                  alignItems: isWideModal ? "flex-start" : "stretch",
                  flex: 1,
                }}
              >
                {renderSvgMap(true)}
                <View style={{ width: isWideModal ? 300 : "100%", gap: 14 }}>
                  {renderSelectionCard(true)}
                  {renderRegionCityList()}
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}
