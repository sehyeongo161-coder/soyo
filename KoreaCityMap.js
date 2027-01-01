import React, { useEffect, useMemo, useRef, useState } from "react";
import { View, Image, Text, ScrollView, Pressable, Platform, useWindowDimensions } from "react-native";
import Svg, { Path, Text as SvgText } from "react-native-svg";
import { theme, CategoryStrip, SegmentedControl, cardShadow, floatShadow, TossPressable, TossButton, Field, AppIcon as Icon } from "./ui";
import RegionIcon from "./RegionIcon";
import JapanPicker from "./JapanPicker";
import JapanMap from "./JapanMap";
import { usePhotoUrl } from "./usePhotoUrl";
import { MotionPop, Sheet } from "./motion";

const { prefectureStats, prefectureOf, prefectures, destinations } = require("./japan");
const mapData = require("./koreaCitiesMap.json");
const { isTripCompleted, formatVisitCityName } = require("./model");
const { REGION_GROUPS, regionGroupOf, citiesById, getCityVisits, provinces } = require("./footprints");
const { tripPhotos } = require("./photos");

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
  const rawDate = typeof meta?.date === "string" ? meta.date : "";
  const rawEnd = typeof meta?.endDate === "string" ? meta.endDate : "";
  if (!rawDate) return "";
  const start = rawDate.replaceAll("-", ".");
  if (rawEnd && rawEnd > rawDate) {
    return `${start} ~ ${rawEnd.replaceAll("-", ".")}`;
  }
  return start;
}

// future가 참이면 예정 여행용으로 오늘부터의 날짜만 고른다.
function VisitCalendarPicker({ startDate, endDate, onChange, future = false }) {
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

  const isBlocked = (ymd) => (future ? ymd < today.ymd : ymd > today.ymd);

  const handleDayPress = (ymd) => {
    if (isBlocked(ymd)) return;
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

  const yearChoices = future
    ? [today.y, today.y + 1, today.y + 2]
    : [today.y, today.y - 1, today.y - 2, today.y - 3, today.y - 4, today.y - 5];

  return (
    <View style={{ backgroundColor: theme.surface, borderRadius: 14, padding: 12, gap: 10 }}>
      {/* 연도 빠른 이동 칩 */}
      <CategoryStrip gap={5} prevLabel="이전 연도" nextLabel="다음 연도">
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
      </CategoryStrip>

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
            <Text style={{ fontSize: 11, fontWeight: "700", color: idx === 0 ? "#B74135" : idx === 6 ? "#28768A" : theme.gray }}>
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
              const blocked = isBlocked(ymd);
              const active = isStart || isEnd;
              return (
                <Pressable
                  key={ymd}
                  disabled={blocked}
                  accessibilityRole="button"
                  accessibilityLabel={blocked ? `${ymd} (${future ? "지난" : "미래"} 날짜 선택 불가)` : ymd}
                  accessibilityState={{ disabled: blocked, selected: active }}
                  onPress={() => handleDayPress(ymd)}
                  style={{
                    flex: 1,
                    height: 34,
                    alignItems: "center",
                    justifyContent: "center",
                    opacity: blocked ? 0.32 : 1,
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
                        color: active ? "#FFFFFF" : di === 0 ? "#B74135" : di === 6 ? "#28768A" : theme.ink,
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
            : future ? "여행 날짜 (선택)" : "방문 날짜 (선택)"}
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
      const cur = viewRef.current;
      const factor = e.deltaY < 0 ? 1.18 : 1 / 1.18;
      const nextZoom = clampVal(Math.round(cur.zoom * factor * 100) / 100, 1, 4);
      // 100% 배율에서 아래로 스크롤하는 등 배율 변화가 없으면 페이지 스크롤을 막지 않는다.
      if (nextZoom === cur.zoom) return;
      e.preventDefault();
      e.stopPropagation();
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
          끌어서 이동, 두 손가락이나 휠로 확대
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          <TossPressable
            accessibilityLabel="지도 가운데 정렬"
            hitSlop={6}
            onPress={resetCenter}
            hoverBg={isMoved ? theme.greenSoftHover : "#F4E9D3"}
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
              borderColor: isMoved ? "#9CDECA" : theme.line,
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
            hoverBg="#F4E9D3"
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
            accessibilityLabel="지도 위치와 배율 초기화"
            hitSlop={6}
            onPress={resetCenter}
            hoverBg="#F4E9D3"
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
            hoverBg="#F4E9D3"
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
          backgroundColor: "#F6ECD4",
          borderWidth: 1,
          borderColor: theme.line,
          position: "relative",
          ...(Platform.OS === "web"
            ? {
                cursor: dragging ? "grabbing" : "grab",
                userSelect: "none",
                touchAction: view.zoom > 1 ? "none" : "pan-y",
              }
            : null),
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
              backgroundColor: theme.surface,
              borderRadius: 99,
              borderWidth: 1.5,
              borderColor: theme.ink,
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
                borderWidth: hoverTooltip.statusColor === theme.surface ? 1 : 0,
                borderColor: "#8C7760",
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

const sectionText = {fontSize:13,fontWeight:"700",color:theme.greenDark};

function TripThumb({id, name, online, open}) {
  const {url} = usePhotoUrl(id, "thumb", online);
  return <TossPressable accessibilityLabel={name + " 사진첩 열기"} onPress={open}
    style={{width:64,height:64,borderRadius:10,overflow:"hidden",backgroundColor:theme.inputBg,alignItems:"center",justifyContent:"center"}}>
    {url ? <Image source={{uri:url}} style={{width:64,height:64}}/> : <Icon name="camera" size={22}/>}
  </TossPressable>;
}

function StampGrid({keys, areas, selected, onPick}) {
  return <View style={{flexDirection:"row",flexWrap:"wrap",marginHorizontal:-3}}>
    {keys.map(key => {
      const active = key === selected;
      const done = !!areas[key]?.visited;
      const planned = !done && !!areas[key]?.planned;
      const status = done ? "다녀온 곳" : planned ? "여행 예정" : "미방문";
      return <View key={key} style={{width:"25%",padding:3}}>
        <TossPressable accessibilityLabel={key + " 발자취 보기, " + status}
          accessibilityState={{selected:active}} onPress={()=>onPick(key)}
          hoverBg={theme.greenSoftHover}
          style={{alignItems:"center",justifyContent:"center",gap:3,height:80,borderRadius:14,
            borderWidth:active?2:1,borderColor:active?theme.ink:done?"#A3CDC0":planned?"#FF9481":theme.line,
            backgroundColor:done?"#E2F3EB":planned?"#FFE7DE":"#F8F2E5"}}>
          <MotionPop trigger={active} enabled={active} style={Platform.OS === "web" && !done && !planned ? {filter:"grayscale(1)",opacity:.56}:null}>
            <RegionIcon trip={{province:key}} size={44} faded={Platform.OS !== "web" && !done && !planned}/>
          </MotionPop>
          {planned && <View style={{position:"absolute",top:1,right:1,borderRadius:6,backgroundColor:"#FFC0AE",paddingHorizontal:4,paddingVertical:2}}>
            <Text style={{fontSize:10,fontWeight:"800",color:theme.ink}}>예정</Text>
          </View>}
          <Text numberOfLines={2} style={{fontSize:11.5,fontWeight:"700",color:done?theme.greenDark:theme.ink,textAlign:"center",paddingHorizontal:3}}>{key}</Text>
        </TossPressable>
      </View>;
    })}
  </View>;
}

export default function KoreaCityMap({
  records,
  visitedCityMeta = {},
  onVisitPhotos,
  onToggleVisited,
  onCreatePlan,
  onOpenTrip,
  onCreateInCity,
  onEditingChange,
  selection, onSelection, photosOnline,
  embedded = false,
  compact = false,
}) {
  const { width: winWidth } = useWindowDimensions();
  const isWideModal = winWidth >= 820;
  const { province, cityId: selectedId, group: zoomProv, view, seq } = selection;
  const [choosingCity, setChoosingCity] = useState(false);
  const [hoveredId, setHoveredId] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showCityList, setShowCityList] = useState(false);
  const [citySearch, setCitySearch] = useState({ region: "전국", text: "" });
  const [editingVisit, setEditingVisit] = useState(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState(null);
  const suppressClickRef = useRef(false);
  useEffect(() => {
    onEditingChange?.(!!editingVisit);
  }, [editingVisit, onEditingChange]);
  useEffect(() => () => { onEditingChange?.(false); }, [onEditingChange]);
  const { cities: tripCityStats, areas, overseas } = records;
  const foreign = province ? overseas.includes(province) : !!selection.foreign;
  const japanMap = foreign && view === "일본 지도";
  const japanStats = useMemo(() => foreign ? prefectureStats(tripCityStats) : null, [foreign, tripCityStats]);
  const domesticKeys = areas["기타"] ? [...provinces, "기타"] : provinces;
  const provinceCities = useMemo(() => mapData.cities.filter(c => c.province === province)
    .sort((a, b) => Number(b.id === selectedId) - Number(a.id === selectedId)
      || Number(!!tripCityStats[b.id]) - Number(!!tripCityStats[a.id])),
  [province, selectedId, tripCityStats]);
  const choose = (area, cityId = null, group = regionGroupOf(area)) => {
    setEditingVisit(null);
    setChoosingCity(false);
    setHoveredId(null);
    onSelection({ view, province: area, cityId, group, foreign: area ? overseas.includes(area) : foreign });
  };
  const selectArea = area => {
    if (area === province) return choose(null);
    const id = area + ":" + area;
    choose(area, citiesById.has(id) || overseas.includes(area) ? id : null);
  };

  const summary = useMemo(() => {
    let visited = 0;
    let planned = 0;
    for (const c of mapData.cities) {
      const st = tripCityStats[c.id];
      const isVisited = st?.visited > 0;
      if (isVisited) visited += 1;
      else if (st && st.planned > 0) planned += 1;
    }
    const total = mapData.cities.length;
    const pct = total ? Math.round((visited / total) * 1000) / 10 : 0;
    return { visited, planned, total, pct };
  }, [tripCityStats]);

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

  const japanCity = province === "일본" && selectedId !== "일본:일본" ? selectedId?.split(":")[1] : "";
  const prefecture = prefectureOf(japanCity);
  const prefectureSelected = prefectures.includes(japanCity);
  const selectedCity = citiesById.get(selectedId) || (province ? {
    id: selectedId, province, city: japanCity || province,
  } : null);
  const hoveredCity = useMemo(
    () => mapData.cities.find((c) => c.id === hoveredId) || null,
    [hoveredId],
  );

  const handleCityPress = (cityObj) => {
    if (selectedId === cityObj.id) choose(null, null, zoomProv);
    else choose(cityObj.province, cityObj.id);
  };

  const selectedTripInfo = prefectureSelected ? japanStats[prefecture]
    : selectedId && selectedId !== "일본:일본" ? tripCityStats[selectedId] : areas[province];
  const selectedVisits = selectedTripInfo?.visits || [];
  const photos = useMemo(() => selectedTripInfo?.trips.flatMap(trip =>
    tripPhotos(trip).map(photo => ({ trip, id: photo.id }))) || [], [selectedTripInfo]);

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
    const isVisited = st?.visited > 0;
    const isPlanned = !isVisited && st && st.planned > 0;
    const text =
      hoveredCity.province === hoveredCity.city
        ? hoveredCity.city
        : `${hoveredCity.province} ${hoveredCity.city}`;
    return {
      text,
      statusColor: isVisited ? theme.green : isPlanned ? theme.coral : theme.surface,
    };
  }, [hoveredCity, tripCityStats]);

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
          backgroundColor: theme.surfaceTint,
          borderRadius: 16,
          padding: isFull ? 14 : 10,
          alignItems: "center",
          justifyContent: "center",
          flex: isFull && isWideModal ? 1 : undefined,
          ...cardShadow,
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
            <Svg
              width="100%"
              height="100%"
              viewBox={activeViewBox}
              style={Platform.OS === "web" && currentZoom <= 1.01 ? { filter: "drop-shadow(2px 3px 0px #D6C5A6)" } : undefined}
            >
              {[...mapData.cities]
                .sort((a, b) => (a.id === selectedId ? 1 : b.id === selectedId ? -1 : 0))
                .map((c) => {
                  const inFocusProv = !focusProvinces || focusProvinces.has(c.province);
                  const st = tripCityStats[c.id];
                  const isVisited = st?.visited > 0;
                  const isPlanned = !isVisited && st && st.planned > 0;
                  const isSelected = selectedId ? selectedId === c.id : province === c.province;
                  const isHovered = hoveredId === c.id;

                  let fill = theme.surface;
                  if (!inFocusProv) {
                    fill = "#EDE0C2";
                  } else if (isVisited) {
                    fill = isSelected || isHovered ? theme.greenDark : theme.green;
                  } else if (isPlanned) {
                    fill = isSelected || isHovered ? "#AC483B" : theme.coral;
                  } else if (isSelected || isHovered) {
                    fill = theme.gold;
                  }

                  const stroke = isSelected
                    ? theme.ink
                    : inFocusProv
                      ? "#8C7760"
                      : "#C7B492";
                  const strokeWidth = isSelected
                    ? Math.max(0.95, vbWidth / 270)
                    : Math.max(0.45, vbWidth / 640);

                  return (
                    <Path
                      key={c.id}
                      d={c.d}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                      style={Platform.OS === "web" ? { cursor: "pointer" } : undefined}
                      {...(Platform.OS === "web"
                        ? { onPress: null, onClick: () => !suppressClickRef.current && handleCityPress(c) }
                        : { onPress: () => !suppressClickRef.current && handleCityPress(c) })}
                      onMouseEnter={() => setHoveredId(c.id)}
                      onMouseLeave={() => setHoveredId((cur) => (cur === c.id ? null : cur))}
                    />
                  );
                })}

              {zoomProv !== "전국" &&
                zoomCities.map((c) => {
                  const st = tripCityStats[c.id];
                  const isVisited = st?.visited > 0;
                  const isPlanned = !isVisited && st && st.planned > 0;
                  const isSelected = selectedId ? selectedId === c.id : province === c.province;
                  const isHovered = hoveredId === c.id;
                  const label = shortCityLabel(c.city);
                  const fontSize = cityLabelFontSize(c, label);
                  // 100% 배율에서 깨알처럼 안 보이는 초소형 시·군은 숨겼다가 확대 시 자연스럽게 표시
                  const isVisible =
                    fontSize * currentZoom >= minReadableSvgFont || selectedId === c.id;
                  if (!isVisible) return null;
                  const useLightLabel = isVisited || (isPlanned && (isSelected || isHovered));
                  return (
                    <SvgText
                      key={c.id + "-lbl"}
                      x={c.cx}
                      y={c.cy}
                      fill={useLightLabel ? theme.surface : theme.ink}
                      fontSize={fontSize}
                      fontWeight="700"
                      textAnchor="middle"
                      dominantBaseline="central"
                      alignmentBaseline="central"
                      pointerEvents="none"
                      style={Platform.OS === "web" ? { pointerEvents: "none", userSelect: "none" } : undefined}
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
            { label: "다녀온 곳", color: theme.green },
            { label: "예정", color: theme.coral },
            { label: "미방문", color: theme.surface, border: "#8C7760" },
          ].map((item) => (
            <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 99,
                  backgroundColor: item.color,
                  borderWidth: item.border ? 1 : 0,
                  borderColor: item.border,
                }}
              />
              <Text style={{ fontSize: 11.5, color: theme.inkSub, fontWeight: "600" }}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </View>
    );
  };

  const cardRef = useRef(null);
  const editorCityId = selectedId || (province && `${province}:${province}`);
  const isEditingSelected = !!(selectedCity && editingVisit && editingVisit.cityId === editorCityId);

  // 하단 탭이 상세 카드의 버튼을 덮지 않도록 필요한 거리만 이동한다.
  useEffect(() => {
    if (!province || fullscreen || Platform.OS !== "web" || (japanMap && !isEditingSelected)) return;
    const frame = requestAnimationFrame(() => {
      cardRef.current?.scrollIntoView?.({block: "nearest", inline: "nearest"});
    });
    return () => cancelAnimationFrame(frame);
  }, [province, selectedId, view, seq, fullscreen, isEditingSelected, choosingCity, japanMap]);

  const openVisitEditor = (cityObj, targetVisit = null, { existing = false, plan = false } = {}) => {
    setChoosingCity(false);
    setConfirmDeleteKey(null);
    const [area, city] = String(cityObj.id).split(":");
    setEditingVisit({
      cityId: cityObj.id,
      existing,
      plan,
      name: formatVisitCityName(city, area) || area,
      visitId: targetVisit?.id || null,
      date: targetVisit?.date || "",
      endDate: targetVisit?.endDate || "",
      spotsText: Array.isArray(targetVisit?.spots) ? targetVisit.spots.join(", ") : "",
      note: targetVisit?.note || "",
    });
  };

  const saveEditingVisit = () => {
    if (!editingVisit) return;
    const { cityId, visitId, plan, name, date, endDate, spotsText, note } = editingVisit;
    if (!plan && !onToggleVisited) return;
    const existing = getCityVisits(visitedCityMeta[cityId]);
    const cleanDate = date.trim();
    const cleanEnd = endDate.trim();
    const cleanSpots = String(spotsText || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const cleanNote = note.trim();
    const hasContent = !!(cleanDate || cleanEnd || cleanSpots.length || cleanNote);

    // 예정 여행은 방문 기록을 건드리지 않아 다녀온 곳으로 표시되지 않는다.
    if (plan) {
      const tooLong = cleanDate && cleanEnd && (Date.parse(cleanEnd) - Date.parse(cleanDate)) / 86400000 >= 14;
      const error = !name.trim() ? "여행 이름을 입력해 주세요." : tooLong ? "여행 기간은 14일까지 선택할 수 있어요." : "";
      if (error) {
        setEditingVisit({ ...editingVisit, error });
        return;
      }
      onCreatePlan(cityId, { name: name.trim(), date: cleanDate, endDate: cleanEnd, spots: cleanSpots, note: cleanNote });
      setEditingVisit(null);
      return;
    }

    if (!hasContent && (visitId || existing.length)) {
      setEditingVisit({ ...editingVisit, error: "날짜나 장소, 메모 중 하나를 입력해 주세요." });
      return;
    }
    onToggleVisited(cityId, {
      upsertVisit: {
        id: visitId || (hasContent ? "v-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6) : ""),
        date: cleanDate,
        endDate: cleanEnd,
        spots: cleanSpots,
        note: cleanNote,
      },
    });
    setEditingVisit(null);
  };

  const removeSingleVisit = (cityId, visitId) => {
    if (!onToggleVisited) return;
    setConfirmDeleteKey(null);
    if (!visitId) {
      onToggleVisited(cityId, null);
      return;
    }
    onToggleVisited(cityId, { removeVisitId: visitId });
  };

  const renderSelectionCard = (closeOnAction = false) =>
    selectedCity ? (
      <View
        ref={closeOnAction ? undefined : cardRef}
        style={{
          ...(Platform.OS === "web" ? {scrollMarginBottom: compact ? 24 : 100, scrollMarginTop: 16} : {}),
          backgroundColor: theme.surfaceTint,
          borderRadius: 16,
          padding: 14,
          gap: 10,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <RegionIcon trip={{ province }} size={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>
              {selectedCity.province === selectedCity.city
                ? selectedCity.city
                : `${selectedCity.province} ${selectedCity.city}`}
            </Text>
            <Text style={{ fontSize: 12, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
              {(() => {
                const { visited = 0, planned = 0 } = selectedTripInfo || {};
                return [visited ? `방문 ${visited}회` : "미방문", planned ? `예정 ${planned}건` : ""].filter(Boolean).join(", ");
              })()}
            </Text>
          </View>
          <TossPressable
            accessibilityLabel="선택 해제"
            onPress={() => {
              choose(null, null, zoomProv);
            }}
            style={{ width: 28, height: 28, borderRadius: 99, backgroundColor: theme.inputBg, alignItems: "center", justifyContent: "center" }}
          >
            <Icon name="x" size={14} color={theme.inkSub} />
          </TossPressable>
        </View>

        {prefectureSelected && !isEditingSelected && (
          <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
            {destinations.filter(d => d.prefecture === prefecture).map(({city}) =>
              <TossPressable key={city} onPress={() => choose("일본","일본:"+city)}
                style={{backgroundColor:theme.surface,borderRadius:10,paddingHorizontal:10,minHeight:40,justifyContent:"center"}}>
                <Text style={{color:theme.greenDark,fontWeight:"700"}}>{city}{tripCityStats["일본:"+city]?.visited?" ✓":""}</Text>
              </TossPressable>)}
          </View>
        )}
        {province === "일본" && !prefectureSelected && !isEditingSelected && (
          <JapanPicker stats={tripCityStats} value={japanCity}
            onSelect={city => choose("일본", "일본:" + (city || "일본"))}/>
        )}
        {provinceCities.length > 1 && !isEditingSelected && (
          <View style={{ gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: theme.inkSub }}>
              {choosingCity ? "시/군을 선택해 주세요" : "시/군별 기록"}
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator key={province + (selectedId || "")}
              contentContainerStyle={{gap: 5,paddingBottom:5}}>
              {[...(choosingCity ? [] : [{id: null, city: "전체"}]), ...provinceCities].map(c => (
                <TossPressable key={c.id || "all"} accessibilityLabel={province + " " + c.city}
                  accessibilityState={{selected: selectedId === c.id}}
                  onPress={() => { choose(province, c.id); if (choosingCity) openVisitEditor(c); }}
                  style={{paddingHorizontal:10,paddingVertical:8,borderRadius:9,backgroundColor:selectedId===c.id?theme.greenDark:theme.surface}}>
                  <Text style={{fontSize:12,fontWeight:"700",color:selectedId===c.id?"white":theme.ink}}>
                    {c.city}{tripCityStats[c.id]?.visited ? " ✓" : ""}
                  </Text>
                </TossPressable>
              ))}
            </ScrollView>
          </View>
        )}
        {!isEditingSelected && !!photos.length && !!onVisitPhotos && (
          <View style={{gap:6}}>
            <Text style={{color:theme.inkSub,fontWeight:"700",fontSize:12}}>여행 사진 {photos.length}장</Text>
            <ScrollView horizontal contentContainerStyle={{gap:6}}>
              {photos.slice(0, 10).map(({trip,id}) => (
                <TripThumb key={id} id={id} name={trip.name} online={photosOnline} open={()=>{
                  if (closeOnAction) setFullscreen(false);
                  onOpenTrip(trip,"사진");
                }}/>
              ))}
            </ScrollView>
          </View>
        )}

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
                    pressBg="#F4E9D3"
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
                          numberOfLines={2}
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
                              color: isDone ? theme.greenDark : "#935017",
                            }}
                          >
                            {isDone ? "여행 완료" : "예정"}
                          </Text>
                        </View>
                      </View>
                      <Text
                        numberOfLines={2}
                        style={{ fontSize: 11.5, color: theme.inkSub, fontVariant: ["tabular-nums"] }}
                      >
                        {[tr.basic?.travelDate ? tr.basic.travelDate.replaceAll("-", ".") : "날짜 미정", dur, `일정 ${itemCount}곳`]
                          .filter(Boolean)
                          .join(" / ")}
                      </Text>
                    </View>
                    <Icon name="chevron-right" size={15} color="#806F5C" />
                  </TossPressable>
                );
              })}

            {selectedVisits.map((v) => (
              <View
                key={v.cityId + ":" + (v.id || "check")}
                style={{
                  gap: 5,
                  backgroundColor: theme.surface,
                  borderRadius: 10,
                  paddingHorizontal: 11,
                  paddingVertical: 8,
                }}
              >
                <View style={{gap: 4}}>
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.ink, fontVariant: ["tabular-nums"] }}>
                    {!selectedId || selectedId === "일본:일본" || prefectureSelected ? v.city + " / " : ""}{formatVisitRange(v) || "날짜 미기록"}
                  </Text>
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
                    <Text numberOfLines={2} style={{ fontSize: 11.5, color: theme.inkSub }}>
                      {v.note}
                    </Text>
                  )}
                </View>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 8 }}>
                  {confirmDeleteKey === (v.cityId + ":" + (v.id || "check")) ? (
                    <>
                      <TossPressable
                        accessibilityLabel="삭제 취소"
                        onPress={() => setConfirmDeleteKey(null)}
                        hoverBg={theme.inputBg}
                        style={{ height: 34, paddingHorizontal: 10, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "700", color: theme.inkSub }}>취소</Text>
                      </TossPressable>
                      <TossPressable
                        accessibilityLabel="방문 기록 삭제 확인"
                        onPress={() => removeSingleVisit(v.cityId, v.id)}
                        hoverBg={theme.dangerSoft}
                        style={{ height: 34, paddingHorizontal: 11, borderRadius: 8, alignItems: "center", justifyContent: "center", backgroundColor: theme.dangerSoft }}
                      >
                        <Text style={{ fontSize: 12, fontWeight: "700", color: theme.danger }}>삭제 확인</Text>
                      </TossPressable>
                    </>
                  ) : (
                    <>
                      {onVisitPhotos && !v.legacyCheck && (
                        <TossPressable
                          accessibilityLabel="방문 기록에 사진 담기"
                          onPress={() => {
                            if (closeOnAction) setFullscreen(false);
                            onVisitPhotos(v.cityId, v);
                          }}
                          hoverBg={theme.greenSoftHover}
                          style={{ flexDirection: "row", gap: 4, height: 34, paddingHorizontal: 10, borderRadius: 9, alignItems: "center", justifyContent: "center", backgroundColor: theme.greenSoft }}
                        >
                          <Icon name="camera" size={13} color={theme.greenDark} />
                          <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>사진</Text>
                        </TossPressable>
                      )}
                      <TossPressable
                        accessibilityLabel="방문 기록 수정"
                        hitSlop={6}
                        onPress={() => {
                          choose(province, v.cityId);
                          openVisitEditor({ id: v.cityId }, v.legacyCheck ? null : v, { existing: true });
                        }}
                        hoverBg={theme.inputBg}
                        style={{ width: 36, height: 36, borderRadius: 9, alignItems: "center", justifyContent: "center" }}
                      >
                        <Icon name="edit-2" size={14} color={theme.inkSub} />
                      </TossPressable>
                      <TossPressable
                        accessibilityLabel="방문 기록 삭제"
                        hitSlop={6}
                        onPress={() => setConfirmDeleteKey(v.cityId + ":" + (v.id || "check"))}
                        hoverBg={theme.dangerSoft}
                        style={{ width: 36, height: 36, borderRadius: 9, alignItems: "center", justifyContent: "center" }}
                      >
                        <Icon name="x" size={15} color={theme.gray} />
                      </TossPressable>
                    </>
                  )}
                </View>
              </View>
            ))}
          </View>
        )}

        {isEditingSelected ? (
          <View style={{ gap: 10, paddingTop: 2 }}>
            {!selectedId && editingVisit.plan && (
              <Text style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>{province} 여행 추가</Text>
            )}
            {!!selectedId && !editingVisit.existing && !!onCreatePlan && (
              <SegmentedControl
                options={["다녀왔어요", "계획 중"]}
                value={editingVisit.plan ? "계획 중" : "다녀왔어요"}
                onChange={(label) => {
                  const plan = label === "계획 중";
                  // 두 방식은 고를 수 있는 날짜가 겹치지 않아 날짜만 비운다.
                  setEditingVisit((cur) => (cur && cur.plan !== plan ? { ...cur, plan, date: "", endDate: "", error: "" } : cur));
                }}
              />
            )}
            {editingVisit.plan && (
              <Field
                small
                accessibilityLabel="여행 이름"
                value={editingVisit.name}
                onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, name: v, error: "" } : cur))}
                placeholder="여행 이름"
              />
            )}
            <View style={{ gap: 2 }}>
              <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.inkSub }}>
                {editingVisit.plan ? "언제 떠나나요?" : editingVisit.visitId ? "방문 날짜 수정" : "언제 다녀왔나요?"}
              </Text>
              {editingVisit.plan && <Text style={{ fontSize: 11.5, color: theme.gray }}>날짜는 나중에 정해도 돼요.</Text>}
            </View>
            <VisitCalendarPicker
              key={`${editingVisit.cityId}-${editingVisit.visitId || "new"}-${editingVisit.plan ? "plan" : "visit"}`}
              future={editingVisit.plan}
              startDate={editingVisit.date}
              endDate={editingVisit.endDate}
              onChange={(date, endDate) =>
                setEditingVisit((cur) => (cur ? { ...cur, date, endDate, error: "" } : cur))
              }
            />
            <Field
              small
              value={editingVisit.spotsText}
              onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, spotsText: v, error: "" } : cur))}
              placeholder={editingVisit.plan ? "가고 싶은 곳을 쉼표로 구분해 주세요" : "다녀온 곳을 쉼표로 구분해 주세요"}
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
            <Field
              small
              value={editingVisit.note}
              onChangeText={(v) => setEditingVisit((cur) => (cur ? { ...cur, note: v, error: "" } : cur))}
              placeholder="메모 (선택)"
            />
            {!!editingVisit.error && <Text accessibilityRole="alert" style={{color:theme.danger,fontSize:12}}>{editingVisit.error}</Text>}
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
                title={editingVisit.plan ? "여행 만들기" : "저장하기"}
                icon="check"
                onPress={saveEditingVisit}
                style={{ flex: 1.4, minHeight: 40, borderRadius: 10 }}
              />
            </View>
          </View>
        ) : (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {onCreatePlan && (
                <TossButton
                  small
                  solid
                  title="여행 추가"
                  icon="plus"
                  onPress={() => openVisitEditor({ id: editorCityId }, null, { plan: true })}
                  style={{ flex: 1, minHeight: 40, borderRadius: 10 }}
                />
              )}
              {onToggleVisited && (selectedId || provinceCities.length > 0) && (
                <TossButton
                  small
                  title={choosingCity ? "선택 취소" : "방문 기록"}
                  icon={choosingCity ? "x" : "map-pin"}
                  onPress={() => selectedId ? openVisitEditor(selectedCity) : setChoosingCity(!choosingCity)}
                  style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
                />
              )}
            </View>
            {onCreateInCity && (
              <TossButton
                small
                title="예산·인원까지 설정하기"
                icon="calendar"
                onPress={() => {
                  if (closeOnAction) setFullscreen(false);
                  onCreateInCity(province, selectedId && !foreign ? selectedCity.city : japanCity);
                }}
                style={{ minHeight: 38, borderRadius: 10, backgroundColor: theme.surface }}
              />
            )}
          </View>
        )}
      </View>
    ) : null;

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
              choose(g.provinces?.length === 1 ? g.provinces[0] : null, null, g.id);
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
            {zoomProv} 시/군 목록 ({sortedZoomCities.length}곳)
          </Text>
          <Icon
            name={showCityList ? "chevron-up" : "chevron-down"}
            size={15}
            color={theme.inkSub}
          />
        </TossPressable>

        {showCityList && (
          <View style={{ gap: 10 }}>
          <Field
            small
            icon="search"
            accessibilityLabel="권역 시/군 검색"
            placeholder="시/군 이름 검색"
            value={searchText}
            onChangeText={(text) => setCitySearch({ region: zoomProv, text })}
          />
          {!filteredCities.length && <Text style={{ color: theme.gray }}>검색 결과가 없어요</Text>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {filteredCities.map((c) => {
              const st = tripCityStats[c.id];
              const isVisited = st?.visited > 0;
              const isPlanned = !isVisited && st && st.planned > 0;
              const isSelected = selectedId ? selectedId === c.id : province === c.province;
              return (
                <Pressable
                  key={c.id + "-chip"}
                  accessibilityRole="button"
                  accessibilityLabel={c.province+" "+c.city+" 지도 선택"}
                  onPress={() => handleCityPress(c)}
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
                        ? "#9CDECA"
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
                          ? "#935017"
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
          ? { gap: 12 }
          : {
              ...cardShadow, backgroundColor: theme.surface,
              borderRadius: 15,
              padding: compact ? 18 : 20,
              gap: 12,
            }
      }
    >
      <View style={{flexDirection:"row",gap:8}}>
        {[false,true].map(abroad => {
          const active = abroad === foreign;
          const count = (abroad ? overseas : provinces).filter(key => areas[key]?.visited).length;
          return <TossPressable key={String(abroad)} accessibilityLabel={abroad ? "해외 발자취" : "국내 발자취"}
            accessibilityState={{selected:active}}
            onPress={()=>{
              if (active) return;
              setEditingVisit(null);
              setChoosingCity(false);
              onSelection({view:"스티커북",province:null,cityId:null,foreign:abroad,group:"전국"});
            }}
            style={{flex:1,paddingVertical:10,alignItems:"center",borderBottomWidth:2,borderColor:active?theme.greenDark:theme.line}}>
            <Text style={{...sectionText,color:active?theme.greenDark:theme.inkSub}}>
              {abroad ? `해외 ${count}개 지역` : `국내 ${count} / ${provinces.length}`}
            </Text>
          </TossPressable>;
        })}
      </View>
      {foreign ? <SegmentedControl options={["스티커북","일본 지도"]} value={view} onChange={next => {
        if (next === view) return;
        setEditingVisit(null);
        setChoosingCity(false);
        const keep = province === "일본" && prefecture && next === "일본 지도";
        onSelection({view:next,province:keep?"일본":null,cityId:keep?"일본:"+prefecture:null,foreign:true,group:"전국"});
      }}/> : <SegmentedControl options={["스티커북","지도"]} value={view} onChange={next => {
        setHoveredId(null);
        onSelection({...selection,view:next});
      }}/>}
      {japanMap ? (
        <JapanMap stats={japanStats} selected={prefecture} Viewport={InteractiveMapViewport}
          marked={tripCityStats["일본:"+prefecture]?.visits.some(v => v.legacyCheck)}
          onMark={onToggleVisited && ((id, options) => {
            // 예정 기록이 있으면 기존 기록을 보존하고 별도 방문을 추가한다.
            if (options.markOnly && getCityVisits(visitedCityMeta[id]).length) {
              choose("일본", id);
              openVisitEditor({ id });
            } else onToggleVisited(id, options);
          })}
          onPick={name=>choose(name?"일본":null,name?"일본:"+name:null)}/>
      ) : view === "스티커북" || foreign ? (
        <StampGrid keys={foreign ? overseas : domesticKeys} areas={areas} selected={province} onPick={selectArea}/>
      ) : <>

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink, letterSpacing: -0.3 }}>
            대한민국 여행 지도
          </Text>
          <Text style={{ fontSize: 12, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
            {summary.visited} / {summary.total}개 시/군 ({summary.pct}%)
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          {zoomProv !== "전국" && (
            <TossPressable
              accessibilityLabel="전국 지도로 돌아가기"
              onPress={() => {
                choose(null);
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
            hoverBg="#F4E9D3"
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
      </>}
      {renderSelectionCard(false)}
      {view === "지도" && !foreign && renderRegionCityList()}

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
                  총 {summary.total}개 시/군 중 {summary.visited}곳 방문 ({summary.pct}%), 예정 {summary.planned}곳
                </Text>
              </View>
              {zoomProv !== "전국" && (
                <TossPressable
                  accessibilityLabel="전국 보기"
                  onPress={() => {
                    choose(null);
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
