import React from "react";
import { View, Text } from "react-native";
import { theme, TossPressable, AppIcon as Icon } from "./ui";

export default function ItineraryRow({ item, index, color, selected, hasPin, onFocus, onEdit, onComplete }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8,
      paddingVertical: 18, paddingHorizontal: 8, marginHorizontal: -8,
      borderRadius: 14, backgroundColor: selected ? "#EDF6F0" : "transparent" }}>
      <TossPressable accessibilityLabel={item.place + (item.completed ? " 완료 취소" : " 완료 표시")}
        onPress={onComplete} scaleTo={0.94}
        style={{ width: 44, minHeight: 48, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <View style={{ width: 28, height: 28, borderRadius: 10,
          backgroundColor: item.completed ? "#E5E8EB" : selected ? color : "#F2F4F6",
          alignItems: "center", justifyContent: "center" }}>
          {item.completed ? <Icon name="check" size={15} color={theme.inkSub} /> :
            <Text style={{ fontSize: 12, fontWeight: "700", color: selected ? "white" : theme.inkSub }}>{index + 1}</Text>}
        </View>
      </TossPressable>
      <TossPressable accessibilityLabel={item.place + (hasPin ? " 위치 보기" : " 위치 지정 및 수정")}
        onPress={hasPin ? onFocus : onEdit} scaleTo={0.995} style={{ flex: 1, minWidth: 0, gap: 5, minHeight: 60, justifyContent: "center" }}>
        <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>{[item.time || "시간 미정", item.duration].filter(Boolean).join(" · ")}</Text>
        <Text numberOfLines={2} style={{ fontSize: 17, lineHeight: 24, fontWeight: "700", letterSpacing: -0.4,
          color: item.completed ? theme.gray : theme.ink, textDecorationLine: item.completed ? "line-through" : "none" }}>{item.place}</Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          <Icon name={hasPin ? "map-pin" : "plus-circle"} size={12} color={hasPin ? theme.inkSub : "#247A50"} />
          <Text numberOfLines={1} style={{ flex: 1, fontSize: 12, lineHeight: 18, color: hasPin ? theme.inkSub : "#247A50" }}>
            {[item.type, hasPin ? item.address || "지도에서 보기" : "위치 지정"].filter(Boolean).join(" · ")}
          </Text>
        </View>
      </TossPressable>
      <TossPressable accessibilityLabel={item.place + " 수정"} onPress={onEdit} hoverBg="#F2F4F6" scaleTo={0.95}
        style={{ width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <Icon name="edit-2" size={16} color={theme.inkSub} />
      </TossPressable>
    </View>
  );
}
