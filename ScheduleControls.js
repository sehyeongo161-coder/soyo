import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, Platform } from "react-native";
import { TossButton, AppIcon as Icon } from "./ui";

export const categoryIcons = { 이동: "car-outline", 관광: "camera-outline", 산책: "walk-outline", 카페: "cafe-outline", 식사: "restaurant-outline", 숙소: "bed-outline", 쇼핑: "bag-handle-outline", 기타: "ellipsis-horizontal" };
export const transportIcons = { 도보: "walk-outline", 자동차: "car-outline", 대중교통: "bus-outline", 택시: "car-sport-outline", 자전거: "bicycle-outline", 기차: "train-outline", 항공: "airplane-outline" };

function Wheel({ count, initial, label, onChange }) {
  const ref = useRef(null), timer = useRef(null);
  const [selected, setSelected] = useState(initial);
  useEffect(() => {
    ref.current?.scrollTo({ y: initial * 44, animated: false });
    return () => clearTimeout(timer.current);
  }, [initial]);
  const choose = (n) => { setSelected(n); onChange(n); };
  return <View style={{ flex: 1, height: 176 }}>
    <View pointerEvents="none" style={{ position: "absolute", top: 66, height: 44, left: 4, right: 4, backgroundColor: "#EDF3EF", borderRadius: 12 }} />
    <ScrollView ref={ref} showsVerticalScrollIndicator={false} nestedScrollEnabled snapToInterval={44} decelerationRate="fast"
      contentOffset={{ x: 0, y: initial * 44 }} contentContainerStyle={{ paddingVertical: 66 }}
      onScroll={(e) => {
        const n = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.y / 44)));
        onChange(n);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => choose(n), 100);
      }} scrollEventThrottle={32} style={Platform.OS === "web" ? { scrollSnapType: "y mandatory" } : undefined}>
      {Array.from({ length: count }, (_, n) => <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${String(n).padStart(2, "0")}${label} 선택`}
        accessibilityState={{ selected: n === selected }} onPress={() => { clearTimeout(timer.current); choose(n); ref.current?.scrollTo({ y: n * 44, animated: false }); }}
        style={{ height: 44, alignItems: "center", justifyContent: "center", ...(Platform.OS === "web" ? { scrollSnapAlign: "center" } : {}) }}>
        <Text style={{ fontSize: 24, fontWeight: n === selected ? "700" : "400", color: n === selected ? "#25382F" : "#89958F", fontVariant: ["tabular-nums"] }}>{String(n).padStart(2, "0")}</Text>
      </Pressable>)}
    </ScrollView>
  </View>;
}

export function ClockField({ value, onChange }) {
  const [expanded, expand] = useState(false);
  const [initial, init] = useState([9, 0]);
  const draft = useRef([9, 0]);
  const selectPart = (index, number) => {
    draft.current = draft.current.map((n, i) => i === index ? number : n);
    onChange(draft.current.map((n) => String(n).padStart(2, "0")).join(":"));
  };
  return <View style={{ gap: 12 }}>
    <Pressable accessibilityRole="button" accessibilityLabel="일정 시간 설정" onPress={() => {
      const parts = /^\d\d:\d\d$/.test(value || "") ? value.split(":").map(Number) : [9, 0];
      draft.current = parts; init(parts); expand(!expanded);
    }} style={{ flexDirection: "row", minHeight: 50, paddingHorizontal: 16, borderRadius: 14, backgroundColor: "#F2F4F6", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={{ fontSize: 20, fontWeight: "600", color: "#25382F", fontVariant: ["tabular-nums"] }}>{value || "시간 선택"}</Text><Icon name="clock" size={20} color="#6B7684" />
    </Pressable>
    {expanded && <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Wheel count={24} initial={initial[0]} label="시" onChange={(v) => selectPart(0, v)} />
        <Text style={{ fontSize: 15, color: "#6B7684" }}>시</Text>
        <Wheel count={60} initial={initial[1]} label="분" onChange={(v) => selectPart(1, v)} />
        <Text style={{ fontSize: 15, color: "#6B7684", paddingRight: 12 }}>분</Text>
      </View>
      <TossButton small title="시간 선택 완료" onPress={() => expand(false)} />
    </View>}
    {!!value && <Pressable accessibilityRole="button" onPress={() => { onChange(""); expand(false); }} style={{ alignSelf: "flex-start", minHeight: 32, justifyContent: "center" }}><Text style={{ fontSize: 12, color: "#6B7684" }}>시간 미정으로 변경</Text></Pressable>}
  </View>;
}

export function CategoryPicker({ options, value, onChange }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {options.map((type) => <Pressable key={type} accessibilityRole="button" accessibilityLabel={type} accessibilityState={{ selected: value === type }} onPress={() => onChange(type)}
      style={{ flexDirection: "row", alignItems: "center", gap: 7, minHeight: 42, paddingHorizontal: 12, borderRadius: 12, backgroundColor: value === type ? "#EDF6F0" : "#F2F4F6" }}>
      <Icon name={categoryIcons[type] || transportIcons[type] || "ellipsis-horizontal"} size={18} color={value === type ? "#247A50" : "#6B7684"} />
      <Text style={{ fontSize: 13, fontWeight: "600", color: value === type ? "#247A50" : "#4E5968" }}>{type}</Text>
    </Pressable>)}
  </View>;
}

export function TransferRow({ from, to, transfer, onPress }) {
  const label = transfer ? `${transfer.mode} · ${transfer.minutes}분` : "이동 설정";
  return <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 29, paddingVertical: 2, gap: 17 }}>
    <View style={{ width: 1, alignSelf: "stretch", backgroundColor: "#DEE5E1", minHeight: 32 }} />
    <Pressable accessibilityRole="button" accessibilityLabel={`${from.place}에서 ${to.place} 이동 설정`} onPress={onPress}
      style={{ minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderRadius: 10, backgroundColor: transfer ? "#F2F5F3" : "transparent" }}>
      <Icon name={transportIcons[transfer?.mode] || "add"} size={15} color="#75817B" /><Text style={{ fontSize: 12, fontWeight: "500", color: "#64736B" }}>{label}</Text>
    </Pressable>
  </View>;
}
