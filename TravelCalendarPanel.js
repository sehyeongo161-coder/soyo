import React, { useMemo, useState } from "react";
import { View, Text, Pressable, ScrollView } from "react-native";
import { theme, cardShadow, TossPressable, AppIcon as Icon } from "./ui";
import RegionIcon from "./RegionIcon";

const { isOverseasTrip } = require("./model");

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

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

function addDaysYmd(ymd, delta) {
  const p = parseYmd(ymd);
  if (!p) return "";
  const dt = new Date(Date.UTC(p.y, p.m, p.d + delta));
  return toYmd(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
}

function diffDaysYmd(a, b) {
  const pa = parseYmd(a);
  const pb = parseYmd(b);
  if (!pa || !pb) return 0;
  return Math.round((Date.UTC(pb.y, pb.m, pb.d) - Date.UTC(pa.y, pa.m, pa.d)) / 86400000);
}

function formatRange(start, end) {
  if (!start) return "";
  const s = start.replaceAll("-", ".");
  if (end && end > start) {
    const e = end.slice(0, 4) === start.slice(0, 4) ? end.slice(5).replaceAll("-", ".") : end.replaceAll("-", ".");
    return `${s} ~ ${e}`;
  }
  return s;
}

export default function TravelCalendarPanel({
  trips = [],
  visitedCityMeta = {},
  onOpenTrip,
  onOpenFootprints,
}) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      y: now.getFullYear(),
      m: now.getMonth(),
      ymd: toYmd(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, []);

  const events = useMemo(() => {
    const list = [];

    for (const t of trips) {
      const start = String(t.basic?.travelDate || "").trim();
      if (!parseYmd(start)) continue;
      const dayCount = Math.max(1, t.days?.length || 1);
      const end = addDaysYmd(start, dayCount - 1) || start;
      const isCompleted = t.basic?.status === "여행 완료";
      const itemCount = (t.days || []).reduce((n, d) => n + (d.items?.length || 0), 0);
      list.push({
        id: `trip-${t.id}`,
        kind: "trip",
        trip: t,
        name: t.name,
        province: t.province,
        overseas: isOverseasTrip(t),
        start,
        end,
        duration: dayCount === 1 ? "당일치기" : `${dayCount - 1}박 ${dayCount}일`,
        subtitle: [t.province, dayCount === 1 ? "당일치기" : `${dayCount - 1}박 ${dayCount}일`, `일정 ${itemCount}곳`]
          .filter(Boolean)
          .join(" · "),
        statusLabel: isCompleted ? "다녀왔어요" : "예정",
        color: isCompleted ? "#3FA34D" : "#F59E0B",
        bg: isCompleted ? "#EDF7EE" : "#FFF7ED",
        textColor: isCompleted ? "#2A7B37" : "#C05621",
      });
    }

    if (visitedCityMeta && typeof visitedCityMeta === "object") {
      for (const [cityId, entry] of Object.entries(visitedCityMeta)) {
        if (!entry || typeof entry !== "object") continue;
        const [province = "", rawCity = ""] = String(cityId).split(":");
        const name = rawCity.replace(/(시|군)$/, "") || province;
        const visits = Array.isArray(entry.visits)
          ? entry.visits
          : entry.date
            ? [{ id: "legacy-v1", date: entry.date, endDate: entry.endDate || "", note: entry.note || "" }]
            : [];
        for (const v of visits) {
          const start = String(v?.date || "").trim();
          if (!parseYmd(start)) continue;
          const rawEnd = String(v?.endDate || "").trim();
          const end = parseYmd(rawEnd) && rawEnd > start ? rawEnd : start;
          const diff = diffDaysYmd(start, end);
          const duration = diff > 0 ? `${diff}박 ${diff + 1}일` : "당일치기";
          const note = String(v?.note || "").trim();
          list.push({
            id: `visit-${cityId}-${v.id || start}`,
            kind: "visit",
            cityId,
            name,
            province,
            overseas: false,
            start,
            end,
            duration,
            subtitle: [province, duration, note || "발자취 기록"].filter(Boolean).join(" · "),
            statusLabel: "발자취",
            color: "#2A7B37",
            bg: "#EDF7EE",
            textColor: "#2A7B37",
          });
        }
      }
    }

    return list.sort((a, b) => b.start.localeCompare(a.start));
  }, [trips, visitedCityMeta]);

  const [cursor, setCursor] = useState(() => {
    // 기록된 가장 최근 여행 월 또는 오늘 월로 시작
    const latest = events[0]?.start;
    const p = parseYmd(latest);
    if (p && Math.abs(p.y - today.y) <= 1) return { y: p.y, m: p.m };
    return { y: today.y, m: today.m };
  });
  const [selectedYmd, setSelectedYmd] = useState("");

  const yearChoices = useMemo(() => {
    const set = new Set([today.y, today.y - 1, today.y - 2, today.y - 3]);
    for (const ev of events) {
      const y = Number(ev.start.slice(0, 4));
      if (Number.isFinite(y)) set.add(y);
    }
    return [...set].sort((a, b) => b - a);
  }, [events, today.y]);

  const cells = useMemo(() => {
    const firstDow = new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
    const arr = [];
    for (let i = 0; i < firstDow; i++) arr.push(null);
    for (let d = 1; d <= totalDays; d++) arr.push(toYmd(cursor.y, cursor.m, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursor.y, cursor.m]);

  const monthStart = toYmd(cursor.y, cursor.m, 1);
  const monthEnd = toYmd(cursor.y, cursor.m, new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate());

  const monthEvents = useMemo(
    () => events.filter((ev) => ev.start <= monthEnd && ev.end >= monthStart),
    [events, monthStart, monthEnd],
  );

  const dayEventMap = useMemo(() => {
    const map = {};
    for (const ymd of cells) {
      if (!ymd) continue;
      const hits = monthEvents.filter((ev) => ev.start <= ymd && ev.end >= ymd);
      if (hits.length) map[ymd] = hits;
    }
    return map;
  }, [cells, monthEvents]);

  const activeEvents = useMemo(() => {
    if (selectedYmd) return dayEventMap[selectedYmd] || [];
    return monthEvents;
  }, [selectedYmd, dayEventMap, monthEvents]);

  const yearEvents = useMemo(() => {
    const prefix = `${cursor.y}-`;
    return events.filter((ev) => ev.start.startsWith(prefix) || ev.end.startsWith(prefix));
  }, [events, cursor.y]);

  const shiftMonth = (delta) => {
    setSelectedYmd("");
    setCursor((prev) => {
      const dt = new Date(Date.UTC(prev.y, prev.m + delta, 1));
      return { y: dt.getUTCFullYear(), m: dt.getUTCMonth() };
    });
  };

  const jumpToEvent = (ev) => {
    const p = parseYmd(ev.start);
    if (p) {
      setCursor({ y: p.y, m: p.m });
      setSelectedYmd(ev.start);
    }
  };

  const renderEventRow = (ev, idx, arr) => (
    <TossPressable
      key={ev.id}
      accessibilityLabel={`${ev.name} 기록 보기`}
      onPress={() => {
        if (ev.kind === "trip" && ev.trip) onOpenTrip?.(ev.trip);
        else onOpenFootprints?.();
      }}
      hoverBg="#FAFBFC"
      pressBg="#F2F4F6"
      scaleTo={0.99}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 13,
        paddingHorizontal: 6,
        borderBottomWidth: idx === arr.length - 1 ? 0 : 1,
        borderColor: theme.line,
      }}
    >
      <RegionIcon
        trip={ev.trip || { name: ev.name, province: ev.province, scope: "domestic" }}
        size={42}
      />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={1}
            style={{ fontSize: 15, fontWeight: "700", color: theme.ink, letterSpacing: -0.3, flexShrink: 1 }}
          >
            {ev.name}
          </Text>
          <View
            style={{
              backgroundColor: ev.bg,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 5,
            }}
          >
            <Text style={{ fontSize: 10.5, fontWeight: "700", color: ev.textColor }}>
              {ev.statusLabel}
            </Text>
          </View>
        </View>
        <Text numberOfLines={1} style={{ fontSize: 12.5, color: theme.inkSub }}>
          {ev.subtitle}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
          {formatRange(ev.start, ev.end)}
        </Text>
        <Icon name="chevron-right" size={14} color="#B0B8C1" />
      </View>
    </TossPressable>
  );

  return (
    <View style={{ flex: 1, minWidth: 0, gap: 18 }}>
      {/* 헤더 */}
      <View style={{ gap: 4 }}>
        <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.greenDark }}>
          기록된 여행 {events.length}건
        </Text>
        <Text style={{ fontSize: 23, fontWeight: "800", color: theme.ink, letterSpacing: -0.6 }}>
          여행 캘린더
        </Text>
      </View>

      {/* 월간 캘린더 카드 */}
      <View
        style={{
          backgroundColor: theme.surface,
          borderRadius: 24,
          padding: 18,
          gap: 14,
          ...cardShadow,
        }}
      >
        {/* 연도 빠른 이동 */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
          {yearChoices.map((yr) => {
            const active = cursor.y === yr;
            return (
              <Pressable
                key={yr}
                accessibilityRole="button"
                onPress={() => {
                  setSelectedYmd("");
                  setCursor((prev) => ({ y: yr, m: prev.m }));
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
                    fontWeight: "700",
                    color: active ? theme.greenDark : theme.inkSub,
                    fontVariant: ["tabular-nums"],
                  }}
                >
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
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.surfaceTint,
            }}
          >
            <Icon name="chevron-left" size={16} color={theme.ink} />
          </TossPressable>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink, fontVariant: ["tabular-nums"] }}>
              {cursor.y}년 {cursor.m + 1}월
            </Text>
            <Pressable
              onPress={() => {
                setSelectedYmd("");
                setCursor({ y: today.y, m: today.m });
              }}
              style={{
                paddingHorizontal: 9,
                paddingVertical: 4,
                borderRadius: 99,
                backgroundColor: theme.greenSoft,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: theme.greenDark }}>오늘</Text>
            </Pressable>
          </View>

          <TossPressable
            accessibilityLabel="다음 달"
            onPress={() => shiftMonth(1)}
            hoverBg={theme.inputBg}
            style={{
              width: 36,
              height: 36,
              borderRadius: 12,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.surfaceTint,
            }}
          >
            <Icon name="chevron-right" size={16} color={theme.ink} />
          </TossPressable>
        </View>

        {/* 요일 헤더 */}
        <View style={{ flexDirection: "row" }}>
          {WEEKDAYS.map((w, idx) => (
            <View key={w} style={{ flex: 1, alignItems: "center", paddingVertical: 4 }}>
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: "700",
                  color: idx === 0 ? "#E05252" : idx === 6 ? "#3B82F6" : theme.gray,
                }}
              >
                {w}
              </Text>
            </View>
          ))}
        </View>

        {/* 월간 그리드 */}
        <View style={{ gap: 4 }}>
          {Array.from({ length: cells.length / 7 }, (_, wi) => (
            <View key={wi} style={{ flexDirection: "row", gap: 2 }}>
              {cells.slice(wi * 7, wi * 7 + 7).map((ymd, di) => {
                if (!ymd) return <View key={di} style={{ flex: 1, minHeight: 54 }} />;
                const dayNum = Number(ymd.slice(8, 10));
                const hits = dayEventMap[ymd] || [];
                const isSelected = selectedYmd === ymd;
                const isToday = ymd === today.ymd;
                return (
                  <Pressable
                    key={ymd}
                    accessibilityRole="button"
                    accessibilityLabel={`${ymd}${hits.length ? " " + hits.map((h) => h.name).join(", ") : ""}`}
                    onPress={() => setSelectedYmd((cur) => (cur === ymd ? "" : ymd))}
                    style={{
                      flex: 1,
                      minHeight: 54,
                      borderRadius: 11,
                      paddingVertical: 4,
                      paddingHorizontal: 2,
                      alignItems: "center",
                      gap: 3,
                      backgroundColor: isSelected
                        ? theme.greenSoft
                        : hits.length
                          ? "#F9FAFB"
                          : "transparent",
                      borderWidth: isSelected ? 1.5 : 0,
                      borderColor: theme.greenDark,
                    }}
                  >
                    <View
                      style={{
                        width: 22,
                        height: 22,
                        borderRadius: 99,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: isToday ? theme.ink : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: isToday || hits.length ? "700" : "500",
                          color: isToday
                            ? "#FFFFFF"
                            : di === 0
                              ? "#E05252"
                              : di === 6
                                ? "#3B82F6"
                                : theme.ink,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {dayNum}
                      </Text>
                    </View>
                    {hits.slice(0, 2).map((ev) => (
                      <View
                        key={ev.id}
                        style={{
                          width: "100%",
                          paddingHorizontal: 3,
                          paddingVertical: 1.5,
                          borderRadius: 4,
                          backgroundColor: ev.bg,
                        }}
                      >
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 9.5,
                            fontWeight: "700",
                            color: ev.textColor,
                            textAlign: "center",
                          }}
                        >
                          {ev.name}
                        </Text>
                      </View>
                    ))}
                    {hits.length > 2 && (
                      <Text style={{ fontSize: 9, fontWeight: "700", color: theme.gray }}>
                        +{hits.length - 2}
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </View>
          ))}
        </View>

        {/* 범례 */}
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingTop: 2 }}>
          {[
            { label: "다녀온 여행", color: "#3FA34D" },
            { label: "예정된 여행", color: "#F59E0B" },
            { label: "지도 발자취", color: "#2A7B37" },
          ].map((item) => (
            <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View style={{ width: 7, height: 7, borderRadius: 99, backgroundColor: item.color }} />
              <Text style={{ fontSize: 11.5, color: theme.inkSub, fontWeight: "600" }}>{item.label}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* 선택한 월/날짜의 여행 목록 */}
      <View style={{ gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 }}>
          <Text style={{ fontSize: 13.5, fontWeight: "700", color: theme.inkSub }}>
            {selectedYmd
              ? `${selectedYmd.replaceAll("-", ".")} 여행`
              : `${cursor.y}년 ${cursor.m + 1}월 여행`}
          </Text>
          {selectedYmd ? (
            <Pressable onPress={() => setSelectedYmd("")} hitSlop={8}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>이번 달 전체 보기</Text>
            </Pressable>
          ) : (
            <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>
              {activeEvents.length}건
            </Text>
          )}
        </View>

        <View
          style={{
            backgroundColor: theme.surface,
            borderRadius: 22,
            paddingHorizontal: 16,
            paddingVertical: activeEvents.length ? 4 : 24,
            ...cardShadow,
          }}
        >
          {activeEvents.length > 0 ? (
            activeEvents.map((ev, idx, arr) => renderEventRow(ev, idx, arr))
          ) : (
            <View style={{ alignItems: "center", gap: 6 }}>
              <Icon name="calendar" size={22} color={theme.gray} />
              <Text style={{ fontSize: 13, color: theme.inkSub }}>
                {selectedYmd ? "이 날짜에 기록된 여행이 없어요" : `${cursor.m + 1}월에 기록된 여행이 없어요`}
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* 해당 연도 전체 여행 모아보기 */}
      {yearEvents.length > 0 && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 4 }}>
            <Text style={{ fontSize: 13.5, fontWeight: "700", color: theme.inkSub }}>
              {cursor.y}년 전체 여행
            </Text>
            <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>
              {yearEvents.length}건
            </Text>
          </View>
          <View
            style={{
              backgroundColor: theme.surface,
              borderRadius: 22,
              padding: 14,
              flexDirection: "row",
              flexWrap: "wrap",
              gap: 8,
              ...cardShadow,
            }}
          >
            {yearEvents.map((ev) => {
              const m = Number(ev.start.slice(5, 7));
              return (
                <TossPressable
                  key={ev.id + "-yr"}
                  onPress={() => jumpToEvent(ev)}
                  hoverBg={theme.inputBg}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: 10,
                    backgroundColor: ev.bg,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: "800", color: ev.textColor, fontVariant: ["tabular-nums"] }}>
                    {m}월
                  </Text>
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.ink }}>
                    {ev.name}
                  </Text>
                </TossPressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}
