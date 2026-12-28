import React, { useEffect, useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, Platform } from "react-native";
import { TossButton, TossPressable, AppIcon as Icon } from "./ui";
import { MotionPop, PageIn, TIME, reducedMotion, webTransition } from "./motion";
import { CategoryGlyph, getCategoryStyle } from "./CategoryIcon";

export const transportModes = ["도보", "자동차", "대중교통", "택시", "자전거", "기차", "항공"];

function Wheel({ count, initial, label, onChange }) {
  const ref = useRef(null), current = useRef(initial);
  const [selected, setSelected] = useState(initial);
  useEffect(() => {
    ref.current?.scrollTo({ y: initial * 44, animated: false });
    current.current = initial;
  }, [initial]);
  const choose = (n) => { current.current = n; setSelected(n); onChange(n); };
  const reduce = reducedMotion();
  return <View style={{ flex: 1, height: 176 }}>
    <View pointerEvents="none" style={{ position: "absolute", top: 66, height: 44, left: 4, right: 4, backgroundColor: "#FFDE84", borderRadius: 12 }} />
    <ScrollView ref={ref} showsVerticalScrollIndicator={false} nestedScrollEnabled snapToInterval={44} decelerationRate="fast"
      contentOffset={{ x: 0, y: initial * 44 }} contentContainerStyle={{ paddingVertical: 66 }}
      onScroll={(e) => {
        if (!ref.current) return;
        const n = Math.max(0, Math.min(count - 1, Math.round(e.nativeEvent.contentOffset.y / 44)));
        if (n !== current.current) choose(n);
      }} scrollEventThrottle={32} style={Platform.OS === "web" ? { scrollSnapType: "y mandatory", overscrollBehavior: "contain", touchAction: "pan-y" } : undefined}>
      {Array.from({ length: count }, (_, n) => {
        const active = n === selected;
        return <Pressable key={n} accessibilityRole="button" accessibilityLabel={`${String(n).padStart(2, "0")}${label} 선택`}
          accessibilityState={{ selected: active }} onPress={() => { choose(n); ref.current?.scrollTo({ y: n * 44, animated: false }); }}
          style={{ height: 44, alignItems: "center", justifyContent: "center", ...(Platform.OS === "web" ? { scrollSnapAlign: "center", cursor: "pointer" } : {}) }}>
          <Text style={[
            {
              fontSize: 24,
              fontWeight: active ? "700" : "400",
              color: active ? "#392F26" : "#806A51",
              opacity: active ? 1 : 0.65,
              transform: [{ scale: active || reduce ? 1 : 0.88 }],
              fontVariant: ["tabular-nums"],
            },
            webTransition("transform, opacity, color", TIME.press),
          ]}>{String(n).padStart(2, "0")}</Text>
        </Pressable>;
      })}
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
    <TossPressable accessibilityRole="button" accessibilityLabel="일정 시간 설정" accessibilityState={{ expanded }}
      scaleTo={0.985} hoverBg="#EADCC0" pressBg="#E4D3B2"
      onPress={() => {
        const parts = /^\d\d:\d\d$/.test(value || "") ? value.split(":").map(Number) : [9, 0];
        draft.current = parts; init(parts); expand(!expanded);
      }} style={{ flexDirection: "row", minHeight: 50, paddingHorizontal: 16, borderRadius: 14, backgroundColor: "#F4E9D3", alignItems: "center", justifyContent: "space-between" }}>
      <Text style={{ fontSize: 20, fontWeight: "600", color: "#392F26", fontVariant: ["tabular-nums"] }}>{value || "시간 선택"}</Text><Icon name="clock" size={20} color="#665645" />
    </TossPressable>
    {expanded && <PageIn trigger={expanded} style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Wheel count={24} initial={initial[0]} label="시" onChange={(v) => selectPart(0, v)} />
        <Text style={{ fontSize: 15, color: "#665645" }}>시</Text>
        <Wheel count={60} initial={initial[1]} label="분" onChange={(v) => selectPart(1, v)} />
        <Text style={{ fontSize: 15, color: "#665645", paddingRight: 12 }}>분</Text>
      </View>
      <TossButton small title="시간 확정" onPress={() => { selectPart(0, draft.current[0]); expand(false); }} />
    </PageIn>}
    {!!value && <TossPressable accessibilityRole="button" scaleTo={0.96} hitSlop={6} onPress={() => { onChange(""); expand(false); }} style={{ alignSelf: "flex-start", minHeight: 44, justifyContent: "center" }}><Text style={{ fontSize: 12, color: "#665645" }}>시간 지우기</Text></TossPressable>}
  </View>;
}

function CategoryChip({ type, active, field, onSelect }) {
  const palette = getCategoryStyle(type);
  return <TossPressable accessibilityRole="button" accessibilityLabel={type} accessibilityState={{ selected: active }}
    scaleTo={0.95} hoverBg={active ? "#FFD04F" : "#F6EBD4"} pressBg={active ? "#F5C642" : "#EFE0C0"}
    onPress={() => onSelect(type)}
    style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44, paddingHorizontal: 9, borderRadius: 12, backgroundColor: active ? "#FFDA70" : "#FFFCF3", borderWidth: 1.7, borderColor: active ? palette.border : "#D6C5A6" }}>
    <MotionPop trigger={active} enabled={active}>
      {field === "targetDay" || field === "inputCurrency"
        ? <Icon name={field === "targetDay" ? "calendar" : "credit-card"} size={20}/>
        : <CategoryGlyph type={type} size={23} />}
    </MotionPop>
    <Text style={{ fontSize: 13, fontWeight: active ? "700" : "600", color: active ? palette.fg : "#665645" }}>{type}</Text>
  </TossPressable>;
}

export function CategoryPicker({ options, value, onChange, field }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {options.map((type) => (
      <CategoryChip key={type} type={type} active={value === type} field={field} onSelect={onChange} />
    ))}
  </View>;
}

export function TransferRow({ from, to, transfer, onPress }) {
  const label = transfer ? `${transfer.mode} · ${transfer.minutes}분` : "이동 설정";
  const palette = transfer ? getCategoryStyle(transfer.mode) : null;
  return <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 68, gap: 8 }}>
    <View style={{ width: 1, alignSelf: "stretch", backgroundColor: "#B1906A", minHeight: 32 }} />
    <TossPressable accessibilityRole="button" accessibilityLabel={`${from.place}에서 ${to.place} 이동 설정`} onPress={onPress}
      scaleTo={0.96} hoverBg="#F5EAD2" pressBg="#ECDEC0"
      style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, borderRadius: 10 }}>
      {transfer ? <CategoryGlyph type={transfer.mode} size={21} /> : <Icon name="add" size={17} color="#67523D" />}
      <Text style={{ fontSize: 12, fontWeight: transfer ? "600" : "500", color: palette ? palette.fg : "#67523D" }}>{label}</Text>
    </TossPressable>
  </View>;
}
