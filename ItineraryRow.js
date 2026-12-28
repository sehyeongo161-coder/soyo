import React from "react";
import { View, Text } from "react-native";
import { theme, TossPressable, AppIcon as Icon } from "./ui";
import { MotionPop, TIME, webTransition } from "./motion";
import { CategoryBadge } from "./CategoryIcon";

export default function ItineraryRow({
  item,
  index,
  color,
  selected,
  hasPin,
  onFocus,
  onInspect,
  onEdit,
  onComplete,
  dragHandle,
}) {
  const memoText =
    typeof item.memo === "string"
      ? item.memo
      : item.memo == null
        ? ""
        : String(item.memo);
  const hasMemo = !!memoText.trim();
  return (
    <View
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          gap: 2, paddingVertical: 6, paddingHorizontal: 5,
          borderWidth: 1, borderColor: selected ? color : theme.line, borderRadius: 12,
          backgroundColor: selected ? "#FFE7A0" : theme.surface,
        },
        // 드래그 이동(transform)과 겹치지 않게 배경·테두리만 부드럽게 전환한다.
        webTransition("background-color, border-color", TIME.press),
      ]}
    >
      {dragHandle}
      <TossPressable
        accessibilityLabel={
          item.place + (item.completed ? " 완료 취소" : " 완료 표시")
        }
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!item.completed }}
        scaleTo={0.9}
        onPress={onComplete}
        style={{
          width: 40,
          minHeight: 44,
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <MotionPop trigger={!!item.completed} enabled={!!item.completed}>
          <Icon
            name={item.completed ? "check-circle" : "circle"}
            size={22}
            color={item.completed ? "#195951" : "#978263"}
          />
        </MotionPop>
      </TossPressable>

      <TossPressable
        accessibilityRole="button"
        accessibilityLabel={item.place + " 장소 정보 보기"}
        onPress={onInspect}
        scaleTo={0.985}
        hoverBg={selected ? "#FCE08D" : "#FFF6DB"}
        pressBg={selected ? "#F6D77B" : "#F9EED7"}
        style={{
          flex: 1,
          minWidth: 0,
          gap: 4,
          paddingVertical: 6,
          paddingHorizontal: 4,
          borderRadius: 10,
          minHeight: 64,
          justifyContent: "center",
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={{ fontSize: 12, fontWeight: "800", color: theme.ink, backgroundColor: theme.gold, minWidth: 22, lineHeight: 22, textAlign: "center", borderRadius: 11 }}>
            {index + 1}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: 13, fontWeight: "700", color: item.time ? theme.greenDark : theme.inkSub, fontVariant: ["tabular-nums"], flexShrink: 1 }}>
            {item.time || "시간 미정"}
          </Text>
          <CategoryBadge
            type={item.type}
            size={22}
            radius={8}
            completed={item.completed}
            selected={selected}
            selectedColor={color}
          />
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text
            numberOfLines={2}
            style={[
              {
                flex: 1,
                fontSize: 16,
                lineHeight: 22,
                fontWeight: "700",
                letterSpacing: -0.3,
                color: item.completed ? theme.gray : theme.ink,
                textDecorationLine: item.completed ? "line-through" : "none",
              },
              webTransition("color", TIME.press),
            ]}
          >
            {item.place}
          </Text>
          <Icon
            name="chevron-right"
            size={14}
            color={theme.gray}
          />
        </View>
        {!!item.address && (
          <Text numberOfLines={1} style={{ fontSize: 13, lineHeight: 18, color: theme.inkSub }}>
            {item.address}
          </Text>
        )}
        {hasMemo && (
          <Text
            numberOfLines={1}
            style={{ fontSize: 13, lineHeight: 19, color: theme.gray }}
          >
            {memoText.trim()}
          </Text>
        )}
      </TossPressable>

      <View style={{ alignItems: "center", flexShrink: 0 }}>
        {hasPin && (
          <TossPressable
            accessibilityLabel={item.place + " 지도에서 보기"}
            onPress={onFocus}
            scaleTo={0.93}
            hoverBg="#E4F1E9"
            pressBg="#D3E7DB"
            style={{
              width: 44,
              height: 44,
              borderRadius: 11,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: selected ? "#F6DC98" : "transparent",
            }}
          >
            <Icon name="map-pin" size={16} color="#195951" />
          </TossPressable>
        )}
        <TossPressable
          accessibilityLabel={item.place + " 수정"}
          onPress={onEdit}
          scaleTo={0.93}
          hoverBg="#F9EED7"
          pressBg="#F2E2C2"
          style={{
            width: 44,
            height: 44,
            borderRadius: 11,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="edit-2" size={16} color={theme.inkSub} />
        </TossPressable>
      </View>
    </View>
  );
}
