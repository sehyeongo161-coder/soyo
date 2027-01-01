import React, { useEffect, useMemo, useRef, useState } from "react";
import { Animated, View, Text, ScrollView, FlatList, Platform } from "react-native";
import { theme, cardShadow, useWebKeyboardInset, TossPressable, TossButton, Badge, ProgressBar, SegmentedControl, Field, AppIcon as Icon } from "./ui";
import { CategoryBadge } from "./CategoryIcon";
import RegionIcon from "./RegionIcon";
import JapanPicker from "./JapanPicker";
import { TravelPass, Suitcase, display, Strip } from "./TravelArt";
import FloatingTabs from "./FloatingTabs";
import { MotionPop, PageIn, Sheet, TabIndicator, TIME, ease, reducedMotion, webTransition } from "./motion";
import KoreaCityMap from "./KoreaCityMap";
import TravelCalendarPanel from "./TravelCalendarPanel";

const { areaLabel, japanDestination, matchesJapan } = require("./japan");

function matchesTripArea(trip, query) {
  const destination = japanDestination(trip);
  return destination && matchesJapan(destination, query);
}

const web = Platform.OS === "web";

function SlidingTabTrack({ options, value, onChange, containerStyle, pillRadius = 9, gap = 2, itemStyle, renderLabel, role = "tab" }) {
  const [spots, setSpots] = useState({});
  const spot = spots[value];

  return (
    <View style={containerStyle}>
      <View style={{ flexDirection: "row", gap, position: "relative" }}>
        {spot && (
          <TabIndicator
            x={spot.x}
            width={spot.width}
            style={{ top: 0, bottom: 0, left: 0, borderRadius: pillRadius, backgroundColor: theme.gold }}
          />
        )}
        {options.map((opt) => {
          const id = typeof opt === "string" ? opt : opt.id;
          const active = value === id;
          return (
            <View
              key={id}
              onLayout={(e) => {
                const { x, width } = e.nativeEvent.layout;
                setSpots((old) =>
                  old[id]?.x === x && old[id]?.width === width ? old : { ...old, [id]: { x, width } },
                );
              }}
            >
              <TossPressable
                accessibilityRole={role}
                accessibilityState={{ selected: active }}
                scaleTo={0.97}
                onPress={() => onChange(id)}
                style={[
                  itemStyle,
                  {
                    borderRadius: pillRadius,
                    backgroundColor: !spot && active ? theme.gold : "transparent",
                  },
                ]}
              >
                {renderLabel(opt, active)}
              </TossPressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

function WebChevronToggle({ open, size = 18, color = theme.inkSub }) {
  return (
    <View
      style={[
        { transform: [{ rotate: open ? "180deg" : "0deg" }] },
        webTransition("transform", TIME.press),
      ]}
    >
      <Icon name="chevron-down" size={size} color={color} />
    </View>
  );
}

function NativeChevronToggle({ open, size = 18, color = theme.inkSub }) {
  const [rot] = useState(() => new Animated.Value(open ? 1 : 0));
  useEffect(() => {
    const toValue = open ? 1 : 0;
    if (reducedMotion()) {
      rot.setValue(toValue);
      return;
    }
    const motion = Animated.timing(rot, { toValue, duration: TIME.press, easing: ease, useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [open, rot]);

  return (
    <Animated.View
      style={{
        transform: [{ rotate: rot.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "180deg"] }) }],
      }}
    >
      <Icon name="chevron-down" size={size} color={color} />
    </Animated.View>
  );
}

const ChevronToggle = web ? WebChevronToggle : NativeChevronToggle;

const { DOMESTIC_TRANSPORTS, resolveTripMunicipality, formatVisitCityName, visitTripId, isVisitTrip, offset, isTripCompleted, total, municipalityOptions, filterMunicipalities, changeTripRegion, changeTripMunicipality, OVERSEAS_AREAS, isOverseasTrip, tripCurrency, krwToForeign, formatForeignMoney, formatRateLabel } = require("./model");

const { footprintIndex, regionGroupOf } = require("./footprints");
const money = (n) => Number(n || 0).toLocaleString("ko-KR") + "원";
const muted = { fontSize: 13, color: theme.inkSub, lineHeight: 20 };
const box = {
  backgroundColor: theme.surface,
  borderRadius: 15,
  padding: 22,
  gap: 16,
  ...cardShadow,
};
const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
};
const title = { fontSize: 18, fontWeight: "800", color: theme.ink, letterSpacing: -0.4 };

function tripMetrics(t) {
  const days = t.days || [];
  const itemCount = days.reduce((n, d) => n + (d.items?.length || 0), 0);
  const doneItems = days.reduce(
    (n, d) => n + (d.items || []).filter((x) => x.completed).length,
    0,
  );
  const checkTotal = (t.checklist || []).length;
  const checkDone = (t.checklist || []).filter((x) => x.checked).length;
  const spent = total(t);
  const budget = Number(t.basic?.budget || 0);
  const delta = offset(t.basic?.travelDate || "");
  const isCompleted = isTripCompleted(t);
  const isOngoing = !isCompleted && delta !== null && delta <= 0 && -delta < days.length;
  const dayIndex = isOngoing ? Math.min(days.length - 1, Math.max(0, -delta)) : 0;
  const targetItems = days[dayIndex]?.items || [];
  const nextItem = targetItems.find((x) => !x.completed) || targetItems[0] || null;
  const nextPlace = nextItem?.place || "";
  const nextTime = nextItem?.time || "";
  const duration =
    days.length <= 1 ? "당일치기" : days.length - 1 + "박 " + days.length + "일";

  let ddayLabel = "날짜 미정";
  let ddayTone = "neutral";
  if (isCompleted) {
    ddayLabel = "다녀왔어요";
    ddayTone = "neutral";
  } else if (isOngoing) {
    ddayLabel = 1 - delta + "일차 여행 중";
    ddayTone = "green";
  } else if (delta === 0) {
    ddayLabel = "오늘 출발";
    ddayTone = "warn";
  } else if (delta !== null && delta > 0) {
    ddayLabel = "D-" + delta;
    ddayTone = delta <= 14 ? "warn" : "green";
  } else if (t.basic?.travelDate) {
    ddayLabel = t.basic.travelDate;
    ddayTone = "neutral";
  }

  return {
    itemCount,
    doneItems,
    checkTotal,
    checkDone,
    spent,
    budget,
    delta,
    isCompleted,
    isOngoing,
    nextPlace,
    nextTime,
    duration,
    ddayLabel,
    ddayTone,
  };
}

function sortTripsForHome(trips) {
  const rank = (t) => {
    const m = tripMetrics(t);
    if (m.isOngoing) return [0, m.delta ?? 0];
    if (!m.isCompleted && m.delta !== null && m.delta >= 0) return [1, m.delta];
    if (!m.isCompleted) return [2, t.basic?.status === "확정" ? 0 : 1];
    return [3, -(m.delta ?? 0)];
  };
  return [...trips].sort((a, b) => {
    const [ra, da] = rank(a);
    const [rb, db] = rank(b);
    if (ra !== rb) return ra - rb;
    return da - db;
  });
}

// 여백까지 줄에 넣어 커서를 올리거나 누를 때 카드 끝까지 색이 찬다. 모서리는 카드 테두리 안쪽에 맞춘다.
const tripRowStyle = (first, last) => ({
  flexDirection: "row",
  alignItems: "center",
  gap: 13,
  minHeight: 74 + (first ? 4 : 0) + (last ? 4 : 0),
  paddingTop: first ? 18 : 14,
  paddingBottom: last ? 18 : 14,
  paddingHorizontal: 22,
  borderTopLeftRadius: first ? 12 : 0,
  borderTopRightRadius: first ? 12 : 0,
  borderBottomLeftRadius: last ? 12 : 0,
  borderBottomRightRadius: last ? 12 : 0,
});
const rowDivider = { position: "absolute", left: 16, right: 16, bottom: 0, height: 1, backgroundColor: theme.line };

function MinimalTripRow({ trip, onPress, first, last, featured = false }) {
  const m = tripMetrics(trip);
  const overseas = isOverseasTrip(trip);
  const detail = [areaLabel(trip), m.duration, `일정 ${m.itemCount}곳`].filter(Boolean).join(" / ");
  const dateHint = trip.basic?.travelDate ? trip.basic.travelDate.replaceAll("-", ".") : "";
  const isSoon = m.isOngoing || (m.delta !== null && m.delta >= 0 && !m.isCompleted);
  return (
    <TossPressable
      accessibilityLabel={trip.name + " 여행 열기" + (featured ? ", 대표 여행" : "")}
      onPress={onPress}
      hoverBg="#FFF6DB"
      pressBg="#F9EED7"
      scaleTo={1}
      style={tripRowStyle(first, last)}
    >
      {!last && <View style={rowDivider} />}
      <RegionIcon trip={trip} size={48} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={2}
            style={{
              fontSize: 15.5,
              fontWeight: "700",
              color: theme.ink,
              letterSpacing: -0.3,
              flexShrink: 1,
            }}
          >
            {trip.name}
          </Text>
          {featured && <Icon name="star" size={15} color={theme.greenDark}/>}
          {overseas && (
            <View
              style={{
                backgroundColor: "#DDF1F3",
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 5,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#275B69" }}>해외</Text>
            </View>
          )}
        </View>
        <Text numberOfLines={2} style={{ fontSize: 12.5, color: theme.inkSub, lineHeight: 18 }}>
          {detail}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 3, maxWidth: 112 }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12.5,
            fontWeight: "700",
            color: isSoon ? theme.greenDark : theme.gray,
            fontVariant: ["tabular-nums"],
          }}
        >
          {m.ddayLabel}
        </Text>
        {!!dateHint && (
          <Text
            numberOfLines={1}
            style={{ fontSize: 11, color: theme.gray, fontVariant: ["tabular-nums"] }}
          >
            {dateHint}
          </Text>
        )}
      </View>
    </TossPressable>
  );
}

function visitRows(areas) {
  return Object.entries(areas).flatMap(([province, stats]) => stats.visits.map(visit => {
    const { city, cityId, spots = [], note = "", planned = false } = visit;
    const date = typeof visit.date === "string" ? visit.date : "";
    const endDate = typeof visit.endDate === "string" ? visit.endDate : "";
    const nights = date && endDate > date ? diffDaysYmd(date, endDate) : 0;
    return {
      isMapVisit: true,
      id: visit.legacyCheck ? "check-" + cityId : visitTripId(cityId, visit),
      record: visit,
      legacyCheck: !!visit.legacyCheck,
      cityId, province, date, endDate, spots, note: typeof note === "string" ? note : "", planned: !!planned,
      scope: isOverseasTrip({ province }) ? "overseas" : "domestic",
      name: formatVisitCityName(city, province),
      duration: !date ? "" : nights ? `${nights}박 ${nights + 1}일` : "당일치기",
    };
  }));
}

function MapVisitRow({ visit, onPress, first, last }) {
  const spotPreview = Array.isArray(visit.spots) && visit.spots.length ? visit.spots.join(", ") : "";
  const detail = [visit.province, visit.duration, spotPreview || visit.note]
    .filter(Boolean)
    .join(" / ");
  // 기간은 detail에 있으므로, 좁은 화면에서 이름이 잘리지 않게 시작일만 보여 준다.
  const dateHint = String(visit.date || "").replaceAll("-", ".") || "날짜 미기록";
  return (
    <TossPressable
      accessibilityLabel={`${visit.name} 여행 기록 보기`}
      onPress={onPress}
      hoverBg="#FFF6DB"
      pressBg="#F9EED7"
      scaleTo={1}
      style={tripRowStyle(first, last)}
    >
      {!last && <View style={rowDivider} />}
      <RegionIcon trip={{ name: visit.name, province: visit.province, scope: visit.scope || "domestic" }} size={48} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={2}
            style={{
              fontSize: 15.5,
              fontWeight: "700",
              color: theme.ink,
              letterSpacing: -0.3,
              flexShrink: 1,
            }}
          >
            {visit.name}
          </Text>
          {visit.scope === "overseas" && (
            <View
              style={{
                backgroundColor: "#DDF1F3",
                paddingHorizontal: 6,
                paddingVertical: 2,
                borderRadius: 5,
              }}
            >
              <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#275B69" }}>해외</Text>
            </View>
          )}
        </View>
        {!!detail && (
          <Text numberOfLines={2} style={{ fontSize: 12.5, color: theme.inkSub, lineHeight: 18 }}>
            {detail}
          </Text>
        )}
      </View>
      <View style={{ alignItems: "flex-end", gap: 3, maxWidth: 124 }}>
        <Text
          numberOfLines={1}
          style={{
            fontSize: 12.5,
            fontWeight: "700",
            color: theme.gray,
            fontVariant: ["tabular-nums"],
          }}
        >
          다녀왔어요
        </Text>
        <Text
          numberOfLines={1}
          style={{ fontSize: 11, color: theme.gray, fontVariant: ["tabular-nums"] }}
        >
          {dateHint}
        </Text>
      </View>
    </TossPressable>
  );
}

const PREVIEW_LIMIT = 8;

function FeaturedTripPicker({ trips, visits = [], featuredTripId, visible, onClose, onPick, onPickVisit, wide }) {
  const [search, setSearch] = useState("");
  const keyboardInset = useWebKeyboardInset(visible && !wide);
  const items = useMemo(() => {
    if (!visible) return [];
    const base = sortTripsForHome(trips).map(trip => ({ kind: "trip", id: trip.id, trip }));
    const tripIds = new Set(trips.map(t => t.id));
    const extras = visits
      .filter(v => !tripIds.has(v.id))
      .sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")))
      .map(visit => ({ kind: "visit", id: visit.id, visit }));
    return [...base, ...extras];
  }, [visible, trips, visits]);
  const q = search.trim().toLowerCase();
  const matches = q ? items.filter(entry => {
    if (entry.kind === "trip") {
      const t = entry.trip;
      return [t.name, t.province, t.municipality, t.basic?.travelDate].some(value => value?.toLowerCase().includes(q)) || matchesTripArea(t, q);
    }
    const v = entry.visit;
    return [v.name, v.province, v.date, v.note, ...(v.spots || [])].some(value => String(value || "").toLowerCase().includes(q));
  }) : items;
  const close = () => {
    setSearch("");
    onClose();
  };
  const choose = entry => {
    if (entry.kind === "visit") onPickVisit?.(entry.visit);
    else onPick(entry.trip.id);
    close();
  };
  return (
    <Sheet visible={visible} bottom={!wide} onClose={close} onDismiss={close}
      dismissLabel="대표 여행 선택창 닫기" keyboard={Platform.OS === "ios" ? "padding" : "height"}
      containerStyle={{ paddingBottom: keyboardInset }}
      panelStyle={{
        backgroundColor: theme.surface, width: "100%", maxWidth: 500, maxHeight: "90%",
        paddingHorizontal: 18, paddingTop: 16, paddingBottom: wide ? 18 : 28, gap: 10,
        borderRadius: wide ? 20 : 0, borderTopLeftRadius: 20, borderTopRightRadius: 20,
      }}>
      {visible && <>
        <View style={row}>
          <Text accessibilityRole="header" style={{ ...display, fontSize: 23, paddingTop: 4 }}>대표 여행 설정</Text>
          <TossPressable accessibilityLabel="대표 여행 설정 닫기" onPress={close}
            style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Icon name="close" size={23} color={theme.ink}/>
          </TossPressable>
        </View>
        {!keyboardInset && <Text style={muted}>선택한 여행이 두 사람의 홈에 표시돼요.</Text>}
        <Field icon="search" accessibilityLabel="대표 여행 검색" value={search} onChangeText={setSearch}
          placeholder="여행지, 지역으로 찾기" autoCorrect={false}
          onClear={() => setSearch("")} clearLabel="대표 여행 검색 지우기" />
        <FlatList data={matches} keyExtractor={item => item.id} extraData={featuredTripId} key={q ? "filtered" : "all"}
          keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }}
          ListEmptyComponent={<Text style={{ ...muted, paddingVertical: 24, textAlign: "center" }}>검색한 여행이 없어요.</Text>}
          renderItem={({ item: entry }) => {
            const isVisit = entry.kind === "visit";
            const active = entry.id === featuredTripId;
            const iconTrip = isVisit
              ? { name: entry.visit.name, province: entry.visit.province, scope: entry.visit.scope || "domestic" }
              : entry.trip;
            const name = isVisit ? entry.visit.name : entry.trip.name;
            const detail = isVisit
              ? [entry.visit.province, entry.visit.date || "날짜 미기록", entry.visit.duration].filter(Boolean).join(" / ")
              : [areaLabel(entry.trip), entry.trip.basic?.travelDate || "날짜 미정", tripMetrics(entry.trip).duration].filter(Boolean).join(" / ");
            return <TossPressable accessibilityRole="radio" accessibilityLabel={name + " " + detail}
              accessibilityState={{ checked: active }} onPress={() => choose(entry)} hoverBg={theme.bg}
              style={{ ...row, gap: 10, minHeight: 68, paddingHorizontal: 10, paddingVertical: 9,
                borderRadius: 12, backgroundColor: active ? theme.sky : "transparent" }}>
              <RegionIcon trip={iconTrip} size={42}/>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text numberOfLines={2} style={{ fontSize: 16, fontWeight: "800", color: theme.ink }}>{name}</Text>
                <Text style={{ fontSize: 12, lineHeight: 17, color: theme.inkSub }}>{detail}</Text>
              </View>
              <Icon name={active ? "checkmark-circle" : "ellipse-outline"} color={active ? theme.greenDark : theme.gray} size={22}/>
            </TossPressable>;
          }}/>
      </>}
    </Sheet>
  );
}

export function TripList({ trips, selectedId, featuredTripId, onFeature, onFeatureVisit, onOpenVisit, select, add, width, visitedCities = [], visitedCityMeta = {}, onToggleVisited, onVisitPhotos, photosOnline, homeTab: controlledHomeTab, onHomeTabChange, footprint: controlledFootprint, onFootprintChange, onVisitEditingChange }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [localHomeTab, setLocalHomeTab] = useState("trips");
  const homeTab = controlledHomeTab ?? localHomeTab;
  const setHomeTab = onHomeTabChange || setLocalHomeTab;
  const homeScroll = useRef(null);
  const [scopeTab, setScopeTab] = useState("전체");
  const [query, Q] = useState("");
  const [filter, F] = useState("전체");
  const [localFootprint, setLocalFootprint] = useState({ view: "스티커북", province: null, cityId: null, group: "전국", seq: 0 });
  const footprint = controlledFootprint ?? localFootprint;
  const setFootprint = onFootprintChange || setLocalFootprint;
  const selectedProvince = footprint.province;
  const [showAll, setShowAll] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchInput = useRef(null);
  const switchTab = (tab) => {
    searchInput.current?.blur();
    if (!query.trim()) setSearchOpen(false);
    homeScroll.current?.scrollTo({ y: 0, animated: false });
    setHomeTab(tab);
  };

  const isWide = width >= 1024;
  const isTablet = width >= 768;
  const [suitcaseWidth, setSuitcaseWidth] = useState(0);
  const isOverseas = scopeTab === "해외";

  const records = useMemo(
    () => footprintIndex(trips, visitedCities, visitedCityMeta),
    [trips, visitedCities, visitedCityMeta],
  );

  const focusCityOnMap = (cityId) => {
    if (cityId) {
      const [prov] = String(cityId).split(":");
      if (prov) {
        const foreign = records.overseas.includes(prov);
        setFootprint((prev) => ({
          province: prov,
          cityId,
          group: regionGroupOf(prov),
          view: foreign ? "스티커북" : "지도",
          foreign,
          seq: (prev?.seq || 0) + 1,
        }));
      }
    }
    if (!isWide) switchTab("footprints");
  };

  const scopedTrips = useMemo(
    () =>
      trips.filter(
        (t) => scopeTab === "전체" || (isOverseas ? isOverseasTrip(t) : !isOverseasTrip(t)),
      ),
    [trips, scopeTab, isOverseas],
  );

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sortTripsForHome(
      scopedTrips.filter((t) => {
        if (q && ![t.name, t.province, t.municipality].filter(Boolean).join(" ").toLowerCase().includes(q) && !matchesTripArea(t, q)) return false;
        if (filter === "지난 여행") return isTripCompleted(t);
        if (filter === "떠날 여행") return !isTripCompleted(t);
        return true;
      }),
    );
  }, [scopedTrips, query, filter]);

  // 범위 필터에 맞지 않는 동안만 자동 카드를 보여 주고, 대표 여행은 유지한다.
  const featured = scopedTrips.find(t => t.id === featuredTripId);
  const resumeTrip = useMemo(() => {
    if (featured) return featured;
    const active = sortTripsForHome(scopedTrips.filter((t) => !isTripCompleted(t)));
    return (
      active.find((t) => tripMetrics(t).isOngoing) ||
      active.find((t) => {
        const d = tripMetrics(t).delta;
        return d !== null && d >= 0;
      }) ||
      active.find((t) => t.id === selectedId) ||
      active.find((t) => tripMetrics(t).itemCount > 0) ||
      null
    );
  }, [scopedTrips, selectedId, featured]);

  const resume = resumeTrip ? tripMetrics(resumeTrip) : null;

  const filtering = !!query.trim() || filter !== "전체" || scopeTab !== "전체";
  const closeSearch = () => {
    searchInput.current?.blur();
    Q("");
    setSearchOpen(false);
  };
  const resetFilters = () => {
    closeSearch();
    F("전체");
    setScopeTab("전체");
    setShowAll(false);
  };
  const preview = !showAll && !query.trim() && filter === "전체" && list.length > PREVIEW_LIMIT;

  // 시간 흐름 기반 타임라인 그룹핑 (다가오는 / 날짜 미정 / 다녀온 여행 기록)
  const allVisitRows = useMemo(() => visitRows(records.areas), [records]);
  const mapVisits = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allVisitRows.filter((v) => {
      if (filter === "지난 여행" && v.planned) return false;
      if (filter === "떠날 여행" && !v.planned) return false;
      if (scopeTab !== "전체" && records.overseas.includes(v.province) !== isOverseas) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.province.toLowerCase().includes(q) ||
        v.note.toLowerCase().includes(q) ||
        v.spots.some((spot) => spot.toLowerCase().includes(q))
      );
    });
  }, [allVisitRows, records, scopeTab, isOverseas, filter, query]);

  const timeline = useMemo(() => {
    const upcoming = [];
    const undecided = [];
    const completed = [];
    const hidden = new Set();
    for (const [i, t] of list.entries()) {
      if (preview && i >= PREVIEW_LIMIT && !isVisitTrip(t)) hidden.add(t);
      const m = tripMetrics(t);
      if (m.isCompleted) completed.push(t);
      else if (m.isOngoing || (m.delta !== null && m.delta >= 0)) upcoming.push(t);
      else undecided.push(t);
    }
    const plannedVisits = mapVisits.filter((v) => v.planned);
    const completedVisits = mapVisits.filter((v) => !v.planned);
    const mergedUpcoming = [...upcoming, ...plannedVisits].sort((a, b) => {
      const da = a.isMapVisit ? a.date : (a.basic?.travelDate || "");
      const db = b.isMapVisit ? b.date : (b.basic?.travelDate || "");
      return da.localeCompare(db);
    });
    const mergedCompleted = [...completed, ...completedVisits].sort((a, b) => {
      const da = a.isMapVisit ? a.date : (a.basic?.travelDate || "");
      const db = b.isMapVisit ? b.date : (b.basic?.travelDate || "");
      return db.localeCompare(da);
    });
    const groups = [
      { key: "upcoming", title: "떠날 여행", items: mergedUpcoming },
      { key: "undecided", title: "날짜 미정", items: undecided },
      { key: "completed", title: "지난 여행", items: mergedCompleted },
    ].map(g => ({ ...g, total: g.items.length, items: g.items.filter(t => !hidden.has(t)) }))
      .filter(g => g.items.length);
    return { groups, hidden: hidden.size };
  }, [list, mapVisits, preview]);

  const resumeDay1Spots = useMemo(() => {
    if (!resumeTrip) return [];
    const items = resumeTrip.days?.[0]?.items || [];
    return items.slice(0, 4);
  }, [resumeTrip]);

  const switchScope = (next) => {
    setScopeTab(next);
    setShowAll(false);
  };

  const selectedJapanCity = selectedProvince === "일본" ? footprint.cityId?.split(":")[1] : "";
  const addForScope = (province) =>
    add(province, (province ? OVERSEAS_AREAS.includes(province) : isOverseas) ? "overseas" : "domestic",
      province === "일본" && selectedJapanCity !== "일본" ? selectedJapanCity : "");

  const pass = <>
    <View style={{ ...row, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
        {featured && (
          <MotionPop trigger={featuredTripId || ""}>
            <Icon name="star" size={18} color={theme.greenDark}/>
          </MotionPop>
        )}
        <Text style={{ ...title, fontSize: 21 }}>{featured ? "대표 여행" : "다음 여행"}</Text>
      </View>
      <TossPressable accessibilityLabel={featuredTripId ? "대표 여행 변경" : "대표 여행 설정"}
        onPress={() => setPickerOpen(true)} hoverBg={theme.greenSoft}
        style={{ flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center",
          minHeight: 40, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1.5,
          borderColor: theme.ink, backgroundColor: theme.surface }}>
        <Icon name={featuredTripId ? "swap-horizontal" : "star-outline"} size={16} color={theme.greenDark}/>
        <Text style={{ color: theme.greenDark, fontSize: 13, fontWeight: "800" }}>
          {featuredTripId ? "변경" : "대표 여행 설정"}
        </Text>
      </TossPressable>
      {isWide && <TossButton solid small title="새 여행" icon="plus" onPress={() => addForScope(selectedProvince || undefined)}/>}
    </View>
    <PageIn trigger={resumeTrip?.id || "empty"} skipFirst>
      <TravelPass overseas={isOverseas} small={width < 380} trip={resumeTrip} trips={trips} metrics={resume}
        onPress={() => resumeTrip ? select(resumeTrip) : addForScope()}/>
    </PageIn>
  </>;

  const journeysColumn = (
    <View style={{ minWidth: 0, gap: 14 }}>
      <View style={row}>
        <Text style={{...title,fontSize:22}}>여행 목록</Text>
        {isWide&&searchOpen?<TossButton small solid icon="plus" title="새 여행" onPress={()=>addForScope(selectedProvince||undefined)}/>:<Text style={{fontSize:13,color:theme.inkSub,fontWeight:"700"}}>{filter === "전체" ? "전체" : filter} {list.length + mapVisits.length}건</Text>}
      </View>
      {/* PC 전용: 1일차 핵심 일정 미리보기 */}
      {isWide && resumeTrip && resumeDay1Spots.length > 0 && !searchOpen && filter === "전체" && (
        <View style={{ gap: 10 }}>
          <View style={row}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub }}>
              {resumeTrip.name} 1일차 일정 미리보기
            </Text>
            <TossPressable scaleTo={0.96} hitSlop={8} onPress={() => select(resumeTrip)}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>전체 보기</Text>
            </TossPressable>
          </View>
          <View style={{ borderTopWidth: 1, borderColor: theme.line }}>
            {resumeDay1Spots.map((spot, idx) => (
              <TossPressable
                key={spot.id || idx}
                onPress={() => select(resumeTrip)}
                hoverBg="#FFF6DB"
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 11,
                  paddingHorizontal: 4,
                  borderBottomWidth: 1,
                  borderColor: theme.line,
                }}
              >
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 99,
                    backgroundColor: idx === 0 ? theme.green : theme.greenSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: idx === 0 ? "#FFFFFF" : theme.greenDark,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {idx + 1}
                  </Text>
                </View>
                <Text
                  style={{
                    width: 44,
                    fontSize: 12.5,
                    color: theme.gray,
                    fontWeight: "600",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {spot.time || "미정"}
                </Text>
                <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, fontWeight: "600", color: theme.ink }}>
                  {spot.place}
                </Text>
                <Text style={{ fontSize: 12, color: theme.gray }}>{spot.type || ""}</Text>
              </TossPressable>
            ))}
          </View>
        </View>
      )}

      {/* 통합 커맨드 바 (검색 + 국내/해외 세그먼트 + 상태 필터) */}
      <View style={{ gap: 10 }}>
        <View
          style={{
            flexDirection: isTablet ? "row" : "column",
            alignItems: isTablet ? "center" : "stretch",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          {(searchOpen || !!query.trim() || trips.length >= 6) && (
            <PageIn
              trigger={trips.length < 6}
              skipFirst={trips.length >= 6}
              style={isTablet ? { flex: 1, maxWidth: 300 } : undefined}
            >
              <Field
                icon="search"
                value={query}
                onChangeText={Q}
                ref={searchInput}
                autoFocus={trips.length < 6}
                onFocus={() => {
                  if (!searchOpen) homeScroll.current?.scrollTo({ y: 0, animated: false });
                  setSearchOpen(true);
                }}
                autoCorrect={false}
                accessibilityLabel="여행 검색"
                placeholder="여행지, 지역으로 찾기"
                onClear={() => { Q(""); searchInput.current?.focus(); }}
                clearLabel="여행 검색어 지우기"
                right={searchOpen ? (
                  <TossPressable
                    scaleTo={0.92}
                    onPress={closeSearch}
                    accessibilityLabel="검색 닫기"
                    style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }}
                  >
                    <Text style={{ fontSize: 13, color: theme.greenDark, fontWeight: "700" }}>닫기</Text>
                  </TossPressable>
                ) : null}
              />
            </PageIn>
          )}

          <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <SlidingTabTrack
              options={["전체", "국내", "해외"]}
              value={scopeTab}
              onChange={switchScope}
              pillRadius={9}
              gap={2}
              containerStyle={{
                backgroundColor: theme.inputBg,
                borderWidth: 1.4,
                borderColor: theme.ink,
                padding: 3,
                borderRadius: 11,
              }}
              itemStyle={{
                paddingHorizontal: width < 360 ? 5 : width < 415 ? 8 : 12,
                paddingVertical: 9,
              }}
              renderLabel={(scope, active) => (
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: active ? "700" : "600",
                    color: active ? theme.ink : theme.inkSub,
                  }}
                >
                  {scope}
                </Text>
              )}
            />

            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {["전체", "떠날 여행", "지난 여행"].map((st) => {
                const active = filter === st;
                return (
                  <TossPressable
                    key={st}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    scaleTo={0.96}
                    hoverBg={active ? theme.greenSoftHover : "#EFE4CB"}
                    pressBg={active ? theme.greenSoftHover : "#E8D9B8"}
                    onPress={() => F(st)}
                    style={{
                      paddingHorizontal: width < 360 ? 4 : width < 415 ? 6 : 10,
                      paddingVertical: 9,
                      borderRadius: 9,
                      backgroundColor: active ? theme.greenSoft : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: active ? "700" : "600",
                        color: active ? theme.greenDark : theme.inkSub,
                      }}
                    >
                      {st}
                    </Text>
                  </TossPressable>
                );
              })}
              {!searchOpen && !query.trim() && trips.length < 6 && (
                <TossPressable
                  accessibilityLabel="여행 검색 열기"
                  onPress={() => setSearchOpen(true)}
                  hoverBg="#EDDEBD"
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 99,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon name="search" size={16} color={theme.inkSub} />
                </TossPressable>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* 날짜별 여행 기록 (검색 입력 중에는 재애니메이션하지 않도록 범위·필터만 trigger로 쓴다) */}
      <PageIn trigger={`${scopeTab}-${filter}`} skipFirst>
      {timeline.groups.length > 0 ? (
        <View style={{ gap: 20 }}>
          {timeline.groups.map((group) => (
            <View key={group.key} style={{ gap: 8 }}>
              <View style={{ ...row, paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink }}>
                  {group.title}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>
                  {group.total}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: theme.surface,
                  borderRadius: 14,
                  ...cardShadow,
                }}
              >
                {group.items.map((t, idx) =>
                  t.isMapVisit ? (
                    <MapVisitRow
                      key={t.id}
                      visit={t}
                      onPress={() => onOpenVisit ? onOpenVisit(t.cityId, t.record) : focusCityOnMap(t.cityId)}
                      first={idx === 0}
                      last={idx === group.items.length - 1}
                    />
                  ) : (
                    <MinimalTripRow
                      key={t.id}
                      trip={t}
                      featured={t.id === featuredTripId}
                      onPress={() => select(t)}
                      first={idx === 0}
                      last={idx === group.items.length - 1}
                    />
                  ),
                )}
              </View>
            </View>
          ))}

          {timeline.hidden > 0 && (
            <TossPressable
              onPress={() => setShowAll(true)}
              accessibilityLabel="여행 전체 보기"
              style={{
                minHeight: 44,
                justifyContent: "center",
                alignItems: "center",
                borderRadius: 12,
                backgroundColor: theme.inputBg,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: theme.inkSub }}>
                여행 {timeline.hidden}개 더 보기
              </Text>
            </TossPressable>
          )}
        </View>
      ) : (
        <View style={{ paddingVertical: 44, alignItems: "center", gap: 12 }}>
          <Icon name="compass" size={28} color={theme.gray} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>
            {filtering ? "조건에 맞는 여행이 없어요" : "아직 여행이 없어요"}
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: theme.inkSub, textAlign: "center" }}>
            {filtering ? "검색어나 필터를 바꿔 보세요" : "첫 여행을 만들어 일정을 기록해 보세요"}
          </Text>
          {filtering ? <TossButton small title="필터 초기화" onPress={resetFilters} />
            : <TossButton small solid icon="plus" title="첫 여행 만들기" onPress={() => addForScope()} />}
        </View>
      )}
      </PageIn>
    </View>
  );

  const calendarColumn = (
    <TravelCalendarPanel
      trips={trips}
      visitedCityMeta={visitedCityMeta}
      onOpenTrip={select}
      onOpenVisit={onOpenVisit}
      onOpenFootprints={(cityId) => focusCityOnMap(cityId)}
      onVisitPhotos={onVisitPhotos}
    />
  );

  const footprintsColumn = (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: 15,
        padding: isWide ? 18 : 20,
        gap: 18,
        ...cardShadow,
      }}
    >
      <Strip title="발자취" code="FOOTPRINTS" icon="footprints" color={theme.blue}/>
      <KoreaCityMap
        records={records}
        visitedCityMeta={visitedCityMeta}
        selection={footprint}
        onSelection={setFootprint}
        onEditingChange={onVisitEditingChange}
        onToggleVisited={onToggleVisited}
        onVisitPhotos={onVisitPhotos}
        photosOnline={photosOnline}
        onOpenTrip={select}
        onCreateInCity={(prov, city) => add(prov, records.overseas.includes(prov) ? "overseas" : "domestic", city)}
        embedded
        compact={isWide}
      />
    </View>
  );

  return (
    <View style={{ flex: 1, minHeight: 0, backgroundColor: theme.bg }}>
      <ScrollView
        ref={homeScroll}
        style={{ flex: 1, minHeight: 0 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          width: "100%",
          maxWidth: isWide ? 1120 : 720,
          alignSelf: "center",
          paddingHorizontal: isTablet ? 28 : 18,
          paddingTop: 0,
          paddingBottom: isWide ? 64 : 120,
        }}
      >
        {(homeTab === "trips" || (isWide && homeTab !== "calendar")) && !searchOpen && (
          <View style={{ marginHorizontal:isTablet?0:-18,marginBottom:16 }}>
            {isWide ? <View style={{backgroundColor:theme.sky,borderWidth:2,borderColor:theme.ink,
              borderRadius:18,marginTop:22,paddingHorizontal:22,paddingVertical:16,
              flexDirection:"row",alignItems:"center",gap:28}}>
              <View onLayout={e=>setSuitcaseWidth(e.nativeEvent.layout.width)} style={{flex:1,minWidth:0}}>
                {suitcaseWidth > 0 && <Suitcase standalone width={suitcaseWidth}/>}
              </View>
              <View style={{flex:1,minWidth:0,gap:8}}>{pass}</View>
            </View> : <View style={{backgroundColor:theme.sky, borderBottomWidth:2,borderColor:theme.ink,
              ...(isTablet?{borderWidth:2,borderRadius:18,marginTop:22,overflow:"hidden"}:{}),
              alignItems:"center"}}>
              <Suitcase width={Math.min(width-(isTablet?64:0),540)}/>
            </View>}
            {!isWide && <View style={{ marginHorizontal: isTablet ? 8 : 18, marginTop: 12, gap: 6 }}>{pass}</View>}
          </View>
        )}
        {((isWide?homeTab==="calendar":homeTab!=="trips")||searchOpen)&&<View style={{height:18}}/>}
        {isWide ? (
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 28 }}>
            <View style={{ flex: 1, minWidth: 0, gap: 18 }}>
              <SlidingTabTrack
                options={[
                  { id: "trips", label: "여행 목록", icon: "compass" },
                  { id: "calendar", label: "여행 캘린더", icon: "calendar" },
                ]}
                value={homeTab === "calendar" ? "calendar" : "trips"}
                onChange={switchTab}
                pillRadius={10}
                gap={2}
                containerStyle={{
                  alignSelf: "flex-start",
                  backgroundColor: theme.inputBg,
                  borderWidth: 1.4,
                  borderColor: theme.ink,
                  padding: 3,
                  borderRadius: 12,
                }}
                itemStyle={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 14,
                  paddingVertical: 7,
                }}
                renderLabel={(tab, active) => (
                  <>
                    <Icon name={tab.icon} size={14} color={active ? theme.greenDark : theme.inkSub} />
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: active ? "700" : "600",
                        color: active ? theme.ink : theme.inkSub,
                      }}
                    >
                      {tab.label}
                    </Text>
                  </>
                )}
              />
              <PageIn trigger={homeTab === "calendar"} skipFirst>{homeTab === "calendar" ? calendarColumn : journeysColumn}</PageIn>
            </View>
            <View style={{ width: 352, flexShrink: 0 }}>{footprintsColumn}</View>
          </View>
        ) : (
          <PageIn trigger={homeTab} skipFirst>
            {homeTab === "trips" ? journeysColumn : homeTab === "calendar" ? calendarColumn : footprintsColumn}
          </PageIn>
        )}
      </ScrollView>

      <FeaturedTripPicker trips={trips} visits={allVisitRows} featuredTripId={featuredTripId} wide={isWide}
        visible={pickerOpen} onClose={() => setPickerOpen(false)}
        onPick={id => {
          if (id && !scopedTrips.some(t => t.id === id)) switchScope("전체");
          onFeature(id);
        }}
        onPickVisit={visit => {
          if (scopeTab !== "전체" && ((scopeTab === "해외") !== (visit.scope === "overseas"))) switchScope("전체");
          onFeatureVisit?.(visit.cityId, visit.record);
        }}/>
      {!isWide && (
        <FloatingTabs
          tabs={[
            { id: "trips", label: "여행", icon: "compass" },
            { id: "calendar", label: "캘린더", icon: "calendar" },
            { id: "footprints", label: "발자취", icon: "footprints" },
          ]}
          value={homeTab}
          onChange={switchTab}
          onAdd={() => homeTab === "footprints"
            ? add(selectedProvince || undefined, footprint.foreign || OVERSEAS_AREAS.includes(selectedProvince) ? "overseas" : "domestic", selectedJapanCity === "일본" ? "" : selectedJapanCity)
            : addForScope()}
        />
      )}
    </View>
  );
}

export function ExpensePanel({
  trip,
  expenses,
  spent,
  day,
  isPrep = false,
  editBudget,
  editExpense,
  onUpdateExchangeRate,
}) {
  const currency = tripCurrency(trip);
  const [displayMode, setDisplayMode] = useState("KRW");
  const [editingRate, setEditingRate] = useState(false);
  const [rateDraft, setRateDraft] = useState("");
  const [rateLoading, setRateLoading] = useState(false);
  const [rateNotice, setRateNotice] = useState(null);

  const showLocalFirst = !!currency && displayMode === "LOCAL";
  const budget = Number(trip.basic.budget || 0);
  const amount = expenses.reduce((n, x) => n + Number(x.amount), 0);
  const prepAmount = (trip.ledger?.prep || []).reduce((n, x) => n + Number(x.amount), 0);
  const ratio = budget > 0 ? Math.min(1, spent / budget) : 0;
  const overBudget = budget > 0 && spent > budget;

  const fmtPrimary = (krw) => (showLocalFirst ? formatForeignMoney(krwToForeign(krw, currency), currency) : money(krw));
  const fmtSecondary = (krw) => (currency ? (showLocalFirst ? money(krw) : formatForeignMoney(krwToForeign(krw, currency), currency)) : "");

  const fetchLiveRate = async () => {
    if (!currency || !onUpdateExchangeRate || rateLoading) return;
    setRateLoading(true);
    setRateNotice(null);
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/KRW", { signal: AbortSignal.timeout(10000) });
      const json = await res.json();
      const perKrw = Number(json?.rates?.[currency.code]);
      if (!Number.isFinite(perKrw) || perKrw <= 0) throw Error("환율 정보를 읽지 못했어요.");
      const krwPerForeign = 1 / perKrw;
      const cleanRate = krwPerForeign >= 100
        ? Number(krwPerForeign.toFixed(1))
        : krwPerForeign >= 1
          ? Number(krwPerForeign.toFixed(2))
          : Number(krwPerForeign.toFixed(4));
      onUpdateExchangeRate(cleanRate);
      setRateNotice({ text: "최신 환율을 반영했어요" });
    } catch {
      setRateNotice({ error: true, text: "환율을 불러오지 못했어요. 직접 입력해 주세요." });
    } finally {
      setRateLoading(false);
    }
  };

  const saveCustomRate = () => {
    if (!currency || !onUpdateExchangeRate) return;
    const unit = currency.rateUnit || 1;
    const val = Number(String(rateDraft || "").replace(/,/g, "").trim());
    if (!Number.isFinite(val) || val <= 0) {
      setRateNotice({ error: true, text: "올바른 숫자를 입력해 주세요." });
      return;
    }
    onUpdateExchangeRate(val / unit);
    setEditingRate(false);
    setRateNotice({ text: "환율을 저장했어요" });
  };

  return (
    <View style={{ gap: 16 }}>
      <View style={{ ...box, backgroundColor: theme.surface, gap: 14 }}>
        <View style={row}>
          <Text style={{ color: theme.inkSub, fontSize: 13, fontWeight: "700" }}>
            여행 전체 지출
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {currency && (
              <SlidingTabTrack
                options={[
                  { id: "KRW", label: "원화" },
                  { id: "LOCAL", label: currency.code },
                ]}
                value={displayMode}
                onChange={setDisplayMode}
                role="button"
                pillRadius={99}
                gap={0}
                containerStyle={{
                  backgroundColor: theme.inputBg,
                  borderWidth: 1.4,
                  borderColor: theme.ink,
                  padding: 2,
                  borderRadius: 99,
                }}
                itemStyle={{
                  paddingHorizontal: 9,
                  paddingVertical: 4,
                }}
                renderLabel={(opt, active) => (
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: "700",
                      color: active ? theme.ink : theme.inkSub,
                    }}
                  >
                    {opt.label}
                  </Text>
                )}
              />
            )}
            <TossPressable
              onPress={editBudget}
              hoverBg="#D5EEE5"
              style={{
                backgroundColor: "#FFE7A0",
                paddingHorizontal: 11,
                paddingVertical: 6,
                borderRadius: 99,
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#195951" }}>
                예산 수정
              </Text>
            </TossPressable>
          </View>
        </View>

        <View style={{ gap: 4 }}>
          <Text
            style={{
              fontSize: 32,
              fontWeight: "800",
              color: theme.ink,
              letterSpacing: -0.8,
              fontVariant: ["tabular-nums"],
            }}
          >
            {fmtPrimary(spent)}
          </Text>
          {currency && (
            <Text style={{ fontSize: 14, fontWeight: "700", color: theme.greenDark, fontVariant: ["tabular-nums"] }}>
              ≈ {fmtSecondary(spent)}
            </Text>
          )}
        </View>

        {budget > 0 && (
          <View style={{ gap: 8 }}>
            <ProgressBar
              ratio={ratio}
              color={overBudget ? theme.danger : "#195951"}
              trackColor="#F4E9D3"
              height={8}
            />
            <View style={row}>
              <Text
                style={{
                  color: overBudget ? theme.danger : "#195951",
                  fontSize: 13,
                  fontWeight: "700",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {fmtPrimary(Math.abs(budget - spent))} {overBudget ? "초과했어요" : "남았어요"}
              </Text>
              <Text style={{ color: theme.inkSub, fontSize: 12, fontVariant: ["tabular-nums"] }}>
                예산 {fmtPrimary(budget)}
              </Text>
            </View>
          </View>
        )}

        <Text style={{ fontSize: 12, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
          {trip.basic.people}명 기준, 1인당{" "}
          {fmtPrimary(Math.round(spent / Math.max(1, trip.basic.people)))}
          {prepAmount > 0 ? `, 사전 준비 ${fmtPrimary(prepAmount)}` : ""}
        </Text>

        {currency && (
          <View
            style={{
              backgroundColor: theme.surfaceTint,
              borderRadius: 14,
              paddingHorizontal: 13,
              paddingVertical: 10,
              gap: 8,
            }}
          >
            <View style={row}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: theme.inkSub, fontVariant: ["tabular-nums"], flex: 1 }}>
                환율: {formatRateLabel(currency)}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <TossPressable
                  accessibilityRole="button"
                  disabled={rateLoading}
                  scaleTo={0.96}
                  hoverBg="#EFE4CB"
                  pressBg="#E6D8B8"
                  onPress={fetchLiveRate}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: theme.surface,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>
                    {rateLoading ? "불러오는 중" : "최신 환율"}
                  </Text>
                </TossPressable>
                <TossPressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: editingRate }}
                  scaleTo={0.96}
                  hoverBg="#EFE4CB"
                  pressBg="#E6D8B8"
                  onPress={() => {
                    const unit = currency.rateUnit || 1;
                    const currentVal = currency.rate * unit;
                    setRateDraft(String(currentVal >= 100 ? Math.round(currentVal) : Number(currentVal.toFixed(1))));
                    setEditingRate((v) => !v);
                    setRateNotice(null);
                  }}
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 5,
                    borderRadius: 8,
                    backgroundColor: theme.surface,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.inkSub }}>
                    {editingRate ? "닫기" : "직접 입력"}
                  </Text>
                </TossPressable>
              </View>
            </View>
            {editingRate && (
              <PageIn trigger={editingRate}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>
                    {(currency.rateUnit || 1).toLocaleString("ko-KR")} {currency.code} =
                  </Text>
                  <Field
                    small
                    value={rateDraft}
                    onChangeText={setRateDraft}
                    keyboardType="decimal-pad"
                    placeholder="원"
                    boxStyle={{ flex: 1 }}
                    style={{ fontVariant: ["tabular-nums"] }}
                  />
                  <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>원</Text>
                  <TossButton small solid title="저장" onPress={saveCustomRate} style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 9 }} />
                </View>
              </PageIn>
            )}
            {!!rateNotice && (
              <PageIn trigger={rateNotice}>
                <Text accessibilityRole={rateNotice.error ? "alert" : "status"}
                  style={{ fontSize: 13, fontWeight: "600", color: rateNotice.error ? theme.danger : theme.greenDark }}>
                  {rateNotice.text}
                </Text>
              </PageIn>
            )}
          </View>
        )}
      </View>

      <View style={{ ...box, gap: 12 }}>
        <View style={row}>
          <Text style={title}>{isPrep ? "여행 준비 경비" : `${day + 1}일차 지출`}</Text>
          <View style={{ alignItems: "flex-end", gap: 2 }}>
            <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink, fontVariant: ["tabular-nums"] }}>
              {fmtPrimary(amount)}
            </Text>
            {currency && amount > 0 && (
              <Text style={{ fontSize: 11.5, fontWeight: "600", color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
                ≈ {fmtSecondary(amount)}
              </Text>
            )}
          </View>
        </View>

        {expenses.length === 0 ? (
          <View style={{ alignItems: "center", paddingVertical: 26, gap: 10 }}>
            <Icon name="credit-card" size={26} color={theme.gray} />
            <Text style={{ ...muted, textAlign: "center" }}>
              {isPrep
                ? "숙박비나 항공권처럼 미리 낸 비용을 적는 곳이에요."
                : "이날은 아직 지출 기록이 없어요."}
            </Text>
          </View>
        ) : (
          <View>
            {expenses.map((x, idx) => {
              const hasOriginalLocal =
                currency && x.originalCurrency === currency.code && Number(x.originalAmount) > 0;
              const localText = hasOriginalLocal
                ? formatForeignMoney(x.originalAmount, currency)
                : currency
                  ? `≈ ${formatForeignMoney(krwToForeign(x.amount, currency), currency)}`
                  : "";
              const primaryRowText = showLocalFirst ? localText.replace(/^≈\s*/, "") : money(x.amount);
              const secondaryRowText = currency
                ? showLocalFirst
                  ? money(x.amount)
                  : localText
                : "";
              return (
                <TossPressable
                  key={x.id}
                  accessibilityLabel={x.title + " 지출 수정"}
                  onPress={() => editExpense(x)}
                  hoverBg="#FFF6DB"
                  scaleTo={0.98}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 14,
                    paddingHorizontal: 8,
                    marginHorizontal: -8,
                    borderRadius: 14,
                    borderBottomWidth: idx === expenses.length - 1 ? 0 : 1,
                    borderColor: theme.line,
                  }}
                >
                  <CategoryBadge type={x.category} size={40} radius={14} />
                  <View style={{ gap: 3, flex: 1, minWidth: 0 }}>
                    <Text
                      numberOfLines={1}
                      style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}
                    >
                      {x.title}
                    </Text>
                    <Text numberOfLines={1} style={{ fontSize: 12, color: theme.inkSub }}>
                      {[x.category, x.expensePlace !== x.title && x.expensePlace, x.memo].filter(Boolean).join(" / ")}
                    </Text>
                  </View>
                  <View style={{ alignItems: "flex-end", gap: 2 }}>
                    <Text style={{ fontSize: 16, fontWeight: "800", color: theme.ink, fontVariant: ["tabular-nums"] }}>
                      {primaryRowText}
                    </Text>
                    {!!secondaryRowText && (
                      <Text style={{ fontSize: 11.5, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>
                        {secondaryRowText}
                      </Text>
                    )}
                  </View>
                  <Icon name="chevron-right" size={16} color={theme.gray} />
                </TossPressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const TRIP_STATUSES = ["후보", "계획 중", "확정", "여행 완료"];
const QUICK_DAYS = [
  { label: "당일", count: 1 },
  { label: "1박 2일", count: 2 },
  { label: "2박 3일", count: 3 },
  { label: "3박 4일", count: 4 },
];
const QUICK_BUDGETS = [
  { label: "미정", value: "0" },
  { label: "20만", value: "200000" },
  { label: "50만", value: "500000" },
  { label: "100만", value: "1000000" },
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function toYmd(y, m, d) {
  return `${y}-${pad2(m + 1)}-${pad2(d)}`;
}

function parseYmd(str) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str || "")) return null;
  const [y, m, d] = str.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  )
    return null;
  return { y, m: m - 1, d };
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
  return Math.round(
    (Date.UTC(pb.y, pb.m, pb.d) - Date.UTC(pa.y, pa.m, pa.d)) / 86400000,
  );
}

function formatDateLabel(ymd) {
  const p = parseYmd(ymd);
  if (!p) return "";
  const dow = WEEKDAYS[new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay()];
  return `${p.y}.${pad2(p.m + 1)}.${pad2(p.d)} (${dow})`;
}

function formatShortDate(ymd) {
  const p = parseYmd(ymd);
  if (!p) return "";
  const dow = WEEKDAYS[new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay()];
  return `${pad2(p.m + 1)}.${pad2(p.d)} (${dow})`;
}

function CalendarDayCell({ ymd, colIdx, isStart, isEnd, inRange, hasSpan, isToday, onPickDate }) {
  const [pop, setPop] = useState(0);
  const dayNum = Number(ymd.slice(8, 10));
  const isEdge = isStart || isEnd;
  const showRangeBg = inRange || (isStart && hasSpan) || (isEnd && hasSpan);
  return (
    <View
      style={[
        {
          flex: 1,
          height: 34,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: showRangeBg ? theme.greenSoft : "transparent",
          borderTopLeftRadius: isStart ? 99 : 0,
          borderBottomLeftRadius: isStart ? 99 : 0,
          borderTopRightRadius: isEnd ? 99 : 0,
          borderBottomRightRadius: isEnd ? 99 : 0,
        },
        webTransition("background-color", TIME.press),
      ]}
    >
      <TossPressable
        accessibilityRole="button"
        accessibilityLabel={formatDateLabel(ymd)}
        accessibilityState={{ selected: isEdge }}
        scaleTo={0.9}
        onPress={() => {
          setPop((n) => n + 1);
          onPickDate(ymd);
        }}
        style={{
          width: "100%",
          height: 34,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <MotionPop trigger={pop}>
          <View
            style={[
              {
                width: 30,
                height: 30,
                borderRadius: 99,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isEdge ? theme.green : "transparent",
                borderWidth: isToday && !isEdge ? 1.5 : 0,
                borderColor: theme.green,
              },
              webTransition("background-color", TIME.press),
            ]}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: isEdge || isToday ? "800" : "500",
                color: isEdge
                  ? "#FFFFFF"
                  : colIdx === 0
                    ? "#B74135"
                    : colIdx === 6
                      ? "#28768A"
                      : theme.ink,
              }}
            >
              {dayNum}
            </Text>
          </View>
        </MotionPop>
      </TossPressable>
    </View>
  );
}

function CalendarRangePicker({
  startDate,
  dayCount,
  canChangeCount,
  pickingEnd,
  onPickDate,
}) {
  const today = useMemo(() => {
    const now = new Date();
    return {
      y: now.getFullYear(),
      m: now.getMonth(),
      ymd: toYmd(now.getFullYear(), now.getMonth(), now.getDate()),
    };
  }, []);

  const initialMonth = useMemo(() => {
    const p = parseYmd(startDate);
    return p ? { y: p.y, m: p.m } : { y: today.y, m: today.m };
  }, [startDate, today.y, today.m]);

  const [cursor, setCursor] = useState(initialMonth);

  const endDate = useMemo(() => {
    if (!startDate) return "";
    return addDaysYmd(startDate, Math.max(0, dayCount - 1));
  }, [startDate, dayCount]);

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

  return (
    <View
      style={{
        backgroundColor: theme.surfaceTint,
        borderRadius: 18,
        padding: 14,
        gap: 10,
      }}
    >
      <View style={row}>
        <TossPressable
          accessibilityLabel="이전 달"
          onPress={() => shiftMonth(-1)}
          hoverBg={theme.bg}
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.surface,
          }}
        >
          <Icon name="chevron-left" size={16} color={theme.ink} />
        </TossPressable>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink }}>
            {cursor.y}년 {cursor.m + 1}월
          </Text>
          <TossPressable
            onPress={() => setCursor({ y: today.y, m: today.m })}
            style={{
              paddingHorizontal: 9,
              paddingVertical: 4,
              borderRadius: 99,
              backgroundColor: theme.greenSoft,
            }}
          >
            <Text style={{ fontSize: 11, fontWeight: "700", color: theme.green }}>
              오늘
            </Text>
          </TossPressable>
        </View>

        <TossPressable
          accessibilityLabel="다음 달"
          onPress={() => shiftMonth(1)}
          hoverBg={theme.bg}
          style={{
            width: 44,
            height: 44,
            borderRadius: 12,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.surface,
          }}
        >
          <Icon name="chevron-right" size={16} color={theme.ink} />
        </TossPressable>
      </View>

      <View style={{ flexDirection: "row" }}>
        {WEEKDAYS.map((w, i) => (
          <View key={w} style={{ flex: 1, alignItems: "center", paddingVertical: 3 }}>
            <Text
              style={{
                fontSize: 11,
                fontWeight: "700",
                color: i === 0 ? "#B74135" : i === 6 ? "#28768A" : theme.gray,
              }}
            >
              {w}
            </Text>
          </View>
        ))}
      </View>

      <PageIn trigger={`${cursor.y}-${cursor.m}`} skipFirst style={{ gap: 4 }}>
        {Array.from({ length: cells.length / 7 }, (_, weekIdx) => (
          <View key={weekIdx} style={{ flexDirection: "row" }}>
            {cells.slice(weekIdx * 7, weekIdx * 7 + 7).map((ymd, colIdx) => {
              if (!ymd) {
                return <View key={"empty-" + colIdx} style={{ flex: 1, height: 34 }} />;
              }
              const isStart = !!startDate && ymd === startDate;
              const isEnd = !!endDate && ymd === endDate;
              const inRange =
                !!startDate && !!endDate && ymd > startDate && ymd < endDate;
              const hasSpan = !!startDate && !!endDate && endDate !== startDate;
              const isToday = ymd === today.ymd;

              return (
                <CalendarDayCell
                  key={ymd}
                  ymd={ymd}
                  colIdx={colIdx}
                  isStart={isStart}
                  isEnd={isEnd}
                  inRange={inRange}
                  hasSpan={hasSpan}
                  isToday={isToday}
                  onPickDate={onPickDate}
                />
              );
            })}
          </View>
        ))}
      </PageIn>

      <Text style={{ fontSize: 11, color: theme.gray, textAlign: "center" }}>
        {canChangeCount
          ? pickingEnd
            ? "돌아오는 날을 선택하면 기간이 바뀝니다 (최대 14일)"
            : "출발일을 선택하세요"
          : `출발일을 고르면 기존 ${dayCount}일 일정으로 맞춰져요`}
      </Text>
    </View>
  );
}

export function TripForm({ values, onChange, areas, edit = false }) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [pickingEnd, setPickingEnd] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [customCity, setCustomCity] = useState(edit && !values.municipality && !!values.name);

  const dayCount = Math.min(14, Math.max(1, Number(values.count || 2)));
  const peopleCount = Math.min(99, Math.max(1, Number(values.people || 2)));
  const startDate = values.date || "";
  const endDate = startDate ? addDaysYmd(startDate, dayCount - 1) : "";
  const durationLabel =
    dayCount === 1 ? "당일치기" : `${dayCount - 1}박 ${dayCount}일`;

  const setField = (patch) => onChange({ ...values, ...patch });

  const handlePickDate = (ymd) => {
    if (edit) {
      setField({ date: ymd });
      return;
    }
    if (!startDate || !pickingEnd) {
      setField({ date: ymd });
      setPickingEnd(true);
      return;
    }
    const diff = diffDaysYmd(startDate, ymd);
    if (diff < 0) {
      setField({ date: ymd });
      setPickingEnd(true);
      return;
    }
    const nextCount = Math.min(14, diff + 1);
    setField({ date: startDate, count: String(nextCount) });
    setPickingEnd(false);
  };

  const setDays = (n) => {
    const clamped = Math.min(14, Math.max(1, n));
    setField({ count: String(clamped) });
    setPickingEnd(false);
  };

  const labelStyle = { fontSize: 14, fontWeight: "700", color: theme.inkSub };
  const detailSummary = [
    `${peopleCount}명`,
    values.departure ? `${values.departure} 출발` : null,
    Number(values.budget || 0) > 0 ? `예산 ${money(values.budget)}` : null,
    values.status,
  ]
    .filter(Boolean)
    .join(", ");

  const isOverseas = values.scope === "overseas";
  const isJapan = isOverseas && values.province === "일본";
  const regionOptions = isOverseas ? OVERSEAS_AREAS : areas;
  const cityOptions = municipalityOptions(values.province, values.scope);
  const matchingCities = filterMunicipalities(values.province, values.scope, cityQuery);
  const citySelected = cityOptions.includes(values.municipality) ? values.municipality : "";

  const chooseProvince = (province) => {
    const changed = province !== values.province;
    if (changed) {
      setField(changeTripRegion(values, province));
      setCustomCity(false);
    }
    setCityQuery("");
    setCityOpen(municipalityOptions(province, values.scope).length > 0);
  };
  const chooseCity = (city) => {
    setField(changeTripMunicipality(values, city));
    setCustomCity(!city);
    setCityQuery("");
    setCityOpen(false);
  };

  const switchFormScope = (label) => {
    const nextScope = label === "해외" ? "overseas" : "domestic";
    const nextOptions = nextScope === "overseas" ? OVERSEAS_AREAS : areas;
    const nextProvince = nextOptions.includes(values.province)
      ? values.province
      : nextScope === "overseas"
        ? "일본"
        : "전남";
    if (nextScope === (values.scope || "domestic")) return;
    setField(changeTripRegion(values, nextProvince, nextScope));
    setCustomCity(false);
    setCityQuery("");
    setCityOpen(false);
  };

  return (
    <View style={{ gap: 20, paddingTop: 6 }}>
      <SegmentedControl
        options={["국내", "해외"]}
        value={isOverseas ? "해외" : "국내"}
        onChange={switchFormScope}
      />

      <View style={{ gap: 10 }}>
        <Text style={labelStyle}>{isOverseas ? "국가/지역" : "시/도 선택"}</Text>
        <PageIn trigger={isOverseas ? "overseas" : "domestic"} skipFirst style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {regionOptions.map((area) => {
            const active = values.province === area;
            return (
              <TossPressable
                key={area}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => chooseProvince(area)}
                hitSlop={2}
                hoverBg={active ? "#113E3B" : "#EDDEBD"}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  minWidth: 40,
                  minHeight: 40,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 99,
                  backgroundColor: active ? theme.greenDark : theme.inputBg,
                }}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "700",
                    color: active ? "#FFFFFF" : theme.inkSub,
                  }}
                >
                  {area}
                </Text>
              </TossPressable>
            );
          })}
        </PageIn>
        {!isOverseas && values.province === "제주" && (
          <View style={{ gap: 8 }}>
            <Text style={labelStyle}>제주까지 어떻게 가나요?</Text>
            <SegmentedControl
              options={["배", "비행기"]}
              value={values.jejuTransport === "flight" ? "비행기" : "배"}
              onChange={label => setField({ jejuTransport: label === "비행기" ? "flight" : "ferry" })}
            />
          </View>
        )}
        {!isOverseas && values.province !== "제주" && resolveTripMunicipality(values) !== "울릉군" && (
          <View style={{ gap: 8 }}>
            <Text style={labelStyle}>어떻게 가나요?</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {DOMESTIC_TRANSPORTS.map((item) => {
                const active = (values.transport || "lf") === item.key;
                return (
                  <TossPressable
                    key={item.key}
                    accessibilityRole="button"
                    accessibilityLabel={`이동 수단 ${item.label}`}
                    accessibilityState={{ selected: active }}
                    onPress={() => setField({ transport: item.key, transportAuto: false })}
                    hoverBg={active ? "#113E3B" : "#EDDEBD"}
                    style={{
                      paddingHorizontal: 13,
                      paddingVertical: 8,
                      minHeight: 40,
                      alignItems: "center",
                      justifyContent: "center",
                      borderRadius: 99,
                      backgroundColor: active ? theme.greenDark : theme.inputBg,
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: "700", color: active ? "#FFFFFF" : theme.inkSub }}>
                      {item.label}
                    </Text>
                  </TossPressable>
                );
              })}
            </View>
            {values.transport === "cn7" ? (
              <Text style={{ fontSize: 12, color: theme.inkSub }}>이 여행은 흰색 CN7을 렌트했어요.</Text>
            ) : !!values.transportAuto && (
              <Text style={{ fontSize: 12, color: theme.inkSub }}>
                이전 여행 기록을 바탕으로 추천했어요. 직접 바꿀 수 있어요.
              </Text>
            )}
          </View>
        )}
        {isJapan && <JapanPicker value={citySelected} onSelect={chooseCity} initiallyOpen={!edit && !citySelected}/>}
        {!isOverseas && cityOptions.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={labelStyle}>{values.province} 시/군</Text>
            <TossPressable
              accessibilityLabel={citySelected ? citySelected + " 변경" : "시/군 선택"}
              accessibilityState={{ expanded: cityOpen }}
              onPress={() => {
                setCityQuery("");
                setCityOpen((open) => !open);
              }}
              hoverBg={theme.greenSoftHover}
              style={{
                ...row,
                minHeight: 50,
                backgroundColor: citySelected ? theme.greenSoft : theme.inputBg,
                paddingHorizontal: 15,
                paddingVertical: 12,
                borderRadius: 16,
              }}
            >
              <Text style={{
                flex: 1,
                fontSize: 15,
                fontWeight: "700",
                color: citySelected || customCity ? theme.greenDark : theme.gray,
              }}>
                {citySelected || (customCity ? "직접 입력" : "시/군 선택")}
              </Text>
              <ChevronToggle open={cityOpen} size={18} color={theme.inkSub} />
            </TossPressable>
            {cityOpen && (
              <PageIn trigger={cityOpen}>
              <View style={{
                borderWidth: 1,
                borderColor: theme.line,
                borderRadius: 16,
                backgroundColor: theme.surface,
                overflow: "hidden",
              }}>
                <Field
                  icon="search"
                  accessibilityLabel={values.province + " 시/군 검색"}
                  value={cityQuery}
                  onChangeText={setCityQuery}
                  placeholder="예: 전주, 여수, 수원"
                  autoCorrect={false}
                  returnKeyType="search"
                  onClear={() => setCityQuery("")}
                  clearLabel="시/군 검색어 지우기"
                  boxStyle={{ margin: 10 }}
                />
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 264 }}
                  accessibilityLabel="시/군 검색 결과"
                >
                  {matchingCities.map((city, index) => {
                    const active = citySelected === city;
                    return (
                      <TossPressable
                        key={city}
                        accessibilityState={{ selected: active }}
                        onPress={() => chooseCity(city)}
                        hoverBg={theme.greenSoft}
                        style={{
                          ...row,
                          minHeight: 48,
                          paddingHorizontal: 16,
                          paddingVertical: 10,
                          backgroundColor: active ? theme.greenSoft : theme.surface,
                          borderTopWidth: index === 0 ? 0 : 1,
                          borderColor: theme.line,
                        }}
                      >
                        <Text style={{ flex: 1, fontSize: 15, fontWeight: active ? "700" : "600", color: active ? theme.greenDark : theme.ink }}>
                          {city}
                        </Text>
                        {active && <Icon name="check" size={18} color={theme.greenDark} />}
                      </TossPressable>
                    );
                  })}
                  {!matchingCities.length && (
                    <Text style={{ padding: 16, fontSize: 14, color: theme.inkSub, textAlign: "center" }}>
                      검색 결과가 없어요.
                    </Text>
                  )}
                </ScrollView>
                <TossPressable
                  onPress={() => chooseCity("")}
                  accessibilityState={{ selected: customCity }}
                  hoverBg={theme.greenSoft}
                  style={{ ...row, minHeight: 48, paddingHorizontal: 16, borderTopWidth: 1, borderColor: theme.line }}
                >
                  <Text style={{ fontSize: 14, fontWeight: "700", color: theme.greenDark }}>직접 입력하기</Text>
                  {customCity ? <Icon name="check" size={18} color={theme.greenDark} /> : <Icon name="chevron-right" size={16} color={theme.gray} />}
                </TossPressable>
              </View>
              </PageIn>
            )}
          </View>
        )}
        <Text style={labelStyle}>{isOverseas && !isJapan ? "어느 도시로 떠나나요?" : "여행 이름"}</Text>
        <Field
          accessibilityLabel="여행지"
          value={String(values.name ?? "")}
          onChangeText={(v) => setField({ name: v })}
          placeholder={isJapan ? "예: 오사카 벚꽃 여행" : isOverseas ? "예: 타이베이, 방콕, 파리" : "예: 강릉, 여수, 경주"}
        />
        {isOverseas && (
          <Text style={{ fontSize: 13, color: theme.greenDark, fontWeight: "600" }}>
            해외 장소는 Google 지도에서 찾아요.
          </Text>
        )}
      </View>

      <View style={{ gap: 10 }}>
        <View style={row}>
          <Text style={labelStyle}>언제 가나요?</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {!!startDate && (
              <TossPressable
                accessibilityRole="button"
                scaleTo={0.96}
                hitSlop={6}
                onPress={() => {
                  setField({ date: "" });
                  setPickingEnd(false);
                }}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: theme.gray }}>
                  날짜 지우기
                </Text>
              </TossPressable>
            )}
          </View>
        </View>

        <TossPressable
          accessibilityLabel={calendarOpen ? "달력 접기" : "여행 날짜 선택"}
          accessibilityState={{ expanded: calendarOpen }}
          onPress={() => setCalendarOpen((v) => !v)}
          style={{
            minHeight: 50,
            backgroundColor: startDate ? theme.greenSoft : theme.inputBg,
            borderRadius: 16,
            paddingHorizontal: 15,
            paddingVertical: 13,
            ...row,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flex: 1 }}>
            <Icon
              name="calendar"
              size={15}
              color={startDate ? theme.green : theme.gray}
            />
            <Text
              numberOfLines={1}
              style={{
                fontSize: 14,
                fontWeight: "700",
                color: startDate ? theme.ink : theme.gray,
                flex: 1,
              }}
            >
              {startDate
                ? dayCount === 1
                  ? formatDateLabel(startDate)
                  : `${formatDateLabel(startDate)} ~ ${formatShortDate(endDate)}`
                : "날짜 미정"}
            </Text>
          </View>
          <MotionPop trigger={durationLabel}>
            <Badge label={durationLabel} tone={startDate ? "green" : "neutral"} />
          </MotionPop>
          <ChevronToggle open={calendarOpen} size={16} color={theme.inkSub} />
        </TossPressable>

        {calendarOpen && (
          <PageIn trigger={calendarOpen}>
            <CalendarRangePicker
              startDate={startDate}
              dayCount={dayCount}
              canChangeCount={!edit}
              pickingEnd={pickingEnd}
              onPickDate={handlePickDate}
            />
          </PageIn>
        )}

        {!edit && (
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 8,
            }}
          >
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {QUICK_DAYS.map((opt) => {
                const active = dayCount === opt.count;
                return (
                  <TossPressable
                    key={opt.label}
                    onPress={() => setDays(opt.count)}
                    style={{
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: 12,
                      backgroundColor: active ? theme.green : theme.inputBg,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: "700",
                        color: active ? "#FFFFFF" : theme.inkSub,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </TossPressable>
                );
              })}
            </View>

            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                backgroundColor: theme.inputBg,
                borderRadius: 12,
                padding: 3,
                gap: 6,
              }}
            >
              <TossPressable
                accessibilityLabel="일수 줄이기"
                onPress={() => setDays(dayCount - 1)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 9,
                  backgroundColor: theme.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="minus" size={14} color={theme.ink} />
              </TossPressable>
              <MotionPop trigger={dayCount}>
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: "800",
                    color: theme.ink,
                    minWidth: 28,
                    textAlign: "center",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {dayCount}일
                </Text>
              </MotionPop>
              <TossPressable
                accessibilityLabel="일수 늘리기"
                onPress={() => setDays(dayCount + 1)}
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 9,
                  backgroundColor: theme.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="plus" size={14} color={theme.ink} />
              </TossPressable>
            </View>
          </View>
        )}
      </View>

      <View style={{ gap: 12 }}>
        <TossPressable
          accessibilityLabel={detailsOpen ? "인원, 출발지, 예산 설정 접기" : "인원, 출발지, 예산 설정 펼치기"}
          accessibilityState={{ expanded: detailsOpen }}
          onPress={() => setDetailsOpen((v) => !v)}
          style={{
            backgroundColor: theme.surfaceTint,
            borderRadius: 16,
            paddingHorizontal: 15,
            paddingVertical: 13,
            ...row,
          }}
        >
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 13, fontWeight: "800", color: theme.ink }}>
              인원, 출발지, 예산 {detailsOpen ? "" : "(선택)"}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 12, color: theme.gray }}>
              {detailSummary}
            </Text>
          </View>
          <ChevronToggle open={detailsOpen} size={18} color={theme.inkSub} />
        </TossPressable>

        {detailsOpen && (
          <PageIn trigger={detailsOpen} style={{ gap: 16, paddingTop: 4 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
              <View style={{ flex: 1, minWidth: 158, gap: 7 }}>
                <Text style={labelStyle}>인원</Text>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "space-between",
                    backgroundColor: theme.inputBg,
                    borderRadius: 16,
                    padding: 7,
                  }}
                >
                  <TossPressable
                    accessibilityLabel="인원 줄이기"
                    onPress={() =>
                      setField({ people: String(Math.max(1, peopleCount - 1)) })
                    }
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 11,
                      backgroundColor: theme.surface,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="minus" size={15} color={theme.ink} />
                  </TossPressable>
                  <MotionPop trigger={peopleCount}>
                    <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink, fontVariant: ["tabular-nums"] }}>
                      {peopleCount}명
                    </Text>
                  </MotionPop>
                  <TossPressable
                    accessibilityLabel="인원 늘리기"
                    onPress={() =>
                      setField({ people: String(Math.min(99, peopleCount + 1)) })
                    }
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 11,
                      backgroundColor: theme.surface,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="plus" size={15} color={theme.ink} />
                  </TossPressable>
                </View>
              </View>

              <View style={{ flex: 1.3, minWidth: 120, gap: 7 }}>
                <Text style={labelStyle}>출발지</Text>
                <Field
                  accessibilityLabel="출발지"
                  value={String(values.departure ?? "")}
                  onChangeText={(v) => setField({ departure: v })}
                  placeholder="예: 전주, 서울"
                />
              </View>
            </View>

            <View style={{ gap: 7 }}>
              <View style={row}>
                <Text style={labelStyle}>예산 (원)</Text>
                <View style={{ flexDirection: "row", gap: 5 }}>
                  {QUICK_BUDGETS.map((b) => {
                    const active = String(values.budget ?? "0") === b.value;
                    return (
                      <TossPressable
                        key={b.label}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        scaleTo={0.95}
                        hoverBg={active ? theme.greenSoftHover : "#E8DAC0"}
                        pressBg={active ? theme.greenSoftHover : "#E0D0B2"}
                        onPress={() => setField({ budget: b.value })}
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 4,
                          borderRadius: 99,
                          backgroundColor: active ? theme.greenSoft : theme.inputBg,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "700",
                            color: active ? theme.green : theme.inkSub,
                          }}
                        >
                          {b.label}
                        </Text>
                      </TossPressable>
                    );
                  })}
                </View>
              </View>
              <Field
                accessibilityLabel="예산 (원)"
                value={String(values.budget ?? "")}
                onChangeText={(v) =>
                  setField({ budget: v.replace(/[^\d]/g, "") })
                }
                keyboardType="number-pad"
                placeholder="0"
              />
            </View>

            <View style={{ gap: 8 }}>
              <Text style={labelStyle}>여행 상태</Text>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {TRIP_STATUSES.map((st) => {
                  const active = values.status === st;
                  return (
                    <TossPressable
                      key={st}
                      accessibilityState={{ selected: active }}
                      hoverBg={active ? theme.greenDark : "#E8DAC0"}
                      pressBg={active ? theme.greenDark : "#E0D0B2"}
                      onPress={() => setField({ status: st })}
                      style={{
                        flex: 1,
                        paddingVertical: 10,
                        borderRadius: 12,
                        alignItems: "center",
                        backgroundColor: active ? theme.green : theme.inputBg,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: active ? "#FFFFFF" : theme.inkSub,
                        }}
                      >
                        {st}
                      </Text>
                    </TossPressable>
                  );
                })}
              </View>
            </View>
          </PageIn>
        )}
      </View>
    </View>
  );
}

export { default as PlacePicker } from "./PlaceSearch";
