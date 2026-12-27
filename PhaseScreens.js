import React, { useMemo, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, FlatList, Platform } from "react-native";
import { theme, cardShadow, useWebKeyboardInset, TossPressable, TossButton, Badge, SegmentedControl, AppIcon as Icon } from "./ui";
import { CategoryBadge } from "./CategoryIcon";
import RegionIcon from "./RegionIcon";
import { TravelPass, Suitcase, display, Strip } from "./TravelArt";
import FloatingTabs from "./FloatingTabs";
import { PageIn, Sheet } from "./motion";
import KoreaCityMap from "./KoreaCityMap";
import TravelCalendarPanel from "./TravelCalendarPanel";

const { visitTripId, isVisitTrip, offset, isTripCompleted, total, municipalityOptions, filterMunicipalities, changeTripRegion, changeTripMunicipality, OVERSEAS_AREAS, isOverseasTrip, tripCurrency, krwToForeign, formatForeignMoney, formatRateLabel } = require("./model");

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

function MinimalTripRow({ trip, onPress, last, featured = false }) {
  const m = tripMetrics(trip);
  const overseas = isOverseasTrip(trip);
  const detail = [trip.province, m.duration, `일정 ${m.itemCount}곳`].filter(Boolean).join(" · ");
  const dateHint = trip.basic?.travelDate ? trip.basic.travelDate.replaceAll("-", ".") : "";
  const isSoon = m.isOngoing || (m.delta !== null && m.delta >= 0 && !m.isCompleted);
  return (
    <TossPressable
      accessibilityLabel={trip.name + " 여행 열기" + (featured ? ", 대표 여행" : "")}
      onPress={onPress}
      hoverBg="#FFF6DB"
      scaleTo={0.98}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        minHeight: 74,
        paddingVertical: 14,
        paddingHorizontal: 6,
        borderBottomWidth: last ? 0 : 1,
        borderColor: theme.line,
      }}
    >
      <RegionIcon trip={trip} size={48} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={1}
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

// 사진을 담으려고 여행으로 만든 기록은 그 여행으로 보여 주므로 뺀다.
function extractDatedMapVisits(visitedCityMeta, trips = []) {
  const tripIds = new Set(trips.map((t) => t.id));
  if (!visitedCityMeta || typeof visitedCityMeta !== "object") return [];
  const out = [];
  for (const [cityId, entry] of Object.entries(visitedCityMeta)) {
    if (!entry || typeof entry !== "object") continue;
    const [province = "", rawCity = ""] = String(cityId).split(":");
    const name = rawCity.replace(/(시|군)$/, "") || province;
    const list = Array.isArray(entry.visits)
      ? entry.visits
      : entry.date
        ? [{ id: "legacy-v1", date: entry.date, endDate: entry.endDate || "", note: entry.note || "" }]
        : [];
    for (const v of list) {
      const date = String(v?.date || "").trim();
      if (!date || tripIds.has(visitTripId(cityId, v))) continue;
      const endDate = String(v?.endDate || "").trim();
      let duration = "당일치기";
      if (endDate && endDate > date) {
        const diff = diffDaysYmd(date, endDate);
        if (diff > 0) duration = `${diff}박 ${diff + 1}일`;
      }
      const spots = Array.isArray(v?.spots) ? v.spots.map((s) => String(s || "").trim()).filter(Boolean) : [];
      out.push({
        isMapVisit: true,
        id: visitTripId(cityId, v),
        cityId,
        name,
        province,
        date,
        endDate: endDate && endDate > date ? endDate : "",
        duration,
        spots,
        note: String(v?.note || "").trim(),
      });
    }
  }
  return out;
}

function MapVisitRow({ visit, onPress, last }) {
  const spotPreview = Array.isArray(visit.spots) && visit.spots.length ? visit.spots.join(", ") : "";
  const detail = [visit.province, visit.duration, spotPreview || visit.note || "발자취 기록"]
    .filter(Boolean)
    .join(" · ");
  // 기간은 detail에 있으므로, 좁은 화면에서 이름이 잘리지 않게 시작일만 보여 준다.
  const dateHint = visit.date.replaceAll("-", ".");
  return (
    <TossPressable
      accessibilityLabel={`${visit.name} 발자취 기록 보기`}
      onPress={onPress}
      hoverBg="#FFF6DB"
      pressBg="#F9EED7"
      scaleTo={0.98}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 13,
        minHeight: 74,
        paddingVertical: 14,
        paddingHorizontal: 6,
        borderBottomWidth: last ? 0 : 1,
        borderColor: theme.line,
      }}
    >
      <RegionIcon trip={{ name: visit.name, province: visit.province, scope: "domestic" }} size={48} />
      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={1}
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
          <View
            style={{
              backgroundColor: theme.greenSoft,
              paddingHorizontal: 6,
              paddingVertical: 2,
              borderRadius: 5,
            }}
          >
            <Text style={{ fontSize: 10.5, fontWeight: "700", color: theme.greenDark }}>발자취</Text>
          </View>
        </View>
        <Text numberOfLines={2} style={{ fontSize: 12.5, color: theme.inkSub, lineHeight: 18 }}>
          {detail}
        </Text>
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

const STAMP_DOMESTIC_DEFAULTS = ["서울", "강원", "전북", "전남", "경북", "부산", "경남", "제주"];
const STAMP_OVERSEAS_DEFAULTS = ["일본", "대만", "베트남", "유럽"];

function StickerPanel({
  trips,
  visitedCities = [],
  visitedCityMeta = {},
  selectedProvince,
  onSelectProvince,
  onSelectMapVisit,
  onOpenTrip,
  onCreateInProvince,
  embedded = false,
  compact = false,
}) {
  const mapVisitsByProv = useMemo(() => {
    const out = {};
    const dated = extractDatedMapVisits(visitedCityMeta, trips);
    // 여행으로 만든 기록만 있는 도시를 '날짜 미기록'으로 다시 세지 않는다.
    const seenCities = new Set(extractDatedMapVisits(visitedCityMeta).map((v) => v.cityId));
    for (const v of dated) {
      if (!v.province) continue;
      if (!out[v.province]) out[v.province] = [];
      out[v.province].push(v);
      seenCities.add(v.cityId);
    }
    for (const cid of visitedCities) {
      if (seenCities.has(cid)) continue;
      const [province = "", rawCity = ""] = String(cid).split(":");
      if (!province) continue;
      const name = rawCity.replace(/(시|군)$/, "") || province;
      if (!out[province]) out[province] = [];
      out[province].push({
        isMapVisit: true,
        id: `visit-undated-${cid}`,
        cityId: cid,
        name,
        province,
        date: "",
        endDate: "",
        duration: "날짜 미기록",
        note: "발자취 체크",
      });
    }
    return out;
  }, [visitedCities, visitedCityMeta, trips]);

  const counts = useMemo(() => {
    const map = {};
    for (const t of trips) {
      const key = t.province;
      if (!key) continue;
      if (!map[key]) map[key] = { visited: 0, trips: [], visits: [] };
      if (isTripCompleted(t)) map[key].visited += 1;
      map[key].trips.push(t);
    }
    for (const [prov, visits] of Object.entries(mapVisitsByProv)) {
      if (!map[prov]) map[prov] = { visited: 0, trips: [], visits: [] };
      map[prov].visited += visits.length;
      map[prov].visits.push(...visits);
    }
    return map;
  }, [trips, mapVisitsByProv]);

  const domesticKeys = useMemo(() => {
    const set = new Set(STAMP_DOMESTIC_DEFAULTS);
    for (const t of trips) {
      if (!isOverseasTrip(t) && t.province) set.add(t.province);
    }
    for (const prov of Object.keys(mapVisitsByProv)) {
      if (!OVERSEAS_AREAS.includes(prov)) set.add(prov);
    }
    return Array.from(set);
  }, [trips, mapVisitsByProv]);

  const overseasKeys = useMemo(() => {
    const set = new Set(STAMP_OVERSEAS_DEFAULTS);
    for (const t of trips) {
      if (isOverseasTrip(t) && t.province) set.add(t.province);
    }
    return Array.from(set);
  }, [trips]);

  const visitedDom = Object.entries(counts).filter(
    ([k, v]) => !OVERSEAS_AREAS.includes(k) && v.visited > 0,
  ).length;
  const visitedOv = Object.entries(counts).filter(
    ([k, v]) => OVERSEAS_AREAS.includes(k) && v.visited > 0,
  ).length;

  const selectedRecords = useMemo(() => {
    if (!selectedProvince) return [];
    const info = counts[selectedProvince];
    if (!info) return [];
    const merged = [...sortTripsForHome(info.trips || []), ...(info.visits || [])];
    return merged.sort((a, b) => {
      const da = a.isMapVisit ? a.date : (a.basic?.travelDate || "");
      const db = b.isMapVisit ? b.date : (b.basic?.travelDate || "");
      return db.localeCompare(da);
    });
  }, [selectedProvince, counts]);

  const renderGrid = (keys) => (
    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 4 }}>
      {keys.map((prov) => {
        const info = counts[prov];
        const collected = (info?.visited || 0) > 0;
        const active = selectedProvince === prov;
        return (
          <TossPressable
            key={prov}
            accessibilityLabel={prov + " 발자취 보기"}
            accessibilityState={{ selected: active }}
            onPress={() => onSelectProvince(active ? null : prov)}
            hoverBg={active ? theme.greenSoftHover : theme.bg}
            style={{
              width: "25%",
              alignItems: "center",
              gap: 6,
              paddingVertical: 10,
              paddingHorizontal: 4,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: active ? theme.greenDark : "transparent",
              backgroundColor: active ? theme.greenSoft : "transparent",
            }}
          >
            <RegionIcon trip={{ province: prov, name: prov }} size={compact ? 50 : 52} faded={!collected} />
            <Text
              numberOfLines={1}
              style={{
                fontSize: 11.5,
                fontWeight: active ? "700" : "600",
                color: active ? theme.greenDark : collected ? theme.ink : theme.gray,
              }}
            >
              {prov}
            </Text>
          </TossPressable>
        );
      })}
    </View>
  );

  return (
    <View
      style={
        embedded
          ? { gap: 14 }
          : {
              backgroundColor: theme.surface,
              borderRadius: 15,
              padding: 20,
              gap: 14,
              ...cardShadow,
            }
      }
    >
      <View style={row}>
        <Text style={{ fontSize: 16, fontWeight: "800", color: theme.ink, letterSpacing: -0.4 }}>
          우리의 스티커북
        </Text>
        <Text
          style={{
            fontSize: 12,
            fontWeight: "700",
            color: theme.greenDark,
            fontVariant: ["tabular-nums"],
          }}
        >
          국내 {visitedDom} · 해외 {visitedOv}
        </Text>
      </View>
      <Text style={{ fontSize: 12, color: theme.inkSub, lineHeight: 18 }}>
        스티커를 누르면 그 지역에서 남긴 기록이 열려요.
      </Text>

      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: "700", color: theme.gray }}>국내</Text>
        {renderGrid(domesticKeys)}
      </View>

      <View style={{ gap: 8 }}>
        <Text style={{ fontSize: 11, fontWeight: "700", color: theme.gray }}>해외</Text>
        {renderGrid(overseasKeys)}
      </View>

      {selectedProvince && (
        <View
          style={{
            paddingTop: 14,
            borderTopWidth: 1,
            borderColor: theme.line,
            gap: 10,
          }}
        >
          <View style={row}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: theme.ink }}>
              {selectedProvince} 여행 ({selectedRecords.length})
            </Text>
            <Pressable onPress={() => onSelectProvince(null)} accessibilityLabel="지역 필터 해제">
              <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray }}>해제</Text>
            </Pressable>
          </View>
          {selectedRecords.length > 0 ? (
            <View>
              {selectedRecords.map((t, idx) =>
                t.isMapVisit ? (
                  <MapVisitRow
                    key={t.id}
                    visit={t}
                    onPress={() => onSelectMapVisit?.(t.cityId)}
                    last={idx === selectedRecords.length - 1}
                  />
                ) : (
                  <MinimalTripRow
                    key={t.id}
                    trip={t}
                    onPress={() => onOpenTrip(t)}
                    last={idx === selectedRecords.length - 1}
                  />
                ),
              )}
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <Text style={{ fontSize: 12.5, color: theme.gray }}>
                이 지역에는 아직 여행 기록이 없어요.
              </Text>
            </View>
          )}
          <TossButton
            small
            solid
            title={`${selectedProvince} 새 여행 추가`}
            icon="plus"
            onPress={() => onCreateInProvince(selectedProvince)}
          />
        </View>
      )}
    </View>
  );
}

function FeaturedTripPicker({ trips, featuredTripId, visible, onClose, onPick, wide }) {
  const [search, setSearch] = useState("");
  const keyboardInset = useWebKeyboardInset(visible && !wide);
  const sorted = useMemo(() => visible ? sortTripsForHome(trips) : [], [visible, trips]);
  const q = search.trim().toLowerCase();
  const matches = q ? sorted.filter(t => [t.name, t.province, t.municipality, t.basic?.travelDate]
    .some(value => value?.toLowerCase().includes(q))) : sorted;
  const close = () => {
    setSearch("");
    onClose();
  };
  const choose = id => {
    if (id || featuredTripId) onPick(id);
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
        <View style={{ ...row, gap: 8, backgroundColor: theme.inputBg, paddingHorizontal: 12, borderRadius: 12 }}>
          <Icon name="search" size={17} color={theme.inkSub}/>
          <TextInput accessibilityLabel="대표 여행 검색" value={search} onChangeText={setSearch}
            placeholder="여행지, 지역으로 찾기" placeholderTextColor={theme.gray} autoCorrect={false}
            style={{ flex: 1, minWidth: 0, fontSize: 16, minHeight: 46, color: theme.ink, backgroundColor: theme.inputBg }}/>
          {!!search && <TossPressable accessibilityLabel="대표 여행 검색 지우기" onPress={() => setSearch("")} hitSlop={10}>
            <Icon name="close-circle" size={19} color={theme.inkSub}/>
          </TossPressable>}
        </View>
        {!q && <TossPressable accessibilityRole="radio" accessibilityState={{ checked: !featuredTripId }}
          accessibilityLabel="다음 여행 자동 선택" onPress={() => choose(null)}
          style={{ ...row, padding: 12, minHeight: 58, borderRadius: 12, backgroundColor: featuredTripId ? theme.surfaceTint : theme.greenSoft }}>
          <Icon name="calendar-outline" size={21} color={theme.greenDark}/>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: theme.greenDark, fontSize: 15, fontWeight: "800" }}>다음 여행 자동 선택</Text>
            {!!featuredTripId && <Text style={{ ...muted, fontSize: 12 }}>대표 여행 고정을 해제해요.</Text>}
          </View>
          <Icon name={featuredTripId ? "ellipse-outline" : "checkmark-circle"} color={featuredTripId ? theme.gray : theme.greenDark} size={22}/>
        </TossPressable>}
        <FlatList data={matches} extraData={featuredTripId} key={q ? "filtered" : "all"}
          keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }}
          ListEmptyComponent={<Text style={{ ...muted, paddingVertical: 24, textAlign: "center" }}>검색한 여행이 없어요.</Text>}
          renderItem={({ item: trip }) => {
            const active = trip.id === featuredTripId;
            const detail = [trip.province, trip.basic?.travelDate || "날짜 미정", tripMetrics(trip).duration].filter(Boolean).join(" · ");
            return <TossPressable accessibilityRole="radio" accessibilityLabel={trip.name + " · " + detail}
              accessibilityState={{ checked: active }} onPress={() => choose(trip.id)} hoverBg={theme.bg}
              style={{ ...row, gap: 10, minHeight: 68, paddingHorizontal: 10, paddingVertical: 9,
                borderRadius: 12, backgroundColor: active ? theme.sky : "transparent" }}>
              <RegionIcon trip={trip} size={42}/>
              <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
                <Text numberOfLines={2} style={{ fontSize: 16, fontWeight: "800", color: theme.ink }}>{trip.name}</Text>
                <Text style={{ fontSize: 12, lineHeight: 17, color: theme.inkSub }}>{detail}</Text>
              </View>
              <Icon name={active ? "checkmark-circle" : "ellipse-outline"} color={active ? theme.greenDark : theme.gray} size={22}/>
            </TossPressable>;
          }}/>
      </>}
    </Sheet>
  );
}

export function TripList({ trips, selectedId, featuredTripId, onFeature, select, add, width, visitedCities = [], visitedCityMeta = {}, onToggleVisited, onVisitPhotos }) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [homeTab, setHomeTab] = useState("trips");
  const homeScroll = useRef(null);
  const switchTab = (tab) => {
    homeScroll.current?.scrollTo({ y: 0, animated: false });
    setHomeTab(tab);
  };
  const [scopeTab, setScopeTab] = useState("전체");
  const [query, Q] = useState("");
  const [filter, F] = useState("전체");
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [mapFocus, setMapFocus] = useState(null);
  const [showAll, setShowAll] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const focusCityOnMap = (cityId) => {
    if (cityId) {
      const [prov] = String(cityId).split(":");
      if (prov) setSelectedProvince(prov);
      setMapFocus((prev) => ({ cityId, seq: (prev?.seq || 0) + 1 }));
    }
    if (!isWide) setHomeTab("footprints");
  };

  const isWide = width >= 1024;
  const isTablet = width >= 768;
  const isOverseas = scopeTab === "해외";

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
        if (q && ![t.name, t.province, t.municipality].filter(Boolean).join(" ").toLowerCase().includes(q)) return false;
        if (filter === "다녀온 여행") return isTripCompleted(t);
        if (filter === "준비 중") return !isTripCompleted(t);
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
  const activeCount = useMemo(
    () => scopedTrips.filter((t) => !isTripCompleted(t)).length,
    [scopedTrips],
  );

  const visibleList =
    showAll || query.trim() || filter !== "전체" ? list : list.filter((t, i) => i < PREVIEW_LIMIT || isVisitTrip(t));

  // 시간 흐름 기반 타임라인 그룹핑 (다가오는 / 날짜 미정 / 다녀온 + 지도 발자취 날짜 기록)
  const datedMapVisits = useMemo(() => {
    if (isOverseas) return [];
    if (filter !== "전체" && filter !== "다녀온 여행") return [];
    const q = query.trim().toLowerCase();
    return extractDatedMapVisits(visitedCityMeta, trips).filter(
      (v) =>
        !q ||
        v.name.toLowerCase().includes(q) ||
        v.province.toLowerCase().includes(q) ||
        v.note.toLowerCase().includes(q),
    );
  }, [visitedCityMeta, trips, isOverseas, filter, query]);

  const timelineGroups = useMemo(() => {
    const upcoming = [];
    const undecided = [];
    const completed = [];
    for (const t of visibleList) {
      const m = tripMetrics(t);
      if (m.isCompleted) completed.push(t);
      else if (m.isOngoing || (m.delta !== null && m.delta >= 0)) upcoming.push(t);
      else undecided.push(t);
    }
    const mergedCompleted = [...completed, ...datedMapVisits].sort((a, b) => {
      const da = a.isMapVisit ? a.date : (a.basic?.travelDate || "");
      const db = b.isMapVisit ? b.date : (b.basic?.travelDate || "");
      return db.localeCompare(da);
    });
    return [
      { key: "upcoming", title: "다가오는 여행", items: upcoming },
      { key: "undecided", title: "날짜 미정", items: undecided },
      { key: "completed", title: "다녀온 기록", items: mergedCompleted },
    ].filter((g) => g.items.length > 0);
  }, [visibleList, datedMapVisits]);

  const resumeDay1Spots = useMemo(() => {
    if (!resumeTrip) return [];
    const items = resumeTrip.days?.[0]?.items || [];
    return items.slice(0, 4);
  }, [resumeTrip]);

  const switchScope = (next) => {
    setScopeTab(next);
    setSelectedProvince(null);
    setShowAll(false);
  };

  const addForScope = (province) =>
    add(province, isOverseas || OVERSEAS_AREAS.includes(province) ? "overseas" : "domestic");

  const pass = <>
    <View style={{ ...row, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flex: 1 }}>
        {featured && <Icon name="star" size={18} color={theme.greenDark}/>}
        <Text style={{ ...display, fontSize: 21, paddingTop: 4 }}>{featured ? "대표 여행" : "다음 여행"}</Text>
      </View>
      <TossPressable accessibilityLabel={featuredTripId ? "대표 여행 변경 또는 해제" : "대표 여행 설정"}
        onPress={() => setPickerOpen(true)} hoverBg={theme.greenSoft}
        style={{ flexDirection: "row", gap: 5, alignItems: "center", justifyContent: "center",
          minHeight: 40, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1.5,
          borderColor: theme.ink, backgroundColor: theme.surface }}>
        <Icon name={featured ? "swap-horizontal" : "star-outline"} size={16} color={theme.greenDark}/>
        <Text style={{ color: theme.greenDark, fontSize: 13, fontWeight: "800" }}>
          {featured ? "변경 · 해제" : featuredTripId ? "대표 여행 변경" : "대표 여행 설정"}
        </Text>
      </TossPressable>
      {isWide && <TossButton solid small title="새 여행" icon="plus" onPress={() => addForScope(selectedProvince || undefined)}/>}
    </View>
    <TravelPass overseas={isOverseas} small={width < 380} trip={resumeTrip} metrics={resume}
      onPress={() => resumeTrip ? select(resumeTrip) : addForScope()}/>
  </>;

  const journeysColumn = (
    <View style={{ minWidth: 0, gap: 14 }}>
      <View style={row}>
        <Text style={{...display,fontSize:23,paddingTop:4}}>여행 목록</Text>
        {isWide&&query.trim()?<TossButton small solid icon="plus" title="새 여행" onPress={()=>addForScope(selectedProvince||undefined)}/>:<Text style={{fontSize:13,color:theme.inkSub,fontWeight:"700"}}>준비 중 {activeCount}건</Text>}
      </View>
      {/* PC 전용: 1일차 핵심 일정 미리보기 */}
      {isWide && resumeTrip && resumeDay1Spots.length > 0 && !query.trim() && filter === "전체" && (
        <View style={{ gap: 10 }}>
          <View style={row}>
            <Text style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub }}>
              {resumeTrip.name} · 1일차 일정 미리보기
            </Text>
            <Pressable onPress={() => select(resumeTrip)}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>전체 보기</Text>
            </Pressable>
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
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: theme.surface,
                borderRadius: 14,
                paddingHorizontal: 14,
                flex: isTablet ? 1 : undefined,
                maxWidth: isTablet ? 300 : undefined,
                ...cardShadow,
              }}
            >
              <Icon name="search" size={16} color={theme.gray} />
              <TextInput
                value={query}
                onChangeText={Q}
                accessibilityLabel="여행 검색"
                placeholder="여행지, 지역으로 찾기"
                placeholderTextColor={theme.gray}
                style={{ flex: 1, minWidth: 0, minHeight: 42, fontSize: 13.5, color: theme.ink }}
              />
              {(!!query || (searchOpen && trips.length < 6)) && (
                <Pressable
                  onPress={() => {
                    Q("");
                    setSearchOpen(false);
                  }}
                  accessibilityLabel="검색 닫기"
                  hitSlop={8}
                >
                  <Icon name="x" size={15} color={theme.gray} />
                </Pressable>
              )}
            </View>
          )}

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View
              style={{
                flexDirection: "row",
                backgroundColor: theme.inputBg,borderWidth:1.4,borderColor:theme.ink,
                padding: 3,
                borderRadius: 11,
                gap: 2,
              }}
            >
              {["전체", "국내", "해외"].map((scope) => {
                const active = scopeTab === scope;
                return (
                  <Pressable
                    key={scope}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    onPress={() => switchScope(scope)}
                    style={{
                      paddingHorizontal: width<360?5:width<415?8:12,
                      paddingVertical: 9,
                      borderRadius: 9,
                      backgroundColor: active ? theme.gold : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: active ? "700" : "600",
                        color: active ? theme.ink : theme.inkSub,
                      }}
                    >
                      {scope}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              {["전체", "준비 중", "다녀온 여행"].map((st) => {
                const active = filter === st;
                const label = st === "다녀온 여행" ? "다녀옴" : st;
                return (
                  <Pressable
                    key={st}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => F(st)}
                    style={{
                      paddingHorizontal: width<360?4:width<415?6:10,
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
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
              {!searchOpen && !query.trim() && trips.length < 6 && (
                <TossPressable
                  accessibilityLabel="여행 검색 열기"
                  onPress={() => setSearchOpen(true)}
                  hoverBg="#EDDEBD"
                  style={{
                    width: 32,
                    height: 32,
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

      {/* 날짜별 여행 기록 */}
      {timelineGroups.length > 0 ? (
        <View style={{ gap: 20 }}>
          {timelineGroups.map((group) => (
            <View key={group.key} style={{ gap: 8 }}>
              <View style={{ ...row, paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink }}>
                  {group.title}
                </Text>
                <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>
                  {group.items.length}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: theme.surface,
                  borderRadius: 14,
                  paddingHorizontal: 16,
                  paddingVertical: 4,
                  ...cardShadow,
                }}
              >
                {group.items.map((t, idx) =>
                  t.isMapVisit ? (
                    <MapVisitRow
                      key={t.id}
                      visit={t}
                      onPress={() => focusCityOnMap(t.cityId)}
                      last={idx === group.items.length - 1}
                    />
                  ) : (
                    <MinimalTripRow
                      key={t.id}
                      trip={t}
                      featured={t.id === featuredTripId}
                      onPress={() => select(t)}
                      last={idx === group.items.length - 1}
                    />
                  ),
                )}
              </View>
            </View>
          ))}

          {visibleList.length < list.length && (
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
                전체 {list.length}개 보기
              </Text>
            </TossPressable>
          )}
        </View>
      ) : (
        <View style={{ paddingVertical: 44, alignItems: "center", gap: 12 }}>
          <Icon name="compass" size={28} color={theme.gray} />
          <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>
            {scopedTrips.length ? "조건에 맞는 여행이 없어요" : "아직 여행이 없어요"}
          </Text>
          <Text style={{ fontSize: 13, lineHeight: 20, color: theme.inkSub, textAlign: "center" }}>
            {scopedTrips.length ? "검색어나 필터를 바꿔 보세요" : isWide ? "새 여행을 눌러 일정을 추가하세요" : "+ 버튼으로 여행을 추가할 수 있어요"}
          </Text>
          {scopedTrips.length > 0 && (
            <TossButton
              small
              title="필터 초기화"
              onPress={() => {
                Q("");
                F("전체");
              }}
            />
          )}
        </View>
      )}
    </View>
  );

  const calendarColumn = (
    <TravelCalendarPanel
      trips={trips}
      visitedCityMeta={visitedCityMeta}
      onOpenTrip={select}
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
      <Strip title="발자취" code="STICKER BOOK" icon="earth" color={theme.blue}/>
      <StickerPanel
        trips={trips}
        visitedCities={visitedCities}
        visitedCityMeta={visitedCityMeta}
        selectedProvince={selectedProvince}
        onSelectProvince={setSelectedProvince}
        onSelectMapVisit={(cityId) => focusCityOnMap(cityId)}
        onOpenTrip={select}
        onCreateInProvince={addForScope}
        embedded
        compact={isWide}
      />
      {(isWide || scopeTab !== "해외") && (
        <KoreaCityMap
          trips={trips.filter((t) => !isOverseasTrip(t))}
          visitedCities={visitedCities}
          visitedCityMeta={visitedCityMeta}
          onToggleVisited={onToggleVisited}
          onVisitPhotos={onVisitPhotos}
          onOpenTrip={select}
          onCreateInCity={(prov, city) => add(prov, "domestic", city)}
          focusedProvince={selectedProvince}
          focusRequest={mapFocus}
          onSelectProvince={setSelectedProvince}
          embedded
          compact={isWide}
        />
      )}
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
        {(homeTab === "trips" || (isWide && homeTab !== "calendar")) && !query.trim() && (
          <View style={{ marginHorizontal:isTablet?0:-18,marginBottom:16 }}>
            <View style={{backgroundColor:theme.sky, borderBottomWidth:2,borderColor:theme.ink,
              ...(isTablet?{borderWidth:2,borderRadius:18,marginTop:22,overflow:"hidden"}:{}),
              flexDirection:isWide?"row":"column",alignItems:"center",justifyContent:"space-evenly"}}>
              <Suitcase width={Math.min(width-(isTablet?64:0),isWide?width*.45:540)}/>
              {isWide && <View style={{ width: "44%", gap: 8 }}>{pass}</View>}
            </View>
            {!isWide && <View style={{ marginHorizontal: isTablet ? 8 : 18, marginTop: 12, gap: 6 }}>{pass}</View>}
          </View>
        )}
        {((isWide?homeTab==="calendar":homeTab!=="trips")||!!query.trim())&&<View style={{height:18}}/>}
        {isWide ? (
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 28 }}>
            <View style={{ flex: 1, minWidth: 0, gap: 18 }}>
              <View
                style={{
                  flexDirection: "row",
                  alignSelf: "flex-start",
                  backgroundColor: theme.inputBg,borderWidth:1.4,borderColor:theme.ink,
                  padding: 3,
                  borderRadius: 12,
                  gap: 2,
                }}
              >
                {[
                  { id: "trips", label: "여행 목록", icon: "compass" },
                  { id: "calendar", label: "여행 캘린더", icon: "calendar" },
                ].map((tab) => {
                  const active = (homeTab === "calendar" ? "calendar" : "trips") === tab.id;
                  return (
                    <Pressable
                      key={tab.id}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      onPress={() => switchTab(tab.id)}
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 6,
                        paddingHorizontal: 14,
                        paddingVertical: 7,
                        borderRadius: 10,
                        backgroundColor: active ? theme.gold : "transparent",
                      }}
                    >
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
                    </Pressable>
                  );
                })}
              </View>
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

      <FeaturedTripPicker trips={trips} featuredTripId={featuredTripId} wide={isWide}
        visible={pickerOpen} onClose={() => setPickerOpen(false)}
        onPick={id => {
          if (id && !scopedTrips.some(t => t.id === id)) switchScope("전체");
          onFeature(id);
        }}/>
      {!isWide && (
        <FloatingTabs
          tabs={[
            { id: "trips", label: "여행", icon: "compass" },
            { id: "calendar", label: "캘린더", icon: "calendar" },
            { id: "footprints", label: "발자취", icon: "map" },
          ]}
          value={homeTab}
          onChange={switchTab}
          onAdd={() => addForScope(homeTab === "footprints" ? selectedProvince || undefined : undefined)}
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
  const [rateNotice, setRateNotice] = useState("");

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
    setRateNotice("");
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
      setRateNotice("최신 환율을 반영했어요");
    } catch {
      setRateNotice("환율을 불러오지 못했어요. 직접 입력해 주세요.");
    } finally {
      setRateLoading(false);
    }
  };

  const saveCustomRate = () => {
    if (!currency || !onUpdateExchangeRate) return;
    const unit = currency.rateUnit || 1;
    const val = Number(String(rateDraft || "").replace(/,/g, "").trim());
    if (!Number.isFinite(val) || val <= 0) {
      setRateNotice("올바른 숫자를 입력해 주세요.");
      return;
    }
    onUpdateExchangeRate(val / unit);
    setEditingRate(false);
    setRateNotice("환율을 저장했어요");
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
              <View
                style={{
                  flexDirection: "row",
                  backgroundColor: theme.inputBg,borderWidth:1.4,borderColor:theme.ink,
                  padding: 2,
                  borderRadius: 99,
                }}
              >
                {[
                  { id: "KRW", label: "원화" },
                  { id: "LOCAL", label: currency.code },
                ].map((opt) => {
                  const active = displayMode === opt.id;
                  return (
                    <Pressable
                      key={opt.id}
                      accessibilityRole="button"
                      onPress={() => setDisplayMode(opt.id)}
                      style={{
                        paddingHorizontal: 9,
                        paddingVertical: 4,
                        borderRadius: 99,
                        backgroundColor: active ? theme.gold : "transparent",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: "700",
                          color: active ? theme.ink : theme.inkSub,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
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
            <View
              style={{
                height: 8,
                borderRadius: 99,
                backgroundColor: "#F4E9D3",
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${Math.round(ratio * 100)}%`,
                  height: "100%",
                  borderRadius: 99,
                  backgroundColor: overBudget ? theme.danger : "#195951",
                }}
              />
            </View>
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
          {trip.basic.people}명 기준 · 1인당{" "}
          {fmtPrimary(Math.round(spent / Math.max(1, trip.basic.people)))}
          {prepAmount > 0 ? ` · 사전 준비 ${fmtPrimary(prepAmount)}` : ""}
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
                환율 · {formatRateLabel(currency)}
              </Text>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Pressable
                  accessibilityRole="button"
                  disabled={rateLoading}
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
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const unit = currency.rateUnit || 1;
                    const currentVal = currency.rate * unit;
                    setRateDraft(String(currentVal >= 100 ? Math.round(currentVal) : Number(currentVal.toFixed(1))));
                    setEditingRate((v) => !v);
                    setRateNotice("");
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
                </Pressable>
              </View>
            </View>
            {editingRate && (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>
                  {(currency.rateUnit || 1).toLocaleString("ko-KR")} {currency.code} =
                </Text>
                <TextInput
                  value={rateDraft}
                  onChangeText={setRateDraft}
                  keyboardType="decimal-pad"
                  placeholder="원"
                  placeholderTextColor={theme.gray}
                  style={{
                    flex: 1,
                    minHeight: 36,
                    backgroundColor: theme.surface,
                    borderRadius: 9,
                    paddingHorizontal: 10,
                    fontSize: 13,
                    color: theme.ink,
                    fontVariant: ["tabular-nums"],
                  }}
                />
                <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>원</Text>
                <TossButton small solid title="저장" onPress={saveCustomRate} style={{ minHeight: 36, paddingHorizontal: 12, borderRadius: 9 }} />
              </View>
            )}
            {!!rateNotice && (
              <Text style={{ fontSize: 11.5, fontWeight: "600", color: theme.greenDark }}>
                {rateNotice}
              </Text>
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
                      {[x.category, x.memo].filter(Boolean).join(" · ")}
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
            width: 34,
            height: 34,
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
            width: 34,
            height: 34,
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

      <View style={{ gap: 4 }}>
        {Array.from({ length: cells.length / 7 }, (_, weekIdx) => (
          <View key={weekIdx} style={{ flexDirection: "row" }}>
            {cells.slice(weekIdx * 7, weekIdx * 7 + 7).map((ymd, colIdx) => {
              if (!ymd) {
                return <View key={"empty-" + colIdx} style={{ flex: 1, height: 34 }} />;
              }
              const dayNum = Number(ymd.slice(8, 10));
              const isStart = !!startDate && ymd === startDate;
              const isEnd = !!endDate && ymd === endDate;
              const inRange =
                !!startDate && !!endDate && ymd > startDate && ymd < endDate;
              const isToday = ymd === today.ymd;
              const isEdge = isStart || isEnd;

              return (
                <Pressable
                  key={ymd}
                  accessibilityRole="button"
                  accessibilityLabel={formatDateLabel(ymd)}
                  onPress={() => onPickDate(ymd)}
                  style={{
                    flex: 1,
                    height: 34,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      inRange ||
                      (isStart && endDate && endDate !== startDate) ||
                      (isEnd && startDate && endDate !== startDate)
                        ? theme.greenSoft
                        : "transparent",
                    borderTopLeftRadius: isStart ? 99 : 0,
                    borderBottomLeftRadius: isStart ? 99 : 0,
                    borderTopRightRadius: isEnd ? 99 : 0,
                    borderBottomRightRadius: isEnd ? 99 : 0,
                  }}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 99,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: isEdge ? theme.green : "transparent",
                      borderWidth: isToday && !isEdge ? 1.5 : 0,
                      borderColor: theme.green,
                    }}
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
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>

      <Text style={{ fontSize: 11, color: theme.gray, textAlign: "center" }}>
        {canChangeCount
          ? pickingEnd
            ? "돌아오는 날짜를 누르면 기간이 자동 계산돼요 (최대 14일)"
            : "출발일과 종료일을 차례로 눌러 기간을 정해요"
          : `출발일을 고르면 기존 ${dayCount}일 일정으로 맞춰져요`}
      </Text>
    </View>
  );
}

export function TripForm({ values, onChange, areas, edit = false }) {
  const [calendarOpen, setCalendarOpen] = useState(true);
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
      setField({ date: ymd, count: "1" });
      setPickingEnd(true);
      return;
    }
    const diff = diffDaysYmd(startDate, ymd);
    if (diff < 0) {
      setField({ date: ymd, count: "1" });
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
  const inputStyle = {
    fontSize: 16,
    minHeight: 48,
    fontWeight: "600",
    color: theme.ink,
    backgroundColor: theme.inputBg,
    borderRadius: 16,
    paddingHorizontal: 15,
    paddingVertical: 13,
  };

  const detailSummary = [
    `${peopleCount}명`,
    values.departure ? `${values.departure} 출발` : null,
    Number(values.budget || 0) > 0 ? `예산 ${money(values.budget)}` : null,
    values.status,
  ]
    .filter(Boolean)
    .join(" · ");

  const isOverseas = values.scope === "overseas";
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
        <Text style={labelStyle}>{isOverseas ? "국가·지역" : "시·도 선택"}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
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
        </View>
        {!isOverseas && cityOptions.length > 0 && (
          <View style={{ gap: 8 }}>
            <Text style={labelStyle}>{values.province} 시·군</Text>
            <TossPressable
              accessibilityLabel={citySelected ? citySelected + " 변경" : "시·군 선택"}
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
                {citySelected || (customCity ? "직접 입력" : "시·군 선택")}
              </Text>
              <Icon name={cityOpen ? "chevron-up" : "chevron-down"} size={18} color={theme.inkSub} />
            </TossPressable>
            {cityOpen && (
              <View style={{
                borderWidth: 1,
                borderColor: theme.line,
                borderRadius: 16,
                backgroundColor: theme.surface,
                overflow: "hidden",
              }}>
                <View style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 8,
                  margin: 10,
                  paddingHorizontal: 12,
                  backgroundColor: theme.inputBg,
                  borderRadius: 12,
                  minHeight: 48,
                }}>
                  <Icon name="search" size={17} color={theme.gray} />
                  <TextInput
                    accessibilityLabel={values.province + " 시·군 검색"}
                    value={cityQuery}
                    onChangeText={setCityQuery}
                    placeholder="예: 전주, 여수, 수원"
                    placeholderTextColor={theme.gray}
                    autoCorrect={false}
                    returnKeyType="search"
                    style={{ flex: 1, minWidth: 0, minHeight: 48, fontSize: 16, color: theme.ink }}
                  />
                  {!!cityQuery && (
                    <TossPressable
                      accessibilityLabel="시·군 검색어 지우기"
                      onPress={() => setCityQuery("")}
                      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}
                    >
                      <Icon name="x" size={17} color={theme.gray} />
                    </TossPressable>
                  )}
                </View>
                <ScrollView
                  nestedScrollEnabled
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 264 }}
                  accessibilityLabel="시·군 검색 결과"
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
            )}
          </View>
        )}
        <Text style={labelStyle}>{isOverseas ? "어느 도시로 떠나나요?" : "여행 이름"}</Text>
        <TextInput
          accessibilityLabel="여행지"
          value={String(values.name ?? "")}
          onChangeText={(v) => setField({ name: v })}
          placeholder={isOverseas ? "예: 도쿄, 오사카, 방콕, 파리" : "예: 강릉, 여수, 경주"}
          placeholderTextColor={theme.gray}
          style={inputStyle}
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
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setField({ date: "" });
                  setPickingEnd(false);
                }}
                style={{ minHeight: 44, justifyContent: "center" }}
              >
                <Text style={{ fontSize: 13, fontWeight: "600", color: theme.gray }}>
                  날짜 지우기
                </Text>
              </Pressable>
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
          <Badge label={durationLabel} tone={startDate ? "green" : "neutral"} />
          <Icon name={calendarOpen ? "chevron-up" : "chevron-down"} size={16} color={theme.inkSub} />
        </TossPressable>

        {calendarOpen && (
          <CalendarRangePicker
            startDate={startDate}
            dayCount={dayCount}
            canChangeCount={!edit}
            pickingEnd={pickingEnd}
            onPickDate={handlePickDate}
          />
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
                  width: 28,
                  height: 28,
                  borderRadius: 9,
                  backgroundColor: theme.surface,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="minus" size={14} color={theme.ink} />
              </TossPressable>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "800",
                  color: theme.ink,
                  minWidth: 28,
                  textAlign: "center",
                }}
              >
                {dayCount}일
              </Text>
              <TossPressable
                accessibilityLabel="일수 늘리기"
                onPress={() => setDays(dayCount + 1)}
                style={{
                  width: 28,
                  height: 28,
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
          accessibilityLabel={detailsOpen ? "인원·출발지·예산 설정 접기" : "인원·출발지·예산 설정 펼치기"}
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
              인원·출발지·예산 {detailsOpen ? "" : "(선택)"}
            </Text>
            <Text numberOfLines={1} style={{ fontSize: 12, color: theme.gray }}>
              {detailSummary}
            </Text>
          </View>
          <Icon
            name={detailsOpen ? "chevron-up" : "chevron-down"}
            size={18}
            color={theme.inkSub}
          />
        </TossPressable>

        {detailsOpen && (
          <View style={{ gap: 16, paddingTop: 4 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ flex: 1, gap: 7 }}>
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
                      width: 34,
                      height: 34,
                      borderRadius: 11,
                      backgroundColor: theme.surface,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon name="minus" size={15} color={theme.ink} />
                  </TossPressable>
                  <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink }}>
                    {peopleCount}명
                  </Text>
                  <TossPressable
                    accessibilityLabel="인원 늘리기"
                    onPress={() =>
                      setField({ people: String(Math.min(99, peopleCount + 1)) })
                    }
                    style={{
                      width: 34,
                      height: 34,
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

              <View style={{ flex: 1.3, gap: 7 }}>
                <Text style={labelStyle}>출발지</Text>
                <TextInput
                  accessibilityLabel="출발지"
                  value={String(values.departure ?? "")}
                  onChangeText={(v) => setField({ departure: v })}
                  placeholder="예: 전주, 서울"
                  placeholderTextColor={theme.gray}
                  style={inputStyle}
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
                      <Pressable
                        key={b.label}
                        accessibilityRole="button"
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
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <TextInput
                accessibilityLabel="예산 (원)"
                value={String(values.budget ?? "")}
                onChangeText={(v) =>
                  setField({ budget: v.replace(/[^\d]/g, "") || "0" })
                }
                keyboardType="number-pad"
                placeholder="0"
                placeholderTextColor={theme.gray}
                style={inputStyle}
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
          </View>
        )}
      </View>
    </View>
  );
}

export { default as PlacePicker } from "./PlaceSearch";
