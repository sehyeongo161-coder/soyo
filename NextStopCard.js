import React, { useEffect, useState } from "react";
import { AppState, Text, View, useWindowDimensions } from "react-native";
import { useDirections } from "./PlaceInfoPopup";
import { theme, cardShadow, TossPressable, AppIcon as Icon } from "./ui";

const { nextItineraryItem, tripTodayIndex } = require("./model");

// 일정 화면의 시계 하나를 다음 일정 카드와 일정 카드들이 함께 쓴다.
export function WithNow({ children }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const timer = setInterval(tick, 60000);
    // 백그라운드에서는 타이머가 늦어질 수 있어 돌아오면 바로 다시 계산한다.
    const subscription = AppState.addEventListener("change", tick);
    return () => {
      clearInterval(timer);
      subscription?.remove();
    };
  }, []);
  return children(now);
}

export default function NextStopCard({ trip, day, now, onInspect }) {
  const isDesktop = useWindowDimensions().width >= 900;
  const item = tripTodayIndex(trip, now) === day ? nextItineraryItem(trip.days[day].items, now) : null;
  const directions = useDirections(trip, item, isDesktop);
  if (!item) return null;
  const place = item.place || "이름 없는 장소";
  const time = item.time || "시간 미정";

  return <View style={{ gap: 8, padding: 10, marginBottom: 12, borderRadius: 14, backgroundColor: theme.greenSoft, ...cardShadow }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <TossPressable accessibilityLabel={`다음 일정 ${time} ${place}, 장소 정보 보기`} onPress={() => onInspect(item.id)} scaleTo={0.985}
        style={{ flex: 1, minWidth: 0, minHeight: 44, justifyContent: "center", gap: 2, paddingHorizontal: 4 }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
          <Text style={{ fontSize: 12, fontWeight: "800", color: theme.greenDark }}>다음 일정</Text>
          <Text style={{ fontSize: 12, fontWeight: "700", color: theme.inkSub, fontVariant: ["tabular-nums"] }}>{time}</Text>
        </View>
        <Text numberOfLines={2} style={{ fontSize: 16, lineHeight: 22, fontWeight: "700", color: theme.ink }}>{place}</Text>
      </TossPressable>
      <TossPressable accessibilityLabel={place + " 길찾기"} onPress={directions.open} hoverBg="#113E3B"
        style={{ flexShrink: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 12, borderRadius: 10, backgroundColor: theme.greenDark }}>
        <Icon name="navigation" size={15} color="#FFFFFF" />
        <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>길찾기</Text>
      </TossPressable>
    </View>
    {directions.fallback}
  </View>;
}
