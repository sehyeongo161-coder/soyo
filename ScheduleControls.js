import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, Platform } from "react-native";
import { TossButton, AppIcon as Icon } from "./ui";
import { CategoryGlyph, getCategoryStyle } from "./CategoryIcon";

export const transportModes = ["도보", "자동차", "대중교통", "택시", "자전거", "기차", "항공"];

function Wheel({ count, initial, label, onChange }) {
  const ref = useRef(null), timer = useRef(null);
  const [selected, setSelected] = useState(initial);
  useEffect(() => {
    ref.current?.scrollTo({ y: initial * 44, animated: false });
    return () => clearTimeout(timer.current);
  }, [initial]);
  const choose = (n) => { setSelected(n); onChange(n); };
  return <View style={{ flex: 1, height: 176 }}>
    <View pointerEvents="none" style={{ position: "absolute", top: 66, height: 44, left: 4, right: 4, backgroundColor: "#FFDE84", borderRadius: 12 }} />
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
        <Text style={{ fontSize: 24, fontWeight: n === selected ? "700" : "400", color: n === selected ? "#392F26" : "#806A51", fontVariant: ["tabular-nums"] }}>{String(n).padStart(2, "0")}</Text>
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
    }} style={{ flexDirection: "row", minHeight: 50, paddingHorizontal: 16, borderRadius: 14, backgroundColor: "#F4E9D3", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={{ fontSize: 20, fontWeight: "600", color: "#392F26", fontVariant: ["tabular-nums"] }}>{value || "시간 선택"}</Text><Icon name="clock" size={20} color="#665645" />
    </Pressable>
    {expanded && <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Wheel count={24} initial={initial[0]} label="시" onChange={(v) => selectPart(0, v)} />
        <Text style={{ fontSize: 15, color: "#665645" }}>시</Text>
        <Wheel count={60} initial={initial[1]} label="분" onChange={(v) => selectPart(1, v)} />
        <Text style={{ fontSize: 15, color: "#665645", paddingRight: 12 }}>분</Text>
      </View>
      <TossButton small title="시간 선택 완료" onPress={() => expand(false)} />
    </View>}
    {!!value && <Pressable accessibilityRole="button" onPress={() => { onChange(""); expand(false); }} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}><Text style={{ fontSize: 12, color: "#665645" }}>시간 미정으로 변경</Text></Pressable>}
  </View>;
}

export function CategoryPicker({ options, value, onChange, field }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {options.map((type) => {
      const active = value === type;
      const palette = getCategoryStyle(type);
      return <Pressable key={type} accessibilityRole="button" accessibilityLabel={type} accessibilityState={{ selected: active }} onPress={() => onChange(type)}
        style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44, paddingHorizontal: 9, borderRadius: 12, backgroundColor: active ? "#FFDA70" : "#FFFCF3", borderWidth: 1.7, borderColor: active ? palette.border : "#D6C5A6" }}>
        {field === "targetDay" || field === "inputCurrency"
          ? <Icon name={field === "targetDay" ? "calendar" : "credit-card"} size={20}/>
          : <CategoryGlyph type={type} size={23} />}
        <Text style={{ fontSize: 13, fontWeight: active ? "700" : "600", color: active ? palette.fg : "#665645" }}>{type}</Text>
      </Pressable>;
    })}
  </View>;
}

export function TransferRow({ from, to, transfer, onPress }) {
  const label = transfer ? `${transfer.mode} · ${transfer.minutes}분` : "이동 설정";
  const palette = transfer ? getCategoryStyle(transfer.mode) : null;
  return <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 32, paddingVertical: 2, gap: 16 }}>
    <View style={{ width: 1, alignSelf: "stretch", backgroundColor: "#B1906A", minHeight: 32 }} />
    <Pressable accessibilityRole="button" accessibilityLabel={`${from.place}에서 ${to.place} 이동 설정`} onPress={onPress}
      style={{ minHeight: 40, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderRadius: 10, borderWidth: 1, borderColor: palette ? palette.border : "#D6C5A6", borderStyle: palette ? "solid" : "dashed", backgroundColor: palette ? palette.bg : "#FFFCF3" }}>
      {transfer ? <CategoryGlyph type={transfer.mode} size={21} /> : <Icon name="add" size={17} color="#67523D" />}
      <Text style={{ fontSize: 12, fontWeight: transfer ? "600" : "500", color: palette ? palette.fg : "#67523D" }}>{label}</Text>
    </Pressable>
  </View>;
}
