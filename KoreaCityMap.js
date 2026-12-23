import React, { useMemo, useState } from "react";
import { View, Text, ScrollView, Pressable } from "react-native";
import Svg, { Path, Text as SvgText } from "react-native-svg";
import { theme, TossPressable, TossButton, AppIcon as Icon } from "./ui";

const mapData = require("./koreaCitiesMap.json");

const METRO_PROVINCES = new Set([
  "서울",
  "부산",
  "대구",
  "인천",
  "광주",
  "대전",
  "울산",
  "세종",
]);

const ZOOM_PROVINCES = [
  "전국",
  "경기",
  "강원",
  "충북",
  "충남",
  "전북",
  "전남",
  "경북",
  "경남",
  "제주",
];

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

export default function KoreaCityMap({
  trips = [],
  visitedCities = [],
  onToggleVisited,
  onOpenTrip,
  onCreateInCity,
  compact = false,
}) {
  const [zoomProv, setZoomProv] = useState("전국");
  const [selectedId, setSelectedId] = useState(null);
  const [hoveredId, setHoveredId] = useState(null);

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

  const activeViewBox =
    zoomProv !== "전국" && mapData.provinceViewBoxes[zoomProv]
      ? mapData.provinceViewBoxes[zoomProv]
      : mapData.viewBox;

  const vbParts = activeViewBox.split(" ").map(Number);
  const vbWidth = vbParts[2] || mapData.width;
  const vbHeight = vbParts[3] || mapData.height;
  const aspectRatio = vbWidth / vbHeight;

  const selectedCity = useMemo(
    () => mapData.cities.find((c) => c.id === selectedId) || null,
    [selectedId],
  );
  const hoveredCity = useMemo(
    () => mapData.cities.find((c) => c.id === hoveredId) || null,
    [hoveredId],
  );

  const handleCityPress = (cityObj) => {
    if (zoomProv === "전국" && !METRO_PROVINCES.has(cityObj.province)) {
      // 전국 뷰에서 도 지역을 누르면 해당 도를 확대하면서 그 시·군을 바로 선택한다.
      setZoomProv(cityObj.province);
      setSelectedId(cityObj.id);
      return;
    }
    setSelectedId((cur) => (cur === cityObj.id ? null : cityObj.id));
  };

  const selectedTripInfo = selectedCity ? tripCityStats[selectedCity.id] : null;
  const isSelectedManual = selectedCity ? manualVisitedSet.has(selectedCity.id) : false;
  const isSelectedTripDone = !!(selectedTripInfo && selectedTripInfo.visited > 0);
  const isSelectedVisited = isSelectedManual || isSelectedTripDone;

  const zoomCities = useMemo(() => {
    if (zoomProv === "전국") return [];
    return mapData.cities.filter((c) => c.province === zoomProv);
  }, [zoomProv]);

  const labelFontSize = Math.max(5.5, Math.min(10, vbWidth / 34));

  return (
    <View
      style={{
        backgroundColor: theme.surface,
        borderRadius: 20,
        padding: compact ? 18 : 20,
        borderWidth: 1,
        borderColor: theme.line,
        gap: 12,
      }}
    >
      {/* 헤더 + 진행률 */}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink, letterSpacing: -0.3 }}>
            대한민국 여행 지도
          </Text>
          <Text style={{ fontSize: 12, color: theme.inkSub, fontVariant: ["tabular-nums"] }}>
            {summary.visited} / {summary.total}개 시·군 ({summary.pct}%)
          </Text>
        </View>
        {zoomProv !== "전국" ? (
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
              gap: 4,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 99,
              backgroundColor: theme.greenSoft,
            }}
          >
            <Icon name="chevron-left" size={13} color={theme.greenDark} />
            <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>전국</Text>
          </TossPressable>
        ) : (
          <View
            style={{
              backgroundColor: theme.greenSoft,
              paddingHorizontal: 10,
              paddingVertical: 5,
              borderRadius: 99,
            }}
          >
            <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark, fontVariant: ["tabular-nums"] }}>
              다녀옴 {summary.visited}
            </Text>
          </View>
        )}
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

      {/* 도별 빠른 확대 칩 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 6, paddingVertical: 2 }}
      >
        {ZOOM_PROVINCES.map((p) => {
          const active = zoomProv === p;
          return (
            <Pressable
              key={p}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setZoomProv(p);
                setSelectedId(null);
              }}
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: 8,
                backgroundColor: active ? theme.greenSoft : theme.inputBg,
              }}
            >
              <Text
                style={{
                  fontSize: 11.5,
                  fontWeight: active ? "700" : "600",
                  color: active ? theme.greenDark : theme.inkSub,
                }}
              >
                {p}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* 시·군 단위 SVG 지도 */}
      <View
        style={{
          backgroundColor: "#F5F8F4",
          borderRadius: 16,
          padding: 10,
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: zoomProv === "전국" ? (compact ? 250 : 320) : 320,
            aspectRatio: Math.max(0.62, Math.min(1.5, aspectRatio)),
          }}
        >
          <Svg width="100%" height="100%" viewBox={activeViewBox}>
            {mapData.cities.map((c) => {
              const inFocusProv = zoomProv === "전국" || c.province === zoomProv;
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
                ? "#181C19"
                : inFocusProv
                  ? "#FFFFFF"
                  : "#E5EAE3";
              const strokeWidth = isSelected
                ? Math.max(1.2, vbWidth / 220)
                : Math.max(0.55, vbWidth / 520);

              return (
                <Path
                  key={c.id}
                  d={c.d}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeLinejoin="round"
                  onPress={() => handleCityPress(c)}
                  onMouseEnter={() => setHoveredId(c.id)}
                  onMouseLeave={() => setHoveredId((cur) => (cur === c.id ? null : cur))}
                />
              );
            })}

            {/* 도 확대 시 각 시·군 이름 라벨 표시 */}
            {zoomProv !== "전국" &&
              zoomCities.map((c) => {
                const st = tripCityStats[c.id];
                const isVisited = manualVisitedSet.has(c.id) || (st && st.visited > 0);
                return (
                  <SvgText
                    key={c.id + "-lbl"}
                    x={c.cx}
                    y={c.cy}
                    fill={isVisited ? "#FFFFFF" : "#2D362F"}
                    fontSize={labelFontSize}
                    fontWeight="700"
                    textAnchor="middle"
                    alignmentBaseline="central"
                    onPress={() => handleCityPress(c)}
                  >
                    {shortCityLabel(c.city)}
                  </SvgText>
                );
              })}
          </Svg>
        </View>

        {/* 범례 */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 14,
            marginTop: 8,
          }}
        >
          {[
            { label: "다녀온 곳", color: "#44AD53" },
            { label: "예정", color: "#F6AD55" },
            { label: "미방문", color: "#DCE3DA" },
          ].map((item) => (
            <View key={item.label} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
              <View style={{ width: 8, height: 8, borderRadius: 99, backgroundColor: item.color }} />
              <Text style={{ fontSize: 11, color: theme.inkSub, fontWeight: "600" }}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* 선택한 시·군 체크 / 여행 만들기 패널 */}
      {selectedCity ? (
        <View
          style={{
            backgroundColor: theme.surfaceTint,
            borderRadius: 14,
            borderWidth: 1,
            borderColor: theme.line,
            padding: 13,
            gap: 10,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 14.5, fontWeight: "800", color: theme.ink }}>
                {selectedCity.province === selectedCity.city
                  ? selectedCity.city
                  : `${selectedCity.province} · ${selectedCity.city}`}
              </Text>
              <Text style={{ fontSize: 12, color: theme.inkSub }}>
                {isSelectedVisited
                  ? isSelectedTripDone
                    ? `완료한 여행 ${selectedTripInfo.visited}개`
                    : "다녀온 곳으로 체크됨"
                  : selectedTripInfo?.planned
                    ? `예정된 여행 ${selectedTripInfo.planned}개`
                    : "아직 안 가본 시·군이에요"}
              </Text>
            </View>
            <TossPressable
              accessibilityLabel="선택 해제"
              onPress={() => setSelectedId(null)}
              style={{ width: 28, height: 28, borderRadius: 99, backgroundColor: theme.inputBg, alignItems: "center", justifyContent: "center" }}
            >
              <Icon name="x" size={14} color={theme.inkSub} />
            </TossPressable>
          </View>

          <View style={{ flexDirection: "row", gap: 8 }}>
            {onToggleVisited && (
              <TossButton
                small
                solid={!isSelectedManual}
                title={isSelectedManual ? "체크 해제" : "다녀왔어요"}
                icon={isSelectedManual ? "check-circle" : "check"}
                onPress={() => onToggleVisited(selectedCity.id)}
                style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
              />
            )}
            {selectedTripInfo?.trips?.length === 1 && onOpenTrip ? (
              <TossButton
                small
                title="여행 열기"
                icon="arrow-right"
                onPress={() => onOpenTrip(selectedTripInfo.trips[0])}
                style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
              />
            ) : (
              onCreateInCity && (
                <TossButton
                  small
                  title="여행 만들기"
                  icon="plus"
                  onPress={() => onCreateInCity(selectedCity.province, selectedCity.city)}
                  style={{ flex: 1, minHeight: 38, borderRadius: 10 }}
                />
              )
            )}
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2 }}>
          <Text style={{ fontSize: 11.5, color: theme.gray }}>
            {hoveredCity
              ? hoveredCity.province === hoveredCity.city
                ? hoveredCity.city
                : `${hoveredCity.province} · ${hoveredCity.city}`
              : zoomProv === "전국"
                ? "도를 누르면 시·군으로 확대돼요"
                : `${zoomProv} 시·군을 눌러 방문 체크하세요`}
          </Text>
          <Text style={{ fontSize: 11.5, fontWeight: "700", color: theme.greenDark }}>
            시·군 눌러 체크
          </Text>
        </View>
      )}
    </View>
  );
}
