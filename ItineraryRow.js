import React, { useState } from "react";
import { View, Text, Pressable } from "react-native";
import { theme, TossPressable, AppIcon as Icon } from "./ui";
import { categoryIcons } from "./ScheduleControls";

export default function ItineraryRow({ item, index, color, selected, hasPin, onFocus, onEdit, onComplete }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8,
      paddingVertical: 18, paddingHorizontal: 8, marginHorizontal: -8,
      borderRadius: 14, backgroundColor: selected ? "#EDF6F0" : "transparent" }}>
      <TossPressable accessibilityLabel={item.place + (item.completed ? " 완료 취소" : " 완료 표시")}
        onPress={onComplete} scaleTo={0.94}
        style={{ width: 44, minHeight: 48, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <View style={{ width: 28, height: 28, borderRadius: 10,
          backgroundColor: item.completed ? "#E5E8EB" : selected ? color : "#F2F4F6",
          alignItems: "center", justifyContent: "center" }}>
          <Icon name={item.completed ? "check" : categoryIcons[item.type] || categoryIcons.기타} size={18} color={selected && !item.completed ? "white" : theme.inkSub} />
        </View>
      </TossPressable>
      <Pressable accessibilityRole="button" accessibilityLabel={item.place + (expanded ? " 메모 접기" : " 메모 펼치기")} accessibilityState={{ expanded }}
        onPress={() => setExpanded(v => !v)} style={{ flex: 1, minWidth: 0, gap: 5, minHeight: 60, justifyContent: "center" }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>{index + 1} · {item.time || "시간 미정"}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Text numberOfLines={2} style={{ flex: 1, fontSize: 17, lineHeight: 24, fontWeight: "700", letterSpacing: -0.4,
            color: item.completed ? theme.gray : theme.ink, textDecorationLine: item.completed ? "line-through" : "none" }}>{item.place}</Text>
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={14} color={theme.gray} />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, lineHeight: 18, color: theme.inkSub }}>
            {[item.type, item.address].filter(Boolean).join(" · ")}
          </Text>
        </View>
      </Pressable>
      <TossPressable accessibilityLabel={item.place + " 수정"} onPress={onEdit} hoverBg="#F2F4F6" scaleTo={0.95}
        style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon name="edit-2" size={16} color={theme.inkSub} />
      </TossPressable>
    </View>
    {expanded && <View style={{ marginLeft: 52, marginBottom: 14, padding: 14, gap: 12, borderRadius: 12, backgroundColor: "#F5F7F6" }}>
      <Text style={{ fontSize: 13, lineHeight: 21, color: item.memo?.trim() ? theme.inkSub : theme.gray }}>{item.memo?.trim() || "아직 메모가 없어요."}</Text>
      {hasPin && <Pressable accessibilityRole="button" accessibilityLabel={item.place + " 지도에서 보기"} onPress={onFocus}
        style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36 }}>
        <Icon name="map-pin" size={14} color="#247A50" /><Text style={{ fontSize: 12, fontWeight: "600", color: "#247A50" }}>지도에서 보기</Text>
      </Pressable>}
    </View>}
    </View>
  );
}
