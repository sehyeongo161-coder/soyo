import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Platform, useWindowDimensions } from "react-native";
import Svg, { Path, Text as SvgText } from "react-native-svg";
import { theme, cardShadow, floatShadow, TossPressable, TossButton, AppIcon as Icon } from "./ui";
import { Sheet } from "./motion";

const mapData = require("./koreaCitiesMap.json");
const { isTripCompleted, visitTripId } = require("./model");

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

const CAL_WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

function toYmd(y, m, d) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function parseYmd(str) {
  const match = String(str || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]) - 1;
  const d = Number(match[3]);
  const dt = new Date(Date.UTC(y, m, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m || dt.getUTCDate() !== d) return null;
  return { y, m, d };
}

function formatVisitRange(meta) {
  if (!meta?.date) return "";
  const start = meta.date.replaceAll("-", ".");
  if (meta.endDate && meta.endDate > meta.date) {
    return `${start} ~ ${meta.endDate.replaceAll("-", ".")}`;
  }
  return start;
}

function getCityVisits(entry) {
  if (!entry || typeof entry !== "object") return [];
  if (Array.isArray(entry.visits)) {
    return [...entry.visits].sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
  }
  if (entry.date || entry.endDate || entry.note) {
    return [{ id: "legacy-v1", date: entry.date || "", endDate: entry.endDate || "", note: entry.note || "" }];
  }
  return [];
}

function VisitCalendarPicker({ startDate, endDate, onChange }) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      y: now.getFullYear(),
      m: now.getMonth(),
      ymd: toYmd(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, []);

  const [cursor, setCursor] = useState(() => {
    const p = parseYmd(startDate);
    return p ? { y: p.y, m: p.m } : { y: today.y, m: today.m };
  });

  const cells = useMemo(() => {
    const firstDow = new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
    const arr = [];
    for (let i = 0; i < firstDow; i++) arr.push(null);
    for (let d = 1; d <= totalDays; d++) arr.push(toYmd(cursor.y, cursor.m, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursor.y, cursor.m]);

  const shiftMonth = (delta) => {
    setCursor((prev) => {
      const dt = new Date(Date.UTC(prev.y, prev.m + delta, 1));
      return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() };
    });
  };

  const handleDayPress = (ymd) => {
    if (!startDate || (startDate && endDate)) {
      onChange(ymd, "");
      return;
    }
    if (ymd < startDate) {
      onChange(ymd, startDate);
    } else if (ymd === startDate) {
      onChange(ymd, "");
    } else {
      onChange(startDate, ymd);
    }
  };

  const yearChoices = [today.y, today.y - 1, today.y - 2, today.y - 3, today.y - 4, today.y - 5];

  return (
    <View style={{ backgroundColor: theme.surface, borderRadius: 14, padding: 12, gap: 10 }}>
      {/* 연도 빠른 이동 칩 */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 5 }}>
        {yearChoices.map((yr) => {
          const active = cursor.y === yr;
          return (
            <Pressable
              key={yr}
              accessibilityRole="button"
              onPress={() => setCursor((prev) => ({ y: yr, m: prev.m }))}
              style={{
                paddingHorizontal: 9,
                paddingVertical: 5,
                borderRadius: 8,
                backgroundColor: active ? theme.greenSoft : theme.inputBg,
              }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: active ? theme.greenDark : theme.inkSub, fontVariant: ["tabular-nums"] }}>
                {yr}년
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 월 네비게이션 */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <TossPressable
          accessibilityLabel="이전 달"
          onPress={() => shiftMonth(-1)}
          hoverBg={theme.inputBg}
          style={{ width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}
        >
          <Icon name="chevron-left" size={15} color={theme.ink} />
        </TossPressable>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 14, fontWeight: "800", color: theme.ink, fontVariant: ["tabular-nums"] }}>
            {cursor.y}년 {cursor.m + 1}월
          </Text>
          <Pressable
            onPress={() => setCursor({ y: today.y, m: today.m })}
            style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 99, backgroundColor: theme.greenSoft }}
          >
            <Text style={{ fontSize: 11, fontWeight: "700", color: theme.greenDark }}>오늘</Text>
          </Pressable>
        </View>
        <TossPressable
          accessibilityLabel="다음 달"
          onPress={() => shiftMonth(1)}
          hoverBg={theme.inputBg}
          style={{ width: 32, height: 32, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}
        >
          <Icon name="chevron-right" size={15} color={theme.ink} />
        </TossPressable>
      </View>

      {/* 요일 헤더 */}
      <View style={{ flexDirection: "row" }}>
        {CAL_WEEKDAYS.map((w, idx) => (
          <View key={w} style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}>
            <Text style={{ fontSize: 11, fontWeight: "700", color: idx === 0 ? "#E05252" : idx === 6 ? "#3B82F6" : theme.gray }}>
              {w}
            </Text>
          </View>
        ))}
      </View>

      {/* 날짜 그리드 */}
      <View style={{ gap: 2 }}>
        {Array.from({ length: cells.length / 7 }, (_, wi) => (
          <View key={wi} style={{ flexDirection: "row" }}>
            {cells.slice(wi * 7, wi * 7 + 7).map((ymd, di) => {
              if (!ymd) return <View key={di} style={{ flex: 1, height: 34 }} />;
              const dayNum = Number(ymd.slice(8, 10));
              const isStart = ymd === startDate;
              const isEnd = ymd === endDate;
              const isInRange = !!(startDate && endDate && ymd > startDate && ymd < endDate);
              const isToday = ymd === today.ymd;
              const active = isStart || isEnd;
              return (
                <Pressable
                  key={ymd}
                  accessibilityRole="button"
                  accessibilityLabel={ymd}
                  onPress={() => handleDayPress(ymd)}
                  style={{
                    flex: 1,
                    height: 34,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: isInRange ? theme.greenSoft : "transparent",
                    borderRadius: isInRange ? 0 : 99,
                  }}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 99,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: active ? theme.greenDark : "transparent",
                      borderWidth: isToday && !active ? 1.5 : 0,
                      borderColor: theme.green,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: active || isToday ? "700" : "500",
                        color: active ? "#FFFFFF" : di === 0 ? "#E05252" : di === 6 ? "#3B82F6" : theme.ink,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {dayNum}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      {/* 선택된 날짜 요약 & 지우기 */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 2 }}>
        <Text style={{ fontSize: 12, fontWeight: "700", color: startDate ? theme.greenDark : theme.gray, fontVariant: ["tabular-nums"] }}>
          {startDate
            ? endDate
              ? `${startDate.replaceAll("-", ".")} ~ ${endDate.replaceAll("-", ".")}`
              : `${startDate.replaceAll("-", ".")} (종료일 선택 가능)`
            : "날짜를 눌러 선택해요 (선택 사항)"}
        </Text>
        {!!startDate && (
          <Pressable onPress={() => onChange("", "")} hitSlop={8}>
            <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.gray }}>지우기</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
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
          backgroundColor: "#E3F3F2",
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
  onVisitPhotos,
  onToggleVisited,
  onOpenTrip,
  onCreateInCity,
  focusedProvince = null,
  focusRequest = null,
  onSelectProvince,
  embedded = false,
  compact = false,
}) {
  const { width: winWidth } = useWindowDimensions();
  const isWideModal = winWidth >= 820;
  const [zoomProv, setZoomProv] = useState(() => {
    const cid = focusRequest?.cityId;
    if (cid) {
      const found = mapData.cities.find((c) => c.id === cid);
      if (found) return regionGroupOf(found.province);
    }
    if (focusedProvince) {
      const group = REGION_GROUPS.find((g) => g.provinces && g.provinces.includes(focusedProvince));
      if (group) return group.id;
    }
    return "전국";
  });
  const [selectedId, setSelectedId] = useState(() => {
    const cid = focusRequest?.cityId;
    if (cid && mapData.cities.some((c) => c.id === cid)) return cid;
    if (focusedProvince && METRO_PROVINCES.has(focusedProvince)) {
      return `${focusedProvince}:${focusedProvince}`;
    }
    return null;
  });
  const [hoveredId, setHoveredId] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showCityList, setShowCityList] = useState(false);
  const [citySearch, setCitySearch] = useState({ region: "전국", text: "" });
  const [editingVisit, setEditingVisit] = useState(null);
  const [prevFocusedProvince, setPrevFocusedProvince] = useState(focusedProvince);
  const [prevFocusRequest, setPrevFocusRequest] = useState(focusRequest);
  const [skipNextNullReset, setSkipNextNullReset] = useState(false);
  const suppressClickRef = useRef(false);

  // 스탬프(시·도) 선택과 지도 권역·도시 선택을 양방향으로 연동
  if (focusedProvince !== prevFocusedProvince) {
    setPrevFocusedProvince(focusedProvince);
    if (!focusedProvince) {
      if (skipNextNullReset) {
        setSkipNextNullReset(false);
      } else {
        setZoomProv("전국");
        setSelectedId(null);
      }
    } else {
      if (skipNextNullReset) setSkipNextNullReset(false);
      const group = REGION_GROUPS.find((g) => g.provinces && g.provinces.includes(focusedProvince));
      if (group) {
        setZoomProv(group.id);
        setSelectedId((cur) => {
          if (cur && cur.startsWith(focusedProvince + ":")) return cur;
          return METRO_PROVINCES.has(focusedProvince) ? `${focusedProvince}:${focusedProvince}` : null;
        });
      }
    }
  }

  // 캘린더·다녀온 기록·스탬프 목록에서 특정 도시를 클릭했을 때 해당 시·군 바로 포커스
  if (focusRequest !== prevFocusRequest) {
    setPrevFocusRequest(focusRequest);
    const cid = focusRequest?.cityId;
    if (cid) {
      const found = mapData.cities.find((c) => c.id === cid);
      if (found) {
        setZoomProv(regionGroupOf(found.province));
        setSelectedId(found.id);
      }
    }
  }

  const manualVisitedSet = useMemo(() => new Set(visitedCities), [visitedCities]);

  const tripCityStats = useMemo(() => {
    const map = {};
    for (const t of trips) {
      const cid = matchTripCityId(t);
      if (!cid) continue;
      if (!map[cid]) map[cid] = { visited: 0, planned: 0, trips: [] };
      if (isTripCompleted(t)) map[cid].visited += 1;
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
      onSelectProvince?.(cityObj.province);
      return;
    }
    setSelectedId((cur) => {
      const next = cur === cityObj.id ? null : cityObj.id;
      if (next) onSelectProvince?.(cityObj.province);
      return next;
    });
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
  const minReadableSvgFont = Math.max(2.5, Math.min(3.2, baseLabelSize * 0.54));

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
      statusColor: isVisited ? "#32887C" : isPlanned ? "#F59465" : "#EEE2C4",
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
          backgroundColor: "#E3F3F2",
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

                  let fill = "#EEE2C4";
                  if (!inFocusProv) {
                    fill = "#FAF1DA";
                  } else if (isVisited) {
                    fill = isSelected || isHovered ? "#195951" : "#32887C";
                  } else if (isPlanned) {
                    fill = isSelected || isHovered ? "#AC483B" : "#F59465";
                  } else if (isSelected || isHovered) {
                    fill = "#FFDC79";
                  }

                  const stroke = isSelected
                    ? "#403125"
                    : inFocusProv
                      ? "#FFFFFF"
                      : "#E6D4B0";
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
                      {...(Platform.OS === "web"
                        ? { onPress: null, onClick: () => handleCityPress(c) }
                        : { onPress: () => handleCityPress(c) })}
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
            { label: "다녀온 곳", color: "#32887C" },
            { label: "예정", color: "#F59465" },
            { label: "미방문", color: "#EEE2C4" },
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

  const recordedVisits = selectedCity ? getCityVisits(visitedCityMeta[selectedCity.id]) : [];
  // 사진을 담으려고 여행으로 만든 기록은 여행 목록에 이미 있다.
  const selectedVisits = recordedVisits.filter((v) => !trips.some((t) => t.id === visitTripId(selectedCity.id, v)));
  const isEditingSelected = !!(selectedCity && editingVisit && editingVisit.cityId === selectedCity.id);

  const openVisitEditor = (cityObj, targetVisit = null) => {
    setEditingVisit({
      cityId: cityObj.id,
      visitId: targetVisit?.id || null,
      date: targetVisit?.date || "",
      endDate: targetVisit?.endDate || "",
      spotsText: Array.isArray(targetVisit?.spots) ? targetVisit.spots.join(", ") : "",
      note: targetVisit?.note || "",
    });
  };

  const saveEditingVisit = () => {
    if (!editingVisit || !onToggleVisited) return;
    const { cityId, visitId, date, endDate, spotsText, note } = editingVisit;
    const existing = getCityVisits(visitedCityMeta[cityId]);
    const cleanDate = date.trim();
    const cleanEnd = endDate.trim();
    const cleanSpots = String(spotsText || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanNote = note.trim();
    const hasContent = !!(cleanDate || cleanEnd || cleanSpots.length || cleanNote);

    let nextVisits = existing;
    if (visitId) {
      nextVisits = hasContent
        ? existing.map((v) =>
            v.id === visitId
              ? { id: visitId, date: cleanDate, endDate: cleanEnd, spots: cleanSpots, note: cleanNote }
              : v,
          )
        : existing.filter((v) => v.id !== visitId);
    } else if (hasContent) {
      nextVisits = [
        {
          id: "v-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6),
          date: cleanDate,
          endDate: cleanEnd,
          spots: cleanSpots,
          note: cleanNote,
        },
        ...existing,
      ];
    }
    onToggleVisited(cityId, { visits: nextVisits });
    setEditingVisit(null);
  };

  const removeSingleVisit = (cityId, visitId) => {
    if (!onToggleVisited) return;
    const existing = getCityVisits(visitedCityMeta[cityId]);
    const nextVisits = existing.filter((v) => v.id !== visitId);
    if (nextVisits.length === 0) {
      onToggleVisited(cityId, null);
    } else {
      onToggleVisited(cityId, { visits: nextVisits });
    }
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
            <Text style={{ fontSize: 12, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
              {(() => {
                const tripCount = selectedTripInfo?.trips?.length || 0;
                const totalCount = tripCount + selectedVisits.length;
                if (totalCount > 0) {
                  const doneCount = (selectedTripInfo?.visited || 0) + selectedVisits.length;
                  const planCount = selectedTripInfo?.planned || 0;
                  if (doneCount > 0 && planCount > 0) return `다녀온 기록 ${doneCount}건 · 예정 ${planCount}건`;
                  if (doneCount > 0) return `총 ${doneCount}번 다녀왔어요`;
                  return `예정된 여행 ${planCount}건`;
                }
                return isSelectedManual ? "다녀온 곳 · 날짜 미기록" : "미방문";
              })()}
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

        {!isEditingSelected && ((selectedTripInfo?.trips?.length || 0) > 0 || selectedVisits.length > 0) && (
          <View style={{ gap: 6 }}>
            {[...(selectedTripInfo?.trips || [])]
              .sort((a, b) => String(b.basic?.travelDate || "").localeCompare(String(a.basic?.travelDate || "")))
              .map((tr) => {
                const isDone = isTripCompleted(tr);
                const dayCount = Math.max(1, tr.days?.length || 1);
                const itemCount = (tr.days || []).reduce((n, d) => n + (d.items?.length || 0), 0);
                const dur = dayCount === 1 ? "당일치기" : `${dayCount - 1}박 ${dayCount}일`;
                return (
                  <TossPressable
                    key={`trip-${tr.id}`}
                    accessibilityLabel={`${tr.name} 여행 열기`}
                    onPress={() => {
                      if (closeOnAction) setFullscreen(false);
                      onOpenTrip?.(tr);
                    }}
                    hoverBg="#FFF6DB"
                    pressBg="#ECEFF2"
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      backgroundColor: theme.surface,
                      borderRadius: 10,
                      paddingHorizontal: 11,
                      paddingVertical: 9,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 13, fontWeight: "700", color: theme.ink, flexShrink: 1 }}
                        >
                          {tr.name}
                        </Text>
                        <View
                          style={{
                            paddingHorizontal: 6,
                            paddingVertical: 1.5,
                            borderRadius: 5,
                            backgroundColor: isDone ? theme.greenSoft : "#FFF7ED",
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 10,
                              fontWeight: "700",
                              color: isDone ? theme.greenDark : "#C05621",
                            }}
                          >
                            {isDone ? "여행 완료" : "예정"}
                          </Text>
                        </View>
                      </View>
                      <Text
                        numberOfLines={1}
                        style={{ fontSize: 11.5, color: theme.inkSub, fontVariant: ["tabular-nums"] }}
                      >
                        {[tr.basic?.travelDate ? tr.basic.travelDate.replaceAll("-", ".") : "날짜 미정", dur, `일정 ${itemCount}곳`]
                          .filter(Boolean)
                          .join(" · ")}
                      </Text>
                    </View>
                    <Icon name="chevron-right" size={15} color="#B0B8C1" />
                  </TossPressable>
                );
              })}

            {selectedVisits.map((v) => (
              <View
                key={v.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  backgroundColor: theme.surface,
                  borderRadius: 10,
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                }}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 12.5, fontWeight: "700", color: theme.ink, fontVariant: ["tabular-nums"] }}
                    >
                      {formatVisitRange(v) || "날짜 미기록"}
                    </Text>
                    <View
                      style={{
                        paddingHorizontal: 6,
                        paddingVertical: 1.5,
                        borderRadius: 5,
                        backgroundColor: theme.greenSoft,
                      }}
                    >
                      <Text style={{ fontSize: 10, fontWeight: "700", color: theme.greenDark }}>발자취</Text>
                    </View>
                  </View>
                  {Array.isArray(v.spots) && v.spots.length > 0 && (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 4, marginTop: 2 }}>
                      {v.spots.map((sp, si) => (
                        <View
                          key={`${v.id}-sp-${si}`}
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 3,
                            backgroundColor: theme.surfaceTint,
                            paddingHorizontal: 7,
                            paddingVertical: 2.5,
                            borderRadius: 6,
                          }}
                        >
                          <Icon name="map-pin" size={10} color={theme.greenDark} />
                          <Text style={{ fontSize: 11, fontWeight: "600", color: theme.ink }}>{sp}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                  {!!v.note && (
                    <Text numberOfLines={1} style={{ fontSize: 11.5, color: theme.inkSub }}>
                      {v.note}
                    </Text>
                  )}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                  {onVisitPhotos && (
                    <TossPressable
                      accessibilityLabel="방문 기록에 사진 담기"
                      onPress={() => {
                        if (closeOnAction) setFullscreen(false);
                        onVisitPhotos(selectedCity.id, v);
                      }}
                      hoverBg={theme.greenSoftHover}
                      style={{ flexDirection: "row", gap: 4, height: 32, paddingHorizontal: 9, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: theme.greenSoft }}
                    >
                      <Icon name="camera" size={13} color={theme.greenDark} />
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>사진</Text>
                    </TossPressable>
                  )}
                  <TossPressable
                    accessibilityLabel="방문 기록 수정"
                    onPress={() => openVisitEditor(selectedCity, v)}
                    hoverBg={theme.inputBg}
                    style={{ width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" }}
                  >
                    <Icon name="edit-2" size={13} color={theme.inkSub} />
                  </TossPressable>
                  <TossPressable
                    accessibilityLabel="방문 기록 삭제"
                    onPress={() => removeSingleVisit(selectedCity.id, v.id)}
                    hoverBg={theme.dangerSoft}
                    style={{ width: 28, height: 28, borderRadius: 8, alignItems: "center", justifyContent: "center" }}
                  >
                    <Icon name="x" size={14} color={theme.gray} />
                  </TossPressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {isEditingSelected ? (
          <View style={{ gap: 10, paddingTop: 2 }}>
            <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.inkSub }}>
              {editingVisit.visitId ? "방문 날짜 수정" : "언제 다녀왔나요?"}
            </Text>
            <VisitCalendarPicker
              key={`${editingVisit.cityId}-${editingVisit.visitId || "new"}`}
              startDate={editingVisit.date}
              endDate={editingVisit.endDate}
              onChange={(date, endDate) =>
                setEditingVisit((cur) => (cur ? { ...cur, date, endDate } : cur))
              }
            />
            <TextInput
              value={editingVisit.spotsText}
              onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, spotsText: v } : cur))}
              placeholder="다녀온 곳 (예: 롯데월드, 석촌호수 — 쉼표로 구분)"
              placeholderTextColor={theme.gray}
              style={{
                backgroundColor: theme.surface,
                borderRadius: 10,
                paddingHorizontal: 12,
                minHeight: 40,
                fontSize: 13,
                color: theme.ink,
              }}
            />
            {!!String(editingVisit.spotsText || "").trim() && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                {String(editingVisit.spotsText)
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean)
                  .map((sp, idx) => (
                    <View
                      key={`${sp}-${idx}`}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                        backgroundColor: theme.greenSoft,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 8,
                      }}
                    >
                      <Icon name="map-pin" size={11} color={theme.greenDark} />
                      <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>{sp}</Text>
                    </View>
                  ))}
              </View>
            )}
            <TextInput
              value={editingVisit.note}
              onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, note: v } : cur))}
              placeholder="짧은 메모 (예: 당일치기, 친구랑)"
              placeholderTextColor={theme.gray}
              style={{
                backgroundColor: theme.surface,
                borderRadius: 10,
                paddingHorizontal: 12,
                minHeight: 40,
                fontSize: 13,
                color: theme.ink,
              }}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <TossButton
                small
                title="닫기"
                onPress={() => setEditingVisit(null)}
                style={{ flex: 1, minHeight: 40, borderRadius: 10, backgroundColor: theme.inputBg }}
              />
              <TossButton
                small
                solid
                title="저장하기"
                icon="check"
                onPress={saveEditingVisit}
                style={{ flex: 1.4, minHeight: 40, borderRadius: 10 }}
              />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: "row", gap: 8 }}>
            {onToggleVisited && (
              <TossButton
                small
                solid
                title={isSelectedVisited ? "방문 추가" : "다녀왔어요"}
                icon={isSelectedVisited ? "plus" : "check"}
                onPress={() => openVisitEditor(selectedCity)}
                style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
              />
            )}
            {onCreateInCity && (
              <TossButton
                small
                title="새 여행"
                icon="calendar"
                onPress={() => {
                  if (closeOnAction) setFullscreen(false);
                  onCreateInCity(selectedCity.province, selectedCity.city);
                }}
                style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
              />
            )}
            {isSelectedManual && recordedVisits.length === 0 && onToggleVisited && (
              <TossButton
                small
                title="해제"
                onPress={() => onToggleVisited(selectedCity.id, null)}
                style={{ minHeight: 38, borderRadius: 10, backgroundColor: theme.inputBg }}
              />
            )}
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
              if (!onSelectProvince) return;
              if (g.id === "전국") {
                onSelectProvince(null);
              } else if (g.provinces?.length === 1) {
                onSelectProvince(g.provinces[0]);
              } else if (focusedProvince && !g.provinces?.includes(focusedProvince)) {
                setSkipNextNullReset(true);
                onSelectProvince(null);
              }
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
                  onPress={() =>
                    setSelectedId((cur) => {
                      const next = cur === c.id ? null : c.id;
                      if (next) onSelectProvince?.(c.province);
                      return next;
                    })
                  }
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
      style={
        embedded
          ? {
              paddingTop: 18,
              borderTopWidth: 1,
              borderColor: theme.line,
              gap: 12,
            }
          : {
              ...cardShadow, backgroundColor: theme.surface,
              borderRadius: 15,
              padding: compact ? 18 : 20,
              gap: 12,
            }
      }
    >
      {/* 헤더 + 진행률 + 전체보기 버튼 */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink, letterSpacing: -0.3 }}>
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
                onSelectProvince?.(null);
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
      <Sheet
        visible={fullscreen}
        onClose={() => setFullscreen(false)}
        onDismiss={() => setFullscreen(false)}
        dismissLabel="전체보기 닫기"
        bottom={!isWideModal}
        containerStyle={{ padding: isWideModal ? 24 : 0 }}
        panelStyle={{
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
      </Sheet>
    </View>
  );
}
