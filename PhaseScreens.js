import React, { useMemo, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable } from "react-native";
import Svg, { Path } from "react-native-svg";
import Icon from "@expo/vector-icons/Feather";
import { theme, cardShadow, TossPressable, TossButton, ChipBar, Badge, SegmentedControl } from "./ui";

const OVERSEAS_AREAS = ["일본", "대만", "태국", "베트남", "싱가포르", "홍콩", "미국", "유럽", "기타 해외"];
function isOverseasTrip(t) {
  return t?.scope === "overseas" || OVERSEAS_AREAS.includes(t?.province);
}

const maps = require("./maps.json");
const { offset, total } = require("./model");

const MAP_ID_TO_PROVINCE = {
  서울특별시: "서울",
  부산광역시: "부산",
  대구광역시: "대구",
  인천광역시: "인천",
  광주광역시: "광주",
  대전광역시: "대전",
  울산광역시: "울산",
  세종특별자치시: "세종",
  경기도: "경기",
  강원도: "강원",
  충청북도: "충북",
  충청남도: "충남",
  전라북도: "전북",
  전라남도: "전남",
  경상북도: "경북",
  경상남도: "경남",
  제주특별자치도: "제주",
};

const CATEGORY_ICONS = {
  교통: "navigation",
  식비: "coffee",
  카페: "coffee",
  숙박: "home",
  관광: "camera",
  쇼핑: "shopping-bag",
  기타: "tag",
};

const money = (n) => Number(n || 0).toLocaleString("ko-KR") + "원";
const muted = { fontSize: 13, color: theme.inkSub, lineHeight: 20 };
const box = {
  backgroundColor: theme.surface,
  borderRadius: 24,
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
const title = { fontSize: 18, fontWeight: "800", color: theme.ink, letterSpacing: -0.3 };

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
  const isCompleted = t.basic?.status === "여행 완료";
  const isOngoing = delta !== null && delta <= 0 && -delta < days.length;
  const dayIndex = isOngoing ? Math.min(days.length - 1, Math.max(0, -delta)) : 0;
  const targetItems = days[dayIndex]?.items || [];
  const nextPlace =
    targetItems.find((x) => !x.completed)?.place || targetItems[0]?.place || "";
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
    duration,
    ddayLabel,
    ddayTone,
  };
}

function pickActiveTrip(trips, selectedId) {
  const upcoming = trips.filter((t) => t.basic?.status !== "여행 완료");
  if (!upcoming.length) return null;

  const ongoing = upcoming.find((t) => {
    const d = offset(t.basic?.travelDate || "");
    return d !== null && d <= 0 && -d < (t.days?.length || 1);
  });
  if (ongoing) return ongoing;

  const datedUpcoming = upcoming
    .map((t) => ({ t, d: offset(t.basic?.travelDate || "") }))
    .filter((x) => x.d !== null && x.d >= 0)
    .sort((a, b) => a.d - b.d);
  if (datedUpcoming.length) return datedUpcoming[0].t;

  const selected = upcoming.find((t) => t.id === selectedId);
  if (selected) return selected;

  const confirmed = upcoming.find((t) => t.basic?.status === "확정");
  if (confirmed) return confirmed;

  const planning = upcoming.find((t) => t.basic?.status === "계획 중");
  return planning || upcoming[0];
}

function KoreaTripMap({
  trips,
  selectedProvince,
  onSelectProvince,
  onOpenTrip,
  onCreateInProvince,
  compact = false,
}) {
  const [hovered, setHovered] = useState(null);

  const provinceStats = useMemo(() => {
    const stats = {};
    for (const t of trips) {
      const prov = t.province;
      if (!prov) continue;
      if (!stats[prov]) stats[prov] = { visited: 0, planned: 0, trips: [] };
      if (t.basic?.status === "여행 완료") stats[prov].visited += 1;
      else stats[prov].planned += 1;
      stats[prov].trips.push(t);
    }
    return stats;
  }, [trips]);

  const visitedCount = useMemo(
    () => Object.values(provinceStats).filter((s) => s.visited > 0).length,
    [provinceStats],
  );
  const plannedCount = useMemo(
    () => Object.values(provinceStats).filter((s) => s.planned > 0).length,
    [provinceStats],
  );

  const activeProv = selectedProvince || hovered;
  const activeInfo = activeProv ? provinceStats[activeProv] : null;

  return (
    <View style={{ ...box, padding: compact ? 18 : 22, gap: 14 }}>
      <View style={row}>
        <View style={{ gap: 2 }}>
          <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink, letterSpacing: -0.3 }}>
            내 여행 지도
          </Text>
          <Text style={{ fontSize: 12, color: theme.gray }}>
            지역을 눌러 필터하거나 새 여행을 시작해요
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Badge label={`방문 ${visitedCount}`} tone="green" />
          {plannedCount > 0 && (
            <Badge label={`예정 ${plannedCount}`} tone="warn" />
          )}
        </View>
      </View>

      <View
        style={{
          backgroundColor: "#F6FAF4",
          borderRadius: 18,
          paddingVertical: 12,
          paddingHorizontal: 8,
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <View
          style={{
            width: "100%",
            maxWidth: compact ? 250 : 310,
            aspectRatio: 800 / 759,
          }}
        >
          <Svg
            width="100%"
            height="100%"
            viewBox={maps.country.viewBox}
            preserveAspectRatio="xMidYMid meet"
          >
            {maps.country.paths.map((p, idx) => {
              const prov = MAP_ID_TO_PROVINCE[p.id] || p.id;
              const info = provinceStats[prov];
              const isSelected = selectedProvince === prov;
              const isHovered = hovered === prov;

              let fill = "#E6EFE1";
              if (info?.planned > 0 && info?.visited > 0) fill = "#49B838";
              else if (info?.planned > 0) fill = "#F0A055";
              else if (info?.visited > 0) fill = "#66CC48";

              if (isSelected) {
                fill = info?.planned > 0 && !info?.visited ? "#D96B27" : theme.greenDark;
              } else if (isHovered && !info) {
                fill = "#D2E5C7";
              }

              return (
                <Path
                  key={p.id + "-" + idx}
                  d={p.d}
                  fill={fill}
                  stroke={isSelected ? "#23531B" : "#FFFFFF"}
                  strokeWidth={isSelected ? 3.5 : 1.8}
                  strokeLinejoin="round"
                  onPress={() =>
                    onSelectProvince(selectedProvince === prov ? null : prov)
                  }
                  onMouseEnter={() => setHovered(prov)}
                  onMouseLeave={() => setHovered((cur) => (cur === prov ? null : cur))}
                />
              );
            })}
          </Svg>
        </View>

        <View
          style={{
            flexDirection: "row",
            flexWrap: "wrap",
            gap: 14,
            marginTop: 10,
            justifyContent: "center",
          }}
        >
          {[
            { color: "#F0A055", label: "예정·계획" },
            { color: "#66CC48", label: "다녀온 곳" },
            { color: "#E6EFE1", label: "미방문" },
          ].map((item) => (
            <View
              key={item.label}
              style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
            >
              <View
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 99,
                  backgroundColor: item.color,
                }}
              />
              <Text style={{ fontSize: 11, color: theme.inkSub, fontWeight: "600" }}>
                {item.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {selectedProvince ? (
        <View
          style={{
            backgroundColor: theme.surfaceTint,
            borderRadius: 16,
            padding: 14,
            gap: 12,
          }}
        >
          <View style={row}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontSize: 15, fontWeight: "800", color: theme.ink }}>
                {selectedProvince}
              </Text>
              <Text style={{ fontSize: 12, color: theme.inkSub }}>
                {activeInfo
                  ? `여행 ${activeInfo.trips.length}개 · 예정 ${activeInfo.planned} · 완료 ${activeInfo.visited}`
                  : "첫 여행을 시작할 수 있어요"}
              </Text>
            </View>
            <TossPressable
              accessibilityLabel="지역 선택 해제"
              onPress={() => onSelectProvince(null)}
              style={{ padding: 6, borderRadius: 99, backgroundColor: theme.bg }}
            >
              <Icon name="x" size={14} color={theme.inkSub} />
            </TossPressable>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {activeInfo?.trips.length === 1 && (
              <TossButton
                small
                solid
                title={`${activeInfo.trips[0].name} 열기`}
                icon="arrow-up-right"
                onPress={() => onOpenTrip(activeInfo.trips[0])}
                style={{ flex: 1 }}
              />
            )}
            <TossButton
              small
              solid={!activeInfo}
              title={`${selectedProvince} 여행 만들기`}
              icon="plus"
              onPress={() => onCreateInProvince(selectedProvince)}
              style={{ flex: 1 }}
            />
          </View>
        </View>
      ) : (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 2,
          }}
        >
          <Text style={{ fontSize: 12, color: theme.gray }}>
            {hovered
              ? `${hovered} · ${
                  activeInfo ? `${activeInfo.trips.length}개 여행` : "아직 안 가본 지역"
                }`
              : `총 ${trips.length}개 여행 · ${Object.keys(provinceStats).length}개 시도`}
          </Text>
          <Text style={{ fontSize: 12, color: theme.green, fontWeight: "700" }}>
            지역 눌러서 보기
          </Text>
        </View>
      )}
    </View>
  );
}

function HeroSlot({ trips, activeTrip, select, add, openSettings }) {
  if (trips.length === 0) {
    return (
      <View style={{ ...box, backgroundColor: theme.green, gap: 18 }}>
        <View style={{ gap: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: "#DFF6CC" }}>
            소요(逍遙) - 여행 파트너
          </Text>
          <Text
            style={{
              fontSize: 24,
              fontWeight: "800",
              color: "#FFFFFF",
              letterSpacing: -0.6,
            }}
          >
            첫 여행을 시작해 보세요
          </Text>
          <Text style={{ fontSize: 14, color: "#EFFBE5", lineHeight: 21 }}>
            지도에서 가고 싶은 지역을 누르거나 아래 버튼으로 바로 계획을 세울 수 있어요.
          </Text>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          <TossPressable
            onPress={() => add()}
            style={{
              backgroundColor: "#FFFFFF",
              borderRadius: 16,
              paddingHorizontal: 18,
              minHeight: 48,
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
            }}
          >
            <Icon name="plus" size={16} color={theme.green} />
            <Text style={{ fontSize: 15, fontWeight: "800", color: theme.green }}>
              첫 여행 만들기
            </Text>
          </TossPressable>
          {openSettings && (
            <TossPressable
              onPress={openSettings}
              style={{
                backgroundColor: "rgba(255,255,255,0.16)",
                borderRadius: 16,
                paddingHorizontal: 16,
                minHeight: 48,
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Icon name="download" size={15} color="#FFFFFF" />
              <Text style={{ fontSize: 14, fontWeight: "700", color: "#FFFFFF" }}>
                기존 여행 가져오기
              </Text>
            </TossPressable>
          )}
        </View>
      </View>
    );
  }

  if (!activeTrip) {
    const visitedProvinces = new Set(
      trips.filter((t) => t.basic?.status === "여행 완료").map((t) => t.province),
    ).size;
    return (
      <View style={{ ...box, paddingVertical: 20, gap: 14 }}>
        <View style={row}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: theme.green }}>
              지금 예정된 여행이 없어요
            </Text>
            <Text
              style={{
                fontSize: 21,
                fontWeight: "800",
                color: theme.ink,
                letterSpacing: -0.5,
              }}
            >
              다음 여행, 어디로 떠날까요?
            </Text>
            <Text style={{ fontSize: 13, color: theme.inkSub }}>
              다녀온 여행 {trips.length}개 · {visitedProvinces}개 시도 기록됨
            </Text>
          </View>
          <TossButton
            title="여행 만들기"
            icon="plus"
            solid
            small
            onPress={() => add()}
          />
        </View>
      </View>
    );
  }

  const m = tripMetrics(activeTrip);
  return (
    <View style={{ ...box, gap: 18 }}>
      <View style={row}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            flexWrap: "wrap",
            flex: 1,
          }}
        >
          <Badge label={m.ddayLabel} tone={m.ddayTone} />
          <Text style={{ fontSize: 13, fontWeight: "700", color: theme.green }}>
            {activeTrip.province} · {activeTrip.basic?.status}
          </Text>
        </View>
        <TossButton
          title="새 여행"
          icon="plus"
          small
          onPress={() => add()}
        />
      </View>

      <View style={{ gap: 5 }}>
        <Text
          style={{
            fontSize: 27,
            fontWeight: "800",
            color: theme.ink,
            letterSpacing: -0.7,
          }}
        >
          {activeTrip.name}
        </Text>
        <Text style={muted}>
          {activeTrip.basic?.travelDate || "날짜를 정해 보세요"} · {m.duration} ·{" "}
          {activeTrip.basic?.people || 1}명
          {activeTrip.basic?.departure ? ` · ${activeTrip.basic.departure} 출발` : ""}
        </Text>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        <View
          style={{
            flex: 1,
            minWidth: 105,
            backgroundColor: theme.surfaceTint,
            borderRadius: 16,
            padding: 14,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray }}>
            일정
          </Text>
          <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink }}>
            {m.itemCount}개
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 11, color: theme.inkSub }}>
            {m.nextPlace ? `다음 · ${m.nextPlace}` : "첫 일정을 추가해요"}
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            minWidth: 105,
            backgroundColor: theme.surfaceTint,
            borderRadius: 16,
            padding: 14,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray }}>
            준비물
          </Text>
          <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink }}>
            {m.checkTotal > 0 ? `${m.checkDone}/${m.checkTotal}` : "0개"}
          </Text>
          <Text style={{ fontSize: 11, color: theme.inkSub }}>
            {m.checkTotal > 0
              ? m.checkDone === m.checkTotal
                ? "모두 챙겼어요"
                : `${m.checkTotal - m.checkDone}개 남았어요`
              : "아직 비어 있어요"}
          </Text>
        </View>

        <View
          style={{
            flex: 1,
            minWidth: 105,
            backgroundColor: theme.surfaceTint,
            borderRadius: 16,
            padding: 14,
            gap: 4,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray }}>
            경비
          </Text>
          <Text
            numberOfLines={1}
            style={{ fontSize: 17, fontWeight: "800", color: theme.ink }}
          >
            {money(m.spent)}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 11, color: theme.inkSub }}>
            {m.budget > 0 ? `예산 ${money(m.budget)}` : "예산을 정할 수 있어요"}
          </Text>
        </View>
      </View>

      <TossButton
        title="이어서 계획하기"
        icon="arrow-right"
        solid
        onPress={() => select(activeTrip)}
        style={{ minHeight: 54, borderRadius: 16 }}
      />
    </View>
  );
}

function TripListRow({ trip, isFeatured, onPress, last }) {
  const m = tripMetrics(trip);
  return (
    <TossPressable
      accessibilityLabel={trip.name + " 여행 열기"}
      onPress={onPress}
      hoverBg="#F5FBF1"
      scaleTo={0.99}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingVertical: 15,
        paddingHorizontal: 10,
        marginHorizontal: -10,
        borderRadius: 16,
        borderBottomWidth: last ? 0 : 1,
        borderColor: theme.line,
      }}
    >
      <View
        style={{
          width: 44,
          height: 44,
          borderRadius: 999,
          backgroundColor: m.isCompleted ? theme.greenSoft : theme.warnSoft,
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon
          name={m.isCompleted ? "check" : "compass"}
          size={19}
          color={m.isCompleted ? theme.green : theme.warn}
        />
      </View>

      <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 6,
            flexWrap: "wrap",
          }}
        >
          <Text
            numberOfLines={1}
            style={{
              fontSize: 16,
              fontWeight: "800",
              color: theme.ink,
              letterSpacing: -0.3,
            }}
          >
            {trip.name}
          </Text>
          <Text style={{ fontSize: 12, fontWeight: "700", color: theme.green }}>
            {trip.province}
          </Text>
          {isFeatured && (
            <View
              style={{
                backgroundColor: theme.warnSoft,
                paddingHorizontal: 7,
                paddingVertical: 2,
                borderRadius: 99,
              }}
            >
              <Text style={{ fontSize: 10, fontWeight: "700", color: theme.warn }}>
                다가오는 여행
              </Text>
            </View>
          )}
        </View>

        <Text numberOfLines={1} style={{ fontSize: 12, color: theme.inkSub }}>
          {trip.basic?.travelDate || "날짜 미정"} · {m.duration} · 일정{" "}
          {m.itemCount}개 · 준비물 {m.checkDone}/{m.checkTotal}
          {m.spent > 0 ? ` · ${money(m.spent)}` : ""}
        </Text>
      </View>

      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Badge label={m.ddayLabel} tone={m.ddayTone} />
        <Icon name="chevron-right" size={17} color={theme.gray} />
      </View>
    </TossPressable>
  );
}

function OverseasOverviewCard({
  trips,
  selectedRegion,
  onSelectRegion,
  onCreateInRegion,
}) {
  const regionCounts = useMemo(() => {
    const map = {};
    for (const t of trips) {
      const key = t.province || "기타 해외";
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [trips]);

  const visitedCount = useMemo(
    () =>
      new Set(
        trips.filter((t) => t.basic?.status === "여행 완료").map((t) => t.province),
      ).size,
    [trips],
  );
  const plannedCount = useMemo(
    () =>
      new Set(
        trips.filter((t) => t.basic?.status !== "여행 완료").map((t) => t.province),
      ).size,
    [trips],
  );

  return (
    <View style={{ ...box, gap: 16 }}>
      <View style={row}>
        <View style={{ gap: 2 }}>
          <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink, letterSpacing: -0.3 }}>
            해외 여행 · Google Maps
          </Text>
          <Text style={{ fontSize: 12, color: theme.gray }}>
            해외 일정은 구글맵 검색으로 장소를 찾아요
          </Text>
        </View>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <Badge label={`방문 ${visitedCount}`} tone="green" />
          {plannedCount > 0 && <Badge label={`예정 ${plannedCount}`} tone="warn" />}
        </View>
      </View>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {OVERSEAS_AREAS.map((area) => {
          const count = regionCounts[area] || 0;
          const active = selectedRegion === area;
          return (
            <TossPressable
              key={area}
              onPress={() => onSelectRegion(active ? null : area)}
              hoverBg={active ? theme.greenDark : "#E5E8EB"}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 99,
                backgroundColor: active
                  ? theme.green
                  : count > 0
                    ? theme.greenSoft
                    : theme.inputBg,
              }}
            >
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: "700",
                  color: active ? "#FFFFFF" : count > 0 ? theme.green : theme.inkSub,
                }}
              >
                {area}
                {count > 0 ? ` ${count}` : ""}
              </Text>
            </TossPressable>
          );
        })}
      </View>

      <View
        style={{
          backgroundColor: theme.surfaceTint,
          borderRadius: 16,
          padding: 14,
          gap: 10,
        }}
      >
        <Text style={{ fontSize: 12, color: theme.inkSub, lineHeight: 18 }}>
          {selectedRegion
            ? `${selectedRegion} 여행을 필터링 중이에요. 바로 새 여행을 만들 수도 있어요.`
            : "국가나 권역을 눌러 해외 여행을 모아보거나 새 해외 여행을 시작해 보세요."}
        </Text>
        <TossButton
          small
          solid
          title={selectedRegion ? `${selectedRegion} 여행 만들기` : "해외 여행 만들기"}
          icon="plus"
          onPress={() => onCreateInRegion(selectedRegion || "일본")}
        />
      </View>
    </View>
  );
}

const RECOMMENDED_TRIPS = [
  {
    id: "rec-gyeongju",
    scope: "domestic",
    name: "경주",
    province: "경북",
    days: 2,
    tagline: "고즈넉한 한옥 거리와 야경 산책",
    themes: ["1박 2일", "힐링"],
    accent: "#1C7C66",
    accentSoft: "#E7F4F0",
    spots: [
      { time: "11:00", place: "황리단길", type: "산책", duration: "2시간", address: "경북 경주시 포석로 1080", position: [35.8375, 129.2097] },
      { time: "14:00", place: "대릉원", type: "관광", duration: "1시간 30분", address: "경북 경주시 황남동 31-1", position: [35.8391, 129.2127] },
      { time: "19:00", place: "동궁과 월지", type: "관광", duration: "1시간", address: "경북 경주시 원화로 102", position: [35.8347, 129.2266] },
    ],
  },
  {
    id: "rec-gangneung",
    scope: "domestic",
    name: "강릉",
    province: "강원",
    days: 2,
    tagline: "동해 바다와 커피, 시장 먹거리",
    themes: ["1박 2일", "힐링", "미식"],
    accent: "#1F6E8C",
    accentSoft: "#E6F2F6",
    spots: [
      { time: "11:00", place: "안목해변 커피거리", type: "카페", duration: "1시간 30분", address: "강원 강릉시 창해로14번길 20-1", position: [37.7726, 128.9473] },
      { time: "14:00", place: "경포호 산책길", type: "산책", duration: "1시간 30분", address: "강원 강릉시 저동", position: [37.7955, 128.9082] },
      { time: "17:30", place: "강릉 중앙시장", type: "식사", duration: "1시간 30분", address: "강원 강릉시 금성로 21", position: [37.7541, 128.8989] },
    ],
  },
  {
    id: "rec-yeosu",
    scope: "domestic",
    name: "여수",
    province: "전남",
    days: 2,
    tagline: "오동도 산책과 여수 밤바다",
    themes: ["1박 2일", "미식"],
    accent: "#2B7A78",
    accentSoft: "#E8F4F3",
    spots: [
      { time: "11:30", place: "오동도", type: "산책", duration: "2시간", address: "전남 여수시 수정동 산1-11", position: [34.7456, 127.7667] },
      { time: "15:00", place: "이순신광장", type: "관광", duration: "1시간", address: "전남 여수시 중앙동 385-6", position: [34.7401, 127.7366] },
      { time: "19:30", place: "돌산공원 야경", type: "관광", duration: "1시간", address: "전남 여수시 돌산읍 우두리 산1", position: [34.7294, 127.7478] },
    ],
  },
  {
    id: "rec-jeonju",
    scope: "domestic",
    name: "전주",
    province: "전북",
    days: 1,
    tagline: "한옥마을 골목과 가벼운 미식 당일치기",
    themes: ["당일치기", "미식"],
    accent: "#B85D2B",
    accentSoft: "#FCF0E8",
    spots: [
      { time: "10:30", place: "전주 한옥마을", type: "산책", duration: "2시간", address: "전북 전주시 완산구 기린대로 99", position: [35.8147, 127.1526] },
      { time: "13:30", place: "경기전", type: "관광", duration: "1시간", address: "전북 전주시 완산구 태조로 44", position: [35.8154, 127.1498] },
      { time: "16:30", place: "남부시장 청년몰", type: "식사", duration: "1시간 30분", address: "전북 전주시 완산구 풍남문1길 19-3", position: [35.8112, 127.1476] },
    ],
  },
  {
    id: "rec-busan",
    scope: "domestic",
    name: "부산",
    province: "부산",
    days: 2,
    tagline: "광안리 바다와 해운대 해변열차",
    themes: ["1박 2일", "미식"],
    accent: "#2563EB",
    accentSoft: "#EAF1FE",
    spots: [
      { time: "11:00", place: "광안리 해수욕장", type: "산책", duration: "1시간 30분", address: "부산 수영구 광안해변로 219", position: [35.1532, 129.1186] },
      { time: "14:00", place: "해운대 블루라인파크", type: "관광", duration: "1시간 30분", address: "부산 해운대구 청사포로 116", position: [35.1601, 129.1704] },
      { time: "18:00", place: "국제시장 · 깡통시장", type: "식사", duration: "2시간", address: "부산 중구 신창동4가", position: [35.1014, 129.0281] },
    ],
  },
  {
    id: "rec-jeju",
    scope: "domestic",
    name: "제주",
    province: "제주",
    days: 3,
    tagline: "오름과 바다 카페를 잇는 여유 일정",
    themes: ["힐링"],
    accent: "#0F766E",
    accentSoft: "#E6F5F3",
    spots: [
      { time: "10:00", place: "성산일출봉", type: "관광", duration: "1시간 30분", address: "제주 서귀포시 성산읍 성산리 1", position: [33.4581, 126.9426] },
      { time: "14:30", place: "애월 카페거리", type: "카페", duration: "1시간 30분", address: "제주 제주시 애월읍 애월로1길", position: [33.4628, 126.3106] },
      { time: "18:30", place: "동문재래시장", type: "식사", duration: "1시간 30분", address: "제주 제주시 관덕로14길 20", position: [33.5121, 126.5282] },
    ],
  },
  {
    id: "rec-fukuoka",
    scope: "overseas",
    name: "후쿠오카",
    province: "일본",
    days: 3,
    tagline: "가볍게 다녀오는 근거리 미식·산책",
    themes: ["근거리", "미식"],
    accent: "#49B838",
    accentSoft: "#EEF9E6",
    spots: [
      { time: "11:00", place: "하카타 캐널시티", type: "쇼핑", duration: "2시간", address: "1 Chome-2 Sumiyoshi, Hakata Ward, Fukuoka", position: [33.5898, 130.4108] },
      { time: "15:00", place: "오호리 공원", type: "산책", duration: "1시간 30분", address: "1-2 Ohorikoen, Chuo Ward, Fukuoka", position: [33.5861, 130.3764] },
      { time: "19:00", place: "나카스 포장마차 거리", type: "식사", duration: "2시간", address: "Nakasu, Hakata Ward, Fukuoka", position: [33.5924, 130.4055] },
    ],
  },
  {
    id: "rec-osaka",
    scope: "overseas",
    name: "오사카",
    province: "일본",
    days: 3,
    tagline: "도톤보리 먹거리와 시티 뷰 코스",
    themes: ["근거리", "미식"],
    accent: "#C2591A",
    accentSoft: "#FDF1E8",
    spots: [
      { time: "11:00", place: "오사카성", type: "관광", duration: "2시간", address: "1-1 Osakajo, Chuo Ward, Osaka", position: [34.6873, 135.5262] },
      { time: "15:00", place: "도톤보리", type: "식사", duration: "2시간", address: "Dotonbori, Chuo Ward, Osaka", position: [34.6687, 135.5013] },
      { time: "19:00", place: "우메다 스카이빌딩", type: "관광", duration: "1시간 30분", address: "1 Chome-1-88 Oyodonaka, Kita Ward, Osaka", position: [34.7053, 135.4897] },
    ],
  },
  {
    id: "rec-tokyo",
    scope: "overseas",
    name: "도쿄",
    province: "일본",
    days: 4,
    tagline: "시부야·아사쿠사 핵심 도시 루트",
    themes: ["도시", "미식"],
    accent: "#2563EB",
    accentSoft: "#EAF1FE",
    spots: [
      { time: "10:30", place: "센소지", type: "관광", duration: "1시간 30분", address: "2 Chome-3-1 Asakusa, Taito City, Tokyo", position: [35.7148, 139.7967] },
      { time: "15:00", place: "시부야 스카이", type: "관광", duration: "1시간 30분", address: "2 Chome-24-12 Shibuya, Tokyo", position: [35.6584, 139.7022] },
      { time: "19:00", place: "도쿄 타워", type: "관광", duration: "1시간", address: "4 Chome-2-8 Shibakoen, Minato City, Tokyo", position: [35.6586, 139.7454] },
    ],
  },
  {
    id: "rec-taipei",
    scope: "overseas",
    name: "타이베이",
    province: "대만",
    days: 3,
    tagline: "야시장과 전망대, 알찬 2박 3일",
    themes: ["근거리", "미식"],
    accent: "#0D9488",
    accentSoft: "#E6F6F4",
    spots: [
      { time: "11:00", place: "용산사", type: "관광", duration: "1시간", address: "No. 211, Guangzhou St, Wanhua District, Taipei", position: [25.0372, 121.4999] },
      { time: "15:30", place: "타이베이 101", type: "관광", duration: "2시간", address: "No. 7, Section 5, Xinyi Rd, Xinyi District, Taipei", position: [25.0339, 121.5645] },
      { time: "19:30", place: "스린 야시장", type: "식사", duration: "2시간", address: "No. 101, Jihe Rd, Shilin District, Taipei", position: [25.0879, 121.5241] },
    ],
  },
  {
    id: "rec-bangkok",
    scope: "overseas",
    name: "방콕",
    province: "태국",
    days: 4,
    tagline: "사원 야경과 강변 쇼핑·로컬 미식",
    themes: ["휴양", "미식"],
    accent: "#B45309",
    accentSoft: "#FEF3E2",
    spots: [
      { time: "11:00", place: "짜뚜짝 시장", type: "쇼핑", duration: "2시간", address: "587, 10 Kamphaeng Phet 2 Rd, Chatuchak, Bangkok", position: [13.7999, 100.5504] },
      { time: "16:30", place: "왓 아룬", type: "관광", duration: "1시간 30분", address: "158 Thanon Wang Doem, Bangkok Yai, Bangkok", position: [13.7437, 100.4889] },
      { time: "19:00", place: "아이콘시암", type: "쇼핑", duration: "2시간", address: "299 Charoen Nakhon Rd, Khlong San, Bangkok", position: [13.7267, 100.5105] },
    ],
  },
  {
    id: "rec-danang",
    scope: "overseas",
    name: "다낭",
    province: "베트남",
    days: 4,
    tagline: "해변 휴양과 호이안 야경 코스",
    themes: ["휴양"],
    accent: "#0E7490",
    accentSoft: "#E6F4F8",
    spots: [
      { time: "10:00", place: "미케 비치", type: "산책", duration: "1시간 30분", address: "Vo Nguyen Giap, Son Tra, Da Nang", position: [16.0596, 108.2469] },
      { time: "13:30", place: "바나힐", type: "관광", duration: "3시간", address: "Hoa Ninh, Hoa Vang, Da Nang", position: [15.9977, 107.9881] },
      { time: "18:30", place: "호이안 올드타운", type: "관광", duration: "2시간", address: "Minh An, Hoi An, Quang Nam", position: [15.8801, 108.338] },
    ],
  },
];

function RecommendedSection({ scope, existingTrips, onCreatePreset, isDesktop }) {
  const isOverseas = scope === "overseas";
  const themeOptions = isOverseas
    ? ["전체", "안 가본 곳", "근거리", "미식", "휴양"]
    : ["전체", "안 가본 곳", "1박 2일", "당일치기", "힐링", "미식"];
  const [selectedTheme, setSelectedTheme] = useState("전체");

  const existingNames = useMemo(
    () => new Set(existingTrips.map((t) => (t.name || "").trim())),
    [existingTrips],
  );

  const cards = useMemo(() => {
    const base = RECOMMENDED_TRIPS.filter((r) => r.scope === scope);
    const filtered = base.filter((r) => {
      if (selectedTheme === "전체") return true;
      if (selectedTheme === "안 가본 곳") return !existingNames.has(r.name);
      return r.themes.includes(selectedTheme);
    });
    return filtered.sort((a, b) => {
      const aHas = existingNames.has(a.name) ? 1 : 0;
      const bHas = existingNames.has(b.name) ? 1 : 0;
      return aHas - bHas;
    });
  }, [scope, selectedTheme, existingNames]);

  return (
    <View style={{ ...box, gap: 14 }}>
      <View style={row}>
        <View style={{ gap: 2, flex: 1 }}>
          <Text style={title}>추천 여행지</Text>
          <Text style={{ fontSize: 12, color: theme.gray }}>
            코스를 누르면 대표 명소 3곳이 담긴 새 여행을 바로 만들어요
          </Text>
        </View>
      </View>

      <ChipBar
        options={themeOptions}
        value={themeOptions.includes(selectedTheme) ? selectedTheme : "전체"}
        select={setSelectedTheme}
      />

      {cards.length === 0 ? (
        <View style={{ alignItems: "center", paddingVertical: 20, gap: 6 }}>
          <Text style={muted}>이 테마의 추천 여행지를 모두 다녀오셨어요!</Text>
          <TossButton small title="전체 추천 보기" onPress={() => setSelectedTheme("전체")} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
          {cards.map((item) => {
            const alreadyIn = existingNames.has(item.name);
            const durLabel =
              item.days === 1 ? "당일치기" : `${item.days - 1}박 ${item.days}일`;
            return (
              <TossPressable
                key={item.id}
                accessibilityLabel={`${item.name} 추천 코스로 여행 만들기`}
                onPress={() => onCreatePreset?.(item)}
                hoverBg="#F5F9F7"
                scaleTo={0.985}
                style={{
                  width: isDesktop ? "48.8%" : "100%",
                  backgroundColor: theme.surfaceTint,
                  borderRadius: 18,
                  padding: 16,
                  gap: 11,
                }}
              >
                <View style={row}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 9, flex: 1 }}>
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 13,
                        backgroundColor: item.accentSoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon
                        name={isOverseas ? "globe" : "map-pin"}
                        size={17}
                        color={item.accent}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 16, fontWeight: "800", color: theme.ink }}
                        >
                          {item.name}
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: "700", color: item.accent }}>
                          {item.province}
                        </Text>
                      </View>
                      <Text numberOfLines={1} style={{ fontSize: 12, color: theme.inkSub }}>
                        {item.tagline}
                      </Text>
                    </View>
                  </View>
                  <Badge label={durLabel} tone="neutral" />
                </View>

                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 5 }}>
                  {item.spots.map((s, idx) => (
                    <View
                      key={s.place}
                      style={{
                        backgroundColor: theme.surface,
                        paddingHorizontal: 8,
                        paddingVertical: 4,
                        borderRadius: 8,
                      }}
                    >
                      <Text style={{ fontSize: 11, fontWeight: "600", color: theme.inkSub }}>
                        {idx + 1}. {s.place}
                      </Text>
                    </View>
                  ))}
                </View>

                <View style={{ ...row, paddingTop: 2 }}>
                  <Text style={{ fontSize: 11, color: theme.gray }}>
                    {alreadyIn ? "이미 내 여행에 있어요" : "지도 좌표 포함 · 1일차 자동 구성"}
                  </Text>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
                    <Text style={{ fontSize: 12, fontWeight: "800", color: theme.green }}>
                      이 코스로 시작
                    </Text>
                    <Icon name="arrow-right" size={13} color={theme.green} />
                  </View>
                </View>
              </TossPressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

const PREVIEW_LIMIT = 3;

export function TripList({
  trips,
  selectedId,
  select,
  add,
  onCreatePreset,
  openSettings,
  width,
}) {
  const [scopeTab, setScopeTab] = useState("국내");
  const [query, Q] = useState("");
  const [filter, F] = useState("전체");
  const [selectedProvince, setSelectedProvince] = useState(null);
  const [showAllControls, setShowAllControls] = useState(false);

  const isDesktop = width >= 900;
  const isOverseas = scopeTab === "해외";
  const currentScope = isOverseas ? "overseas" : "domestic";

  const scopedTrips = useMemo(
    () => trips.filter((t) => (isOverseas ? isOverseasTrip(t) : !isOverseasTrip(t))),
    [trips, isOverseas],
  );

  const activeTrip = useMemo(
    () => pickActiveTrip(scopedTrips, selectedId),
    [scopedTrips, selectedId],
  );

  const isFiltering = showAllControls || !!selectedProvince || !!query.trim() || filter !== "전체";

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return scopedTrips.filter((t) => {
      if (selectedProvince && t.province !== selectedProvince) return false;
      if (q && !(t.name + " " + t.province).toLowerCase().includes(q)) return false;
      if (filter === "다녀온 여행") return t.basic?.status === "여행 완료";
      if (filter === "준비 중") return t.basic?.status !== "여행 완료";
      return true;
    });
  }, [scopedTrips, query, filter, selectedProvince]);

  const visibleList = isFiltering ? list : list.slice(0, PREVIEW_LIMIT);
  const hasMore = !isFiltering && list.length > PREVIEW_LIMIT;

  const switchScopeTab = (next) => {
    setScopeTab(next);
    setSelectedProvince(null);
    setShowAllControls(false);
    Q("");
    F("전체");
  };

  const addForScope = (province) => add(province, currentScope);

  const scopeSwitcher = (
    <View style={{ maxWidth: isDesktop ? 280 : "100%" }}>
      <SegmentedControl
        options={["국내", "해외"]}
        value={scopeTab}
        onChange={switchScopeTab}
      />
    </View>
  );

  const tripListSection = (
    <View style={{ ...box, gap: 14 }}>
      <View style={row}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap", flex: 1 }}>
          <Text style={title}>{isOverseas ? "My 해외 여행" : "My 여행"}</Text>
          <Text style={{ fontSize: 13, fontWeight: "700", color: theme.gray }}>
            {list.length}개
          </Text>
          {selectedProvince && (
            <TossPressable
              onPress={() => setSelectedProvince(null)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 4,
                backgroundColor: theme.greenSoft,
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: 99,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: "700", color: theme.green }}>
                {selectedProvince}
              </Text>
              <Icon name="x" size={12} color={theme.green} />
            </TossPressable>
          )}
        </View>

        <TossPressable
          accessibilityLabel={showAllControls ? "검색 닫기" : "여행 검색 및 전체 보기"}
          onPress={() => {
            if (showAllControls) {
              setShowAllControls(false);
              Q("");
              F("전체");
            } else {
              setShowAllControls(true);
            }
          }}
          hoverBg={theme.bg}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            backgroundColor: showAllControls ? theme.greenSoft : theme.inputBg,
            paddingHorizontal: 11,
            paddingVertical: 7,
            borderRadius: 99,
          }}
        >
          <Icon
            name={showAllControls ? "chevron-up" : "search"}
            size={13}
            color={showAllControls ? theme.green : theme.inkSub}
          />
          <Text
            style={{
              fontSize: 12,
              fontWeight: "700",
              color: showAllControls ? theme.green : theme.inkSub,
            }}
          >
            {showAllControls ? "접기" : "검색 · 전체"}
          </Text>
        </TossPressable>
      </View>

      {showAllControls && (
        <View
          style={{
            flexDirection: isDesktop ? "row" : "column",
            alignItems: isDesktop ? "center" : "stretch",
            gap: 10,
          }}
        >
          <View
            style={{
              flex: 1,
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              backgroundColor: theme.inputBg,
              borderRadius: 14,
              paddingHorizontal: 13,
            }}
          >
            <Icon name="search" size={15} color={theme.gray} />
            <TextInput
              value={query}
              onChangeText={Q}
              accessibilityLabel="여행 검색"
              placeholder="여행지나 지역 검색"
              placeholderTextColor={theme.gray}
              style={{
                flex: 1,
                paddingVertical: 11,
                fontSize: 14,
                color: theme.ink,
              }}
            />
            {!!query && (
              <Pressable
                accessibilityLabel="검색어 지우기"
                onPress={() => Q("")}
                hitSlop={6}
              >
                <Icon name="x" size={14} color={theme.gray} />
              </Pressable>
            )}
          </View>
          <ChipBar
            options={["전체", "준비 중", "다녀온 여행"]}
            value={filter}
            select={F}
          />
        </View>
      )}

      {visibleList.length > 0 ? (
        <View>
          {visibleList.map((t, idx) => (
            <TripListRow
              key={t.id}
              trip={t}
              isFeatured={activeTrip?.id === t.id}
              onPress={() => select(t)}
              last={idx === visibleList.length - 1}
            />
          ))}
        </View>
      ) : (
        <View style={{ alignItems: "center", paddingVertical: 24, gap: 10 }}>
          <Icon name="compass" size={26} color={theme.gray} />
          <Text style={title}>
            {selectedProvince
              ? `${selectedProvince} 여행을 시작해 볼까요?`
              : query
                ? "찾는 여행이 보이지 않아요"
                : "조건에 맞는 여행이 없어요"}
          </Text>
          <Text style={{ ...muted, textAlign: "center" }}>
            {selectedProvince
              ? `${selectedProvince} 여행을 새로 만들거나 필터를 해제할 수 있어요.`
              : "새 여행을 만들거나 검색 조건을 바꿔 보세요."}
          </Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 4 }}>
            {selectedProvince && (
              <TossButton
                small
                title="필터 해제"
                onPress={() => setSelectedProvince(null)}
              />
            )}
            <TossButton
              small
              solid
              title={
                selectedProvince ? `${selectedProvince} 여행 만들기` : "여행 만들기"
              }
              icon="plus"
              onPress={() => addForScope(selectedProvince || undefined)}
            />
          </View>
        </View>
      )}

      {hasMore && (
        <TossPressable
          onPress={() => setShowAllControls(true)}
          hoverBg={theme.bg}
          style={{
            backgroundColor: theme.surfaceTint,
            borderRadius: 14,
            paddingVertical: 12,
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "row",
            gap: 5,
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub }}>
            전체 {list.length}개 여행 모두 보기
          </Text>
          <Icon name="chevron-down" size={15} color={theme.inkSub} />
        </TossPressable>
      )}
    </View>
  );

  const recommendedSection = (
    <RecommendedSection
      key={currentScope}
      scope={currentScope}
      existingTrips={scopedTrips}
      onCreatePreset={onCreatePreset}
      isDesktop={isDesktop}
    />
  );

  const sidePanel = isOverseas ? (
    <OverseasOverviewCard
      trips={scopedTrips}
      selectedRegion={selectedProvince}
      onSelectRegion={setSelectedProvince}
      onCreateInRegion={(prov) => addForScope(prov)}
    />
  ) : (
    <KoreaTripMap
      trips={scopedTrips}
      selectedProvince={selectedProvince}
      onSelectProvince={setSelectedProvince}
      onOpenTrip={select}
      onCreateInProvince={(prov) => addForScope(prov)}
      compact={!isDesktop}
    />
  );

  if (isDesktop) {
    return (
      <View
        style={{
          flex: 1,
          minHeight: 0,
          width: "100%",
          maxWidth: 1220,
          alignSelf: "center",
          flexDirection: "row",
          paddingHorizontal: 28,
          gap: 24,
        }}
      >
        <ScrollView
          style={{ flex: 1.45, minHeight: 0 }}
          contentContainerStyle={{ paddingVertical: 24, paddingBottom: 44, gap: 18 }}
          showsVerticalScrollIndicator={true}
        >
          {scopeSwitcher}
          <HeroSlot
            trips={scopedTrips}
            activeTrip={activeTrip}
            select={select}
            add={addForScope}
            openSettings={!isOverseas ? openSettings : undefined}
          />
          {scopedTrips.length > 0 && tripListSection}
          {recommendedSection}
        </ScrollView>

        <View
          style={{
            flex: 1,
            maxWidth: 420,
            paddingVertical: 24,
            justifyContent: "flex-start",
          }}
        >
          {sidePanel}
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={{
        padding: 18,
        paddingBottom: 40,
        gap: 16,
      }}
    >
      {scopeSwitcher}
      <HeroSlot
        trips={scopedTrips}
        activeTrip={activeTrip}
        select={select}
        add={addForScope}
        openSettings={!isOverseas ? openSettings : undefined}
      />
      {scopedTrips.length > 0 && tripListSection}
      {recommendedSection}
      {sidePanel}
    </ScrollView>
  );
}

export function ExpensePanel({
  trip,
  expenses,
  spent,
  day,
  add,
  editBudget,
  editExpense,
}) {
  const budget = Number(trip.basic.budget || 0);
  const amount = expenses.reduce((n, x) => n + Number(x.amount), 0);
  const ratio = budget > 0 ? Math.min(1, spent / budget) : 0;
  const overBudget = budget > 0 && spent > budget;

  return (
    <View style={{ gap: 16 }}>
      <View style={{ ...box, backgroundColor: theme.green, gap: 14 }}>
        <View style={row}>
          <Text style={{ color: "#C3E4D9", fontSize: 13, fontWeight: "600" }}>
            여행 전체 지출
          </Text>
          <TossPressable
            onPress={editBudget}
            style={{
              backgroundColor: "rgba(255,255,255,0.16)",
              paddingHorizontal: 11,
              paddingVertical: 5,
              borderRadius: 99,
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
              예산 수정
            </Text>
          </TossPressable>
        </View>

        <Text
          style={{
            fontSize: 34,
            fontWeight: "800",
            color: "#FFFFFF",
            letterSpacing: -0.8,
          }}
        >
          {money(spent)}
        </Text>

        {budget > 0 && (
          <View style={{ gap: 6 }}>
            <View
              style={{
                height: 7,
                borderRadius: 99,
                backgroundColor: "rgba(255,255,255,0.22)",
                overflow: "hidden",
              }}
            >
              <View
                style={{
                  width: `${Math.round(ratio * 100)}%`,
                  height: "100%",
                  borderRadius: 99,
                  backgroundColor: overBudget ? "#FFB4A2" : "#FFFFFF",
                }}
              />
            </View>
            <View style={row}>
              <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "700" }}>
                {money(Math.abs(budget - spent))} {overBudget ? "초과했어요" : "남았어요"}
              </Text>
              <Text style={{ color: "#C3E4D9", fontSize: 12 }}>
                예산 {money(budget)}
              </Text>
            </View>
          </View>
        )}

        <Text style={{ fontSize: 12, color: "#C3E4D9" }}>
          {trip.basic.people}명 기준 · 1인당{" "}
          {money(Math.round(spent / Math.max(1, trip.basic.people)))}
        </Text>
      </View>

      <View style={{ ...box, gap: 12 }}>
        <View style={row}>
          <Text style={title}>{day + 1}일차 지출</Text>
          <Text style={{ fontSize: 17, fontWeight: "800", color: theme.ink }}>
            {money(amount)}
          </Text>
        </View>

        {expenses.length === 0 ? (
          <View style={{ alignItems: "center", paddingVertical: 26, gap: 10 }}>
            <Icon name="credit-card" size={26} color={theme.gray} />
            <Text style={muted}>아직 이 날짜에 기록한 지출이 없어요.</Text>
            <TossButton title="첫 지출 기록하기" icon="plus" small onPress={add} />
          </View>
        ) : (
          <View>
            {expenses.map((x, idx) => (
              <TossPressable
                key={x.id}
                accessibilityLabel={x.title + " 지출 수정"}
                onPress={() => editExpense(x)}
                hoverBg="#F5FBF1"
                scaleTo={0.99}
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
                <View
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 999,
                    backgroundColor: theme.greenSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Icon
                    name={CATEGORY_ICONS[x.category] || "tag"}
                    size={17}
                    color={theme.green}
                  />
                </View>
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
                <Text style={{ fontSize: 16, fontWeight: "800", color: theme.ink }}>
                  {money(x.amount)}
                </Text>
                <Icon name="chevron-right" size={16} color={theme.gray} />
              </TossPressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

export function SettingsPanel({ download, busy }) {
  return (
    <ScrollView
      contentContainerStyle={{
        padding: 24,
        paddingBottom: 40,
        maxWidth: 720,
        width: "100%",
        alignSelf: "center",
        gap: 18,
      }}
    >
      <Text
        style={{
          fontSize: 26,
          fontWeight: "800",
          color: theme.ink,
          letterSpacing: -0.6,
        }}
      >
        설정
      </Text>
      <View style={box}>
        <Text style={title}>기존 여행 가져오기</Text>
        <Text style={muted}>
          예전 여행 앱에 저장한 여행을 이 기기로 복사해요. 이미 가져온 여행은
          중복으로 추가하지 않아요.
        </Text>
        <TossButton
          title={busy ? "가져오는 중…" : "기존 여행 가져오기"}
          icon="download"
          solid
          onPress={busy ? undefined : download}
          style={{ minHeight: 52, borderRadius: 16 }}
        />
      </View>
      <View style={box}>
        <Text style={title}>저장 방식 안내</Text>
        <Text style={muted}>
          편집한 여행은 이 기기의 브라우저에 바로 저장돼요. 접속 주소나 기기가
          달라지면 저장된 여행도 다를 수 있어요.
        </Text>
      </View>
    </ScrollView>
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
                color: i === 0 ? "#D9534F" : i === 6 ? "#3B7DDD" : theme.gray,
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
                            ? "#D9534F"
                            : colIdx === 6
                              ? "#3B7DDD"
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
  const [detailsOpen, setDetailsOpen] = useState(edit);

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

  const labelStyle = { fontSize: 13, fontWeight: "700", color: theme.inkSub };
  const inputStyle = {
    fontSize: 15,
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

  const switchFormScope = (label) => {
    const nextScope = label === "해외" ? "overseas" : "domestic";
    const nextOptions = nextScope === "overseas" ? OVERSEAS_AREAS : areas;
    const nextProvince = nextOptions.includes(values.province)
      ? values.province
      : nextScope === "overseas"
        ? "일본"
        : "전남";
    setField({ scope: nextScope, province: nextProvince });
  };

  return (
    <View style={{ gap: 20, paddingTop: 6 }}>
      <SegmentedControl
        options={["국내", "해외"]}
        value={isOverseas ? "해외" : "국내"}
        onChange={switchFormScope}
      />

      <View style={{ gap: 10 }}>
        <Text style={labelStyle}>
          {isOverseas ? "어느 도시로 떠나나요?" : "어디로 떠나나요?"}
        </Text>
        <TextInput
          accessibilityLabel="여행지"
          value={String(values.name ?? "")}
          onChangeText={(v) => setField({ name: v })}
          placeholder={isOverseas ? "예: 도쿄, 오사카, 방콕, 파리" : "예: 강릉, 여수, 경주"}
          placeholderTextColor={theme.gray}
          style={inputStyle}
        />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {regionOptions.map((area) => {
            const active = values.province === area;
            return (
              <TossPressable
                key={area}
                onPress={() => setField({ province: area })}
                hoverBg={active ? theme.greenDark : "#E5E8EB"}
                style={{
                  paddingHorizontal: 11,
                  paddingVertical: 6,
                  borderRadius: 99,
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
                  {area}
                </Text>
              </TossPressable>
            );
          })}
        </View>
        {isOverseas && (
          <Text style={{ fontSize: 11, color: theme.green, fontWeight: "600" }}>
            해외 여행 일정은 Google Maps 검색 엔진으로 장소를 찾아요.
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
              >
                <Text style={{ fontSize: 12, fontWeight: "600", color: theme.gray }}>
                  날짜 지우기
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              onPress={() => setCalendarOpen((v) => !v)}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: theme.green }}>
                {calendarOpen ? "접기" : "캘린더 열기"}
              </Text>
            </Pressable>
          </View>
        </View>

        <TossPressable
          onPress={() => setCalendarOpen((v) => !v)}
          style={{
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
                : "날짜는 나중에 정해도 괜찮아요"}
            </Text>
          </View>
          <Badge label={durationLabel} tone={startDate ? "green" : "neutral"} />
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
          accessibilityLabel={detailsOpen ? "세부 설정 접기" : "세부 설정 더보기"}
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
              세부 설정 {detailsOpen ? "" : "(선택)"}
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
