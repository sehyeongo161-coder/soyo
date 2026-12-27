import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  Linking,
  useWindowDimensions,
} from "react-native";
import MapFrame from "./MapFrame";
import {
  theme,
  Card,
  SegmentedControl,
  TossPressable,
  AppIcon as Icon,
} from "./ui";
import { PageIn } from "./motion";

const { isOverseasTrip } = require("./model");
const { centerFor, mapLink } = require("./mapRegion");
const { routeFor } = require("./route");

export const centers = {
  구례: [35.202, 127.462],
  하동: [35.067, 127.752],
  곡성: [35.282, 127.292],
  무주: [36.007, 127.66],
  진안: [35.792, 127.425],
  순창: [35.374, 127.138],
  남원: [35.417, 127.39],
  서울: [37.567, 126.978],
  부산: [35.18, 129.076],
  인천: [37.455, 126.705],
  대전: [36.35, 127.385],
  세종: [36.48, 127.29],
  대구: [35.87, 128.6],
  울산: [35.54, 129.31],
  광주: [35.16, 126.85],
  전북: [35.82, 127.1],
  전남: [34.91, 126.95],
  경남: [35.35, 128.25],
  경북: [36.37, 128.74],
  강원: [37.78, 128.3],
  경기: [37.4, 127.25],
  충북: [36.8, 127.75],
  충남: [36.56, 126.85],
  제주: [33.38, 126.55],
  일본: [35.676, 139.65],
  도쿄: [35.676, 139.65],
  오사카: [34.693, 135.502],
  후쿠오카: [33.59, 130.401],
  대만: [25.033, 121.565],
  타이베이: [25.033, 121.565],
  태국: [13.756, 100.501],
  방콕: [13.756, 100.501],
  베트남: [16.054, 108.202],
  다낭: [16.054, 108.202],
  싱가포르: [1.352, 103.819],
  홍콩: [22.319, 114.169],
  미국: [40.712, -74.006],
  뉴욕: [40.712, -74.006],
  유럽: [48.856, 2.352],
  파리: [48.856, 2.352],
  런던: [51.507, -0.127],
};

export default function Explore({ trip, all, children }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [tab, setTab] = useState("상세 지도");
  const [chosen, C] = useState(trip.id);
  const [day, D] = useState(0);

  const t = all.find((x) => x.id === chosen) || trip;
  const point = centers[t.name];
  const [lat, lng] = centerFor(t, (t.days || []).flatMap((_, i) => routeFor(t, i)), centers);
  const span = point ? 0.04 : centers[t.province] ? 0.62 : 2.4;
  const url =
    "https://www.openstreetmap.org/export/embed.html?bbox=" +
    [lng - span, lat - span * 0.79, lng + span, lat + span * 0.79].join("%2C") +
    "&layer=mapnik";

  const pills = (values, active, select) => (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 7, paddingVertical: 4 }}
      style={{ flexGrow: 0 }}
    >
      {values.map(([k, label]) => {
        const on = active === k;
        return (
          <TossPressable
            key={String(k)}
            onPress={() => select(k)}
            hoverBg={on ? theme.greenDark : "#EDDEBD"}
            style={{
              backgroundColor: on ? theme.green : theme.bg,
              borderRadius: 999,
              paddingHorizontal: 15,
              paddingVertical: 9,
            }}
          >
            <Text
              style={{
                fontWeight: "700",
                fontSize: 13,
                color: on ? "#FFFFFF" : theme.inkSub,
              }}
            >
              {label}
            </Text>
          </TossPressable>
        );
      })}
    </ScrollView>
  );

  const link = (q, label) => (
    <TossPressable
      onPress={() =>
        Linking.openURL(
          mapLink(t, q),
        )
      }
      hoverBg={theme.greenSoftHover}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 5,
        backgroundColor: theme.greenSoft,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 12,
      }}
    >
      <Text style={{ fontWeight: "700", fontSize: 13, color: theme.green }}>
        {label}
      </Text>
      <Icon name="external-link" size={14} color={theme.green} />
    </TossPressable>
  );

  const mapSection = (
    <Card style={{ flex: isDesktop ? 1.2 : undefined, gap: 14 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <View style={{ gap: 2 }}>
          <Text
            style={{
              fontSize: 19,
              fontWeight: "800",
              color: theme.ink,
              letterSpacing: -0.3,
            }}
          >
            {t.name} 상세 지도
          </Text>
          <Text style={{ fontSize: 13, color: theme.gray }}>
            {point
              ? t.name + " 일대"
              : centers[t.province]
                ? t.province + " 광역 지도"
                : "전국 지도"}
          </Text>
        </View>
        {link(t.province + " " + t.name, isOverseasTrip(t) ? "Google 지도" : "네이버 지도")}
      </View>

      {pills(
        all.map((x) => [x.id, x.name]),
        t.id,
        (k) => {
          C(k);
          D(0);
        },
      )}

      <View
        style={{
          height: isDesktop ? 460 : 320,
          borderRadius: 18,
          overflow: "hidden",
          backgroundColor: "#F4E9D3",
        }}
      >
        <MapFrame trip={t}
          url={url}
          lat={lat}
          lng={lng}
          zoom={point ? 13 : span > 1 ? 7 : 9}
        />
      </View>
    </Card>
  );

  const scheduleSection = (
    <Card style={{ flex: isDesktop ? 1 : undefined, gap: 14 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text
          style={{
            fontWeight: "800",
            fontSize: 19,
            color: theme.ink,
            letterSpacing: -0.3,
          }}
        >
          {t.name} 일정
        </Text>
        <Text style={{ fontSize: 13, fontWeight: "600", color: theme.gray }}>
          {t.days[day].items.length}개 코스
        </Text>
      </View>

      {pills(
        t.days.map((_, i) => [i, i + 1 + "일차"]),
        day,
        D,
      )}

      {t.days[day].items.length === 0 ? (
        <Text style={{ color: theme.gray, paddingVertical: 24, fontSize: 14 }}>
          일정에 장소를 추가하면 지도에 표시돼요.
        </Text>
      ) : (
        <View style={{ gap: 2 }}>
          {t.days[day].items.map((x, idx) => (
            <View
              key={x.id}
              style={{
                flexDirection: "row",
                alignItems: "center",
                paddingVertical: 12,
                borderBottomWidth: idx === t.days[day].items.length - 1 ? 0 : 1,
                borderColor: theme.line,
                gap: 10,
              }}
            >
              <Text
                style={{
                  color: theme.green,
                  fontWeight: "700",
                  fontSize: 13,
                  width: 44,
                }}
              >
                {x.time || "미정"}
              </Text>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: "600",
                  color: theme.ink,
                  flex: 1,
                }}
                numberOfLines={1}
              >
                {x.place}
              </Text>
              {link(
                x.address ||
                  (x.place.startsWith("전주 ") ? "전주" : t.name + " " + x.place),
                "지도 검색",
              )}
            </View>
          ))}
        </View>
      )}
    </Card>
  );

  return (
    <View style={{ gap: 18 }}>
      <View style={{ maxWidth: isDesktop ? 320 : "100%" }}>
        <SegmentedControl
          options={["상세 지도", "방문 지도"]}
          value={tab}
          onChange={setTab}
        />
      </View>

      <PageIn trigger={tab} skipFirst>
        {tab === "방문 지도" ? (
          children
        ) : (
          <View
            style={{
              flexDirection: isDesktop ? "row" : "column",
              gap: 18,
              alignItems: isDesktop ? "flex-start" : "stretch",
            }}
          >
            {mapSection}
            {scheduleSection}
          </View>
        )}
      </PageIn>
    </View>
  );
}
