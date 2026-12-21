import React from "react";
import { View, Text } from "react-native";
import Icon from "@expo/vector-icons/Feather";
import { theme, TossPressable } from "./ui";

export default function ItineraryRow({
  item,
  index,
  color,
  selected,
  hasPin,
  onFocus,
  onEdit,
  onComplete,
}) {
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 13,
        paddingHorizontal: 10,
        marginHorizontal: -10,
        borderRadius: 16,
        backgroundColor: selected ? "#EDF6F2" : "transparent",
      }}
    >
      <TossPressable
        accessibilityLabel={
          item.place + (item.completed ? " 완료 취소" : " 완료 표시")
        }
        onPress={onComplete}
        scaleTo={0.88}
        style={{
          width: 34,
          height: 34,
          borderRadius: 999,
          backgroundColor: item.completed ? "#DCE4E0" : color,
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        {item.completed ? (
          <Icon name="check" size={16} color="#FFFFFF" />
        ) : (
          <Text style={{ fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>
            {index + 1}
          </Text>
        )}
      </TossPressable>

      <TossPressable
        accessibilityLabel={item.place + (hasPin ? " 위치 보기" : " 수정")}
        onPress={hasPin ? onFocus : onEdit}
        scaleTo={0.985}
        style={{ flex: 1, minWidth: 0, gap: 4 }}
      >
        <Text
          numberOfLines={2}
          style={{
            fontSize: 16,
            lineHeight: 22,
            fontWeight: "700",
            color: item.completed ? theme.gray : theme.ink,
            textDecorationLine: item.completed ? "line-through" : "none",
            letterSpacing: -0.2,
          }}
        >
          {item.place}
        </Text>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 6,
          }}
        >
          <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>
            {[item.time || "시간 미정", item.type, item.duration]
              .filter(Boolean)
              .join(" · ")}
          </Text>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 3,
              backgroundColor: hasPin ? theme.greenSoft : theme.warnSoft,
              paddingHorizontal: 7,
              paddingVertical: 2,
              borderRadius: 99,
            }}
          >
            <Icon
              name={hasPin ? "map-pin" : "plus-circle"}
              size={10}
              color={hasPin ? theme.green : theme.warn}
            />
            <Text
              style={{
                fontSize: 10,
                fontWeight: "700",
                color: hasPin ? theme.green : theme.warn,
              }}
            >
              {hasPin ? "지도" : "위치 지정"}
            </Text>
          </View>
        </View>
      </TossPressable>

      <TossPressable
        accessibilityLabel={item.place + " 수정"}
        onPress={onEdit}
        hoverBg={theme.bg}
        scaleTo={0.9}
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          alignItems: "center",
          justifyContent: "center",
          flexShrink: 0,
        }}
      >
        <Icon name="chevron-right" size={18} color={theme.gray} />
      </TossPressable>
    </View>
  );
}
