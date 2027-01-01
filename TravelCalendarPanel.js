import React, { useMemo, useState } from "react";
import { View, Text, Pressable } from "react-native";
import { Strip } from "./TravelArt";
import { theme, cardShadow, CategoryStrip, TossPressable, TossButton, AppIcon as Icon } from "./ui";
import { PageIn, Sheet } from "./motion";
import RegionIcon from "./RegionIcon";
import { artworkFor } from "./regionArtwork";

const { isTripCompleted, visitTripId, isOverseasTrip, formatVisitCityName, layoutCalendarWeek } = require("./model");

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

function MonthCalendarSheet({ year, month, events, todayYmd, onOpenTrip, onInspectVisit }) {
  const cells = useMemo(() => {
    const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const arr = [];
    for (let i = 0; i < firstDow; i++) arr.push(null);
    for (let d = 1; d <= totalDays; d++) arr.push(toYmd(year, month, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [year, month]);

  const dayEventMap = useMemo(() => {
    const map = {};
    for (const ymd of cells) {
      if (!ymd) continue;
      const hits = events.filter((ev) => ev.start <= ymd && ev.end >= ymd);
      if (hits.length) map[ymd] = hits;
    }
    return map;
  }, [cells, events]);

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: 15,
        paddingVertical: 18,
        paddingHorizontal: 14,
        gap: 14,
        ...cardShadow,
      }}
    >
      {/* 달력 장 헤더 */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 18, fontWeight: "800", color: theme.ink, letterSpacing: -0.4, fontVariant: ["tabular-nums"] }}>
          {year}년 {month + 1}월
        </Text>
        <View
          style={{
            paddingHorizontal: 9,
            paddingVertical: 4,
            borderRadius: 99,
            backgroundColor: theme.inputBg,
          }}
        >
          <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
            여행 {events.length}건
          </Text>
        </View>
      </View>

      {/* 요일 헤더 */}
      <View style={{ flexDirection: "row" }}>
        {WEEKDAYS.map((w, idx) => (
          <View key={w} style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                color: idx === 0 ? "#B74135" : idx === 6 ? "#28768A" : theme.gray,
              }}
            >
              {w}
            </Text>
          </View>
        ))}
      </View>

      {/* 월간 날짜 그리드 (여러 날 여행은 주간 연속 막대로 표시해 이름이 잘리지 않게 한다) */}
      <View style={{ gap: 6 }}>
        {Array.from({ length: cells.length / 7 }, (_, wi) => {
          const week = cells.slice(wi * 7, wi * 7 + 7);
          const lanes = layoutCalendarWeek(week, events);
          const visibleLanes = lanes.slice(0, 3);
          const hiddenCount = lanes.length - visibleLanes.length;
          return (
            <View key={wi} style={{ gap: 3 }}>
              <View style={{ flexDirection: "row" }}>
                {week.map((ymd, di) => {
                  if (!ymd) return <View key={di} style={{ flex: 1, minHeight: 28 }} />;
                  const dayNum = Number(ymd.slice(8, 10));
                  const hits = dayEventMap[ymd] || [];
                  const isToday = ymd === todayYmd;
                  return (
                    <Pressable
                      key={ymd}
                      disabled={!hits.length}
                      onPress={() => {
                        const first = hits[0];
                        if (!first) return;
                        if (first.kind === "trip" && first.trip) onOpenTrip?.(first.trip);
                        else onInspectVisit?.(first);
                      }}
                      style={{
                        flex: 1,
                        minHeight: 28,
                        borderRadius: 8,
                        paddingVertical: 3,
                        alignItems: "center",
                        justifyContent: "center",
                        backgroundColor: hits.length ? "#FFF6DF" : "transparent",
                        marginHorizontal: 1,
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
                            fontSize: 11.5,
                            fontWeight: isToday || hits.length ? "700" : "500",
                            color: isToday
                              ? "#FFFFFF"
                              : di === 0
                                ? "#B74135"
                                : di === 6
                                  ? "#28768A"
                                  : theme.ink,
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
              {visibleLanes.map((lane, li) => {
                const slots = [];
                let cursor = 0;
                for (const seg of lane) {
                  if (seg.startCol > cursor) {
                    slots.push(<View key={`gap-${li}-${cursor}`} style={{ flex: seg.startCol - cursor }} />);
                  }
                  const ev = seg.event;
                  const singleDay = seg.span === 1;
                  const compactName = singleDay && Array.from(ev.name).length >= 4;
                  slots.push(
                    <Pressable
                      key={`${ev.id}-${li}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${ev.name} 기록 보기`}
                      onPress={() => {
                        if (ev.kind === "trip" && ev.trip) onOpenTrip?.(ev.trip);
                        else onInspectVisit?.(ev);
                      }}
                      style={{
                        flex: seg.span,
                        minWidth: 0,
                        paddingHorizontal: 1,
                      }}
                    >
                      <View
                        style={{
                          width: "100%",
                          minHeight: 19,
                          justifyContent: "center",
                          paddingHorizontal: singleDay ? 2 : 6,
                          paddingVertical: 2,
                          borderTopLeftRadius: seg.continuesLeft ? 2 : 6,
                          borderBottomLeftRadius: seg.continuesLeft ? 2 : 6,
                          borderTopRightRadius: seg.continuesRight ? 2 : 6,
                          borderBottomRightRadius: seg.continuesRight ? 2 : 6,
                          backgroundColor: ev.bg,
                        }}
                      >
                        <Text
                          numberOfLines={singleDay ? 2 : 1}
                          style={{
                            fontSize: compactName ? 8.5 : 10,
                            lineHeight: compactName ? 10.5 : 13,
                            letterSpacing: singleDay ? -0.4 : -0.2,
                            fontWeight: "700",
                            color: ev.textColor,
                            textAlign: "center",
                          }}
                        >
                          {ev.name}
                        </Text>
                      </View>
                    </Pressable>
                  );
                  cursor = seg.endCol + 1;
                }
                if (cursor < 7) {
                  slots.push(<View key={`tail-${li}-${cursor}`} style={{ flex: 7 - cursor }} />);
                }
                return (
                  <View key={`lane-${li}`} style={{ flexDirection: "row", alignItems: "stretch" }}>
                    {slots}
                  </View>
                );
              })}
              {hiddenCount > 0 && (
                <Text style={{ fontSize: 9.5, fontWeight: "700", color: theme.gray, textAlign: "right", paddingRight: 4 }}>
                  +{hiddenCount}건 더 있음
                </Text>
              )}
            </View>
          );
        })}
      </View>

      {/* 이 달의 여행 요약 리스트 */}
      <View
        style={{
          borderTopWidth: 1,
          borderColor: theme.line,
          paddingTop: 6,
        }}
      >
        {events.map((ev, idx) => (
          <TossPressable
            key={ev.id}
            accessibilityLabel={`${ev.name} 기록 보기`}
            onPress={() => {
              if (ev.kind === "trip" && ev.trip) onOpenTrip?.(ev.trip);
              else onInspectVisit?.(ev);
            }}
            hoverBg="#FFF6DB"
            pressBg="#F9EED7"
            scaleTo={0.98}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 11,
              paddingVertical: 10,
              paddingHorizontal: 4,
              borderBottomWidth: idx === events.length - 1 ? 0 : 1,
              borderColor: theme.line,
            }}
          >
            <RegionIcon
              trip={ev.trip || { name: ev.name, province: ev.province, scope: ev.scope || "domestic" }}
              size={38}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
                <Text
                  numberOfLines={2}
                  style={{ fontSize: 14.5, fontWeight: "700", color: theme.ink, letterSpacing: -0.3, flexShrink: 1 }}
                >
                  {ev.name}
                </Text>
                {!!ev.statusLabel && (
                  <View
                    style={{
                      backgroundColor: ev.bg,
                      paddingHorizontal: 6,
                      paddingVertical: 2,
                      borderRadius: 5,
                    }}
                  >
                    <Text style={{ fontSize: 10, fontWeight: "700", color: ev.textColor }}>
                      {ev.statusLabel}
                    </Text>
                  </View>
                )}
              </View>
              {!!ev.subtitle && (
                <Text numberOfLines={2} style={{ fontSize: 12, color: theme.inkSub }}>
                  {ev.subtitle}
                </Text>
              )}
            </View>
            <View style={{ alignItems: "flex-end", gap: 2 }}>
              <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
                {formatRange(ev.start, ev.end)}
              </Text>
              <Icon name="chevron-right" size={14} color="#998167" />
            </View>
          </TossPressable>
        ))}
      </View>
    </View>
  );
}

export default function TravelCalendarPanel({
  trips = [],
  visitedCityMeta = {},
  onOpenTrip,
  onOpenVisit,
  onOpenFootprints,
  onVisitPhotos,
}) {
  const todayYmd = useMemo(() => {
    const now = new Date();
    return toYmd(now.getFullYear(), now.getMonth(), now.getDate());
  }, []);

  const events = useMemo(() => {
    const list = [];

    for (const t of trips) {
      const start = String(t.basic?.travelDate || "").trim();
      if (!parseYmd(start)) continue;
      const dayCount = Math.max(1, t.days?.length || 1);
      const end = addDaysYmd(start, dayCount - 1) || start;
      const isCompleted = isTripCompleted(t);
      const itemCount = (t.days || []).reduce((n, d) => n + (d.items?.length || 0), 0);
      const regionColor = artworkFor(t)?.color || "#29736E";
      list.push({
        id: `trip-${t.id}`,
        kind: "trip",
        trip: t,
        name: t.name,
        province: t.province,
        start,
        end,
        subtitle: [t.province, dayCount === 1 ? "당일치기" : `${dayCount - 1}박 ${dayCount}일`, `일정 ${itemCount}곳`]
          .filter(Boolean)
          .join(" / "),
        statusLabel: isCompleted ? "다녀왔어요" : "예정",
        bg: `${regionColor}1A`,
        textColor: regionColor,
      });
    }

    // 사진을 담으려고 여행으로 만든 기록은 위에서 이미 보여 준다.
    const tripIds = new Set(trips.map((t) => t.id));
    if (visitedCityMeta && typeof visitedCityMeta === "object") {
      for (const [cityId, entry] of Object.entries(visitedCityMeta)) {
        if (!entry || typeof entry !== "object") continue;
        const [province = "", rawCity = ""] = String(cityId).split(":");
        const name = formatVisitCityName(rawCity, province);
        const scope = isOverseasTrip({ province }) ? "overseas" : "domestic";
        const visits = Array.isArray(entry.visits)
          ? entry.visits
          : entry.date
            ? [{ id: "legacy-v1", date: entry.date, endDate: entry.endDate || "", note: entry.note || "" }]
            : [];
        for (const v of visits) {
          const start = String(v?.date || "").trim();
          if (!parseYmd(start) || tripIds.has(visitTripId(cityId, v))) continue;
          const rawEnd = String(v?.endDate || "").trim();
          const end = parseYmd(rawEnd) && rawEnd > start ? rawEnd : start;
          const diff = diffDaysYmd(start, end);
          const duration = diff > 0 ? `${diff}박 ${diff + 1}일` : "당일치기";
          const note = String(v?.note || "").trim();
          const spots = Array.isArray(v?.spots)
            ? v.spots.map((s) => String(s || "").trim()).filter(Boolean)
            : [];
          const regionColor = artworkFor({ name, province, scope })?.color || "#195951";
          list.push({
            id: `visit-${cityId}-${v.id || start}`,
            kind: "visit",
            record: v,
            cityId,
            name,
            province,
            scope,
            start,
            end,
            duration,
            spots,
            note,
            subtitle: [province, duration, spots.length ? spots.join(", ") : note]
              .filter(Boolean)
              .join(" / "),
            statusLabel: end < todayYmd ? "다녀왔어요" : start > todayYmd ? "예정" : "여행 중",
            bg: `${regionColor}1A`,
            textColor: regionColor,
          });
        }
      }
    }

    return list.sort((a, b) => b.start.localeCompare(a.start));
  }, [trips, visitedCityMeta, todayYmd]);

  // 여행이 있는 달(YYYY-MM)만 추출해 최신순으로 달력 장 생성
  const monthSheets = useMemo(() => {
    const map = new Map();
    for (const ev of events) {
      const ps = parseYmd(ev.start);
      const pe = parseYmd(ev.end);
      if (!ps || !pe) continue;
      let y = ps.y;
      let m = ps.m;
      let guard = 0;
      while ((y < pe.y || (y === pe.y && m <= pe.m)) && guard++ < 24) {
        const key = `${y}-${String(m + 1).padStart(2, "0")}`;
        if (!map.has(key)) map.set(key, { key, year: y, month: m, events: [] });
        const bucket = map.get(key);
        if (!bucket.events.some((x) => x.id === ev.id)) bucket.events.push(ev);
        m += 1;
        if (m > 11) {
          m = 0;
          y += 1;
        }
      }
    }
    return [...map.values()].sort((a, b) => b.key.localeCompare(a.key));
  }, [events]);

  const yearOptions = useMemo(() => {
    const set = new Set(monthSheets.map((s) => s.year));
    return [...set].sort((a, b) => b - a);
  }, [monthSheets]);

  const [selectedYear, setSelectedYear] = useState("전체");
  const [activeVisit, setActiveVisit] = useState(null);
  const activeYear = selectedYear === "전체" || yearOptions.includes(selectedYear) ? selectedYear : "전체";
  const visibleSheets = useMemo(
    () => (activeYear === "전체" ? monthSheets : monthSheets.filter((s) => s.year === activeYear)),
    [monthSheets, activeYear],
  );

  return (
    <View style={{ flex: 1, minWidth: 0, gap: 18 }}>
      <Strip title="여행 캘린더" code="CALENDAR" icon="calendar" />
      {events.length > 0 && <Text style={{fontSize:14,fontWeight:"700",color:theme.inkSub}}>여행과 방문 기록 {events.length}건</Text>}
      {/* 연도 필터 칩 */}
      {yearOptions.length > 1 && (
        <CategoryStrip gap={6} prevLabel="이전 연도" nextLabel="다음 연도">
          <Pressable
            accessibilityRole="button"
            onPress={() => setSelectedYear("전체")}
            style={{
              paddingHorizontal: 13,
              paddingVertical: 7,
              borderRadius: 10,
              backgroundColor: activeYear === "전체" ? theme.greenSoft : theme.surface,
            }}
          >
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: "700",
                color: activeYear === "전체" ? theme.greenDark : theme.inkSub,
              }}
            >
              전체
            </Text>
          </Pressable>
          {yearOptions.map((yr) => {
            const active = activeYear === yr;
            return (
              <Pressable
                key={yr}
                accessibilityRole="button"
                onPress={() => setSelectedYear(yr)}
                style={{
                  paddingHorizontal: 13,
                  paddingVertical: 7,
                  borderRadius: 10,
                  backgroundColor: active ? theme.greenSoft : theme.surface,
                }}
              >
                <Text
                  style={{
                    fontSize: 12.5,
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
        </CategoryStrip>
      )}

      {/* 여행이 있는 달력 장만 최신순으로 표시 */}
      {visibleSheets.length > 0 ? (
        <PageIn trigger={activeYear} skipFirst style={{ gap: 18 }}>
          {visibleSheets.map((sheet) => (
            <MonthCalendarSheet
              key={sheet.key}
              year={sheet.year}
              month={sheet.month}
              events={sheet.events}
              todayYmd={todayYmd}
              onOpenTrip={onOpenTrip}
              onInspectVisit={(ev) => {
                if (onOpenVisit && ev?.cityId && ev?.record) onOpenVisit(ev.cityId, ev.record);
                else setActiveVisit(ev);
              }}
            />
          ))}
        </PageIn>
      ) : (
        <View
          style={{
            backgroundColor: theme.surface,
            borderRadius: 15,
            paddingVertical: 48,
            paddingHorizontal: 20,
            alignItems: "center",
            gap: 10,
            ...cardShadow,
          }}
        >
          <Icon name="calendar" size={28} color={theme.gray} />
          <Text style={{ fontSize: 15.5, fontWeight: "700", color: theme.ink }}>
            아직 달력에 표시할 여행이 없어요
          </Text>
          <Text style={{ fontSize: 13, color: theme.inkSub, textAlign: "center", lineHeight: 20 }}>
            여행 일정이나 발자취에 날짜를 넣으면 여기에 표시돼요.
          </Text>
        </View>
      )}

      {/* 발자취 상세 팝업 (다녀온 곳, 메모 확인) */}
      <Sheet
        visible={!!activeVisit}
        onClose={() => setActiveVisit(null)}
        onDismiss={() => setActiveVisit(null)}
        dismissLabel="방문 기록 닫기"
        containerStyle={{ padding: 20 }}
        panelStyle={{
          width: "100%",
          maxWidth: 420,
          backgroundColor: theme.surface,
          borderRadius: 15,
          padding: 22,
          gap: 16,
          ...cardShadow,
        }}
      >
          {activeVisit && (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12, flex: 1, minWidth: 0 }}>
                  <RegionIcon
                    trip={{ name: activeVisit.name, province: activeVisit.province, scope: activeVisit.scope || "domestic" }}
                    size={46}
                  />
                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <Text numberOfLines={2} style={{ fontSize: 18, fontWeight: "800", color: theme.ink }}>
                      {activeVisit.name}
                    </Text>
                    <Text style={{ fontSize: 12.5, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
                      {[activeVisit.province, formatRange(activeVisit.start, activeVisit.end), activeVisit.duration]
                        .filter(Boolean)
                        .join(" / ")}
                    </Text>
                  </View>
                </View>
                <TossPressable
                  accessibilityLabel="닫기"
                  onPress={() => setActiveVisit(null)}
                  hoverBg={theme.inputBg}
                  style={{ width: 32, height: 32, borderRadius: 99, alignItems: "center", justifyContent: "center" }}
                >
                  <Icon name="x" size={18} color={theme.inkSub} />
                </TossPressable>
              </View>

              <View
                style={{
                  backgroundColor: theme.surfaceTint,
                  borderRadius: 16,
                  padding: 14,
                  gap: 10,
                }}
              >
                <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.inkSub }}>
                  다녀온 곳
                </Text>
                {activeVisit.spots?.length > 0 ? (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {activeVisit.spots.map((sp, i) => (
                      <View
                        key={`${sp}-${i}`}
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          backgroundColor: theme.surface,
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: 10,
                        }}
                      >
                        <Icon name="map-pin" size={13} color={activeVisit.textColor} />
                        <Text style={{ fontSize: 13, fontWeight: "700", color: theme.ink }}>{sp}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={{ fontSize: 13, color: theme.gray }}>
                    다녀온 장소는 발자취 지도에서 추가할 수 있어요.
                  </Text>
                )}
              </View>

              {!!activeVisit.note && (
                <View
                  style={{
                    backgroundColor: theme.surfaceTint,
                    borderRadius: 14,
                    padding: 13,
                    gap: 4,
                  }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: theme.inkSub }}>메모</Text>
                  <Text style={{ fontSize: 13.5, color: theme.ink, lineHeight: 20 }}>{activeVisit.note}</Text>
                </View>
              )}

              {onVisitPhotos && (
                <TossButton solid title="이 날짜에 사진 담기" icon="camera" style={{ minHeight: 48, borderRadius: 14 }}
                  onPress={() => {
                    const { cityId, record } = activeVisit;
                    setActiveVisit(null);
                    onVisitPhotos(cityId, record);
                  }} />
              )}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TossButton
                  small
                  title="닫기"
                  onPress={() => setActiveVisit(null)}
                  style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: theme.inputBg }}
                />
                {onOpenFootprints && (
                  <TossButton
                    small
                    title="발자취 지도에서 수정"
                    icon="map"
                    onPress={() => {
                      const targetCityId = activeVisit.cityId;
                      setActiveVisit(null);
                      onOpenFootprints(targetCityId);
                    }}
                    style={{ flex: 1.5, minHeight: 44, borderRadius: 12 }}
                  />
                )}
              </View>
            </>
          )}
      </Sheet>
    </View>
  );
}
