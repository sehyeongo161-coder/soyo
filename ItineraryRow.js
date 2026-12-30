import React from "react";
import { View, Text, Platform } from "react-native";
import { theme, TossPressable, AppIcon as Icon } from "./ui";
import { MotionPop, TIME, webTransition } from "./motion";
import { CategoryBadge } from "./CategoryIcon";

const wrapText = Platform.OS === "web" ? { overflowWrap: "anywhere", wordBreak: "normal" } : null;
const actionStyle = {
  minWidth: 60, minHeight: 44, paddingHorizontal: 10, paddingVertical: 8,
  borderRadius: 10, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5,
};

export default function ItineraryRow({
  item, index, color, selected, hasPin, onFocus, onInspect, onEdit, onComplete, dragHandle,
}) {
  const memoText = item.memo == null ? "" : String(item.memo).trim();
  const timeText = typeof item.time === "string" ? item.time.trim() : item.time;
  const place = item.place || "이름 없는 장소";
  return (
    <View style={[
      {
        flexDirection: "row", alignItems: "flex-start", gap: 4,
        paddingVertical: 8, paddingHorizontal: 6,
        borderWidth: 1, borderColor: selected ? color : theme.line, borderRadius: 12,
        backgroundColor: selected ? "#FFE7A0" : theme.surface,
      },
      // 행 이동과 겹치지 않게 배경과 테두리만 전환한다.
      webTransition("background-color, border-color", TIME.press),
    ]}>
      {dragHandle}
      <View style={{ flex: 1, minWidth: 0, gap: 8 }}>
        <TossPressable
          accessibilityRole="button"
          accessibilityLabel={[
            `${index + 1}번째, ${place}`, timeText || "시간 미정",
            item.completed ? "완료한 일정" : "예정된 일정", item.address,
            memoText ? `메모: ${memoText}` : "", "장소 정보 보기",
          ].filter(Boolean).join(". ")}
          onPress={onInspect}
          scaleTo={0.985}
          hoverBg={selected ? "#FCE08D" : "#FFF6DB"}
          pressBg={selected ? "#F6D77B" : "#F9EED7"}
          style={{ minWidth: 0, gap: 6, padding: 4, borderRadius: 10, minHeight: 64 }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 6 }}>
            <Text style={{ fontSize: 12, fontWeight: "800", color: theme.ink, backgroundColor: theme.gold, minWidth: 24, lineHeight: 24, textAlign: "center", borderRadius: 12 }}>
              {index + 1}
            </Text>
            <Text style={{ fontSize: 13, lineHeight: 20, fontWeight: "700", color: timeText ? theme.greenDark : theme.inkSub, fontVariant: ["tabular-nums"], flexShrink: 1 }}>
              {timeText || "시간 미정"}
            </Text>
            <CategoryBadge type={item.type} size={22} radius={8} completed={item.completed} selected={selected} selectedColor={color} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={[
              {
                flex: 1, minWidth: 0, fontSize: 16, lineHeight: 23, fontWeight: "700", letterSpacing: -0.3,
                color: item.completed ? theme.gray : theme.ink,
                textDecorationLine: item.completed ? "line-through" : "none",
              },
              wrapText, webTransition("color", TIME.press),
            ]}>{place}</Text>
            <Icon name="chevron-right" size={14} color={theme.gray} />
          </View>
          {!!item.address && <Text numberOfLines={2} style={[{ fontSize: 13, lineHeight: 19, color: theme.inkSub }, wrapText]}>{item.address}</Text>}
          {!!memoText && <Text numberOfLines={3} style={[{ fontSize: 13, lineHeight: 20, color: theme.inkSub }, wrapText]}>메모 · {memoText}</Text>}
        </TossPressable>

        {/* 장소 정보 영역과 분리하고 동작 이름을 표시해 완료·수정 오조작을 줄인다. */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, paddingTop: 6, borderTopWidth: 1, borderTopColor: theme.line }}>
          <TossPressable
            accessibilityLabel={place + (item.completed ? " 완료 취소" : " 완료 표시")}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: !!item.completed }}
            scaleTo={0.96}
            onPress={onComplete}
            hoverBg="#E4F1E9"
            pressBg="#D3E7DB"
            style={[actionStyle, { backgroundColor: item.completed ? theme.greenSoft : theme.surfaceTint }]}
          >
            <MotionPop trigger={!!item.completed} enabled={!!item.completed}>
              <Icon name={item.completed ? "check-circle" : "circle"} size={19} color={theme.greenDark} />
            </MotionPop>
            <Text style={{ fontSize: 13, fontWeight: "700", color: theme.greenDark }}>{item.completed ? "완료됨" : "완료"}</Text>
          </TossPressable>
          {hasPin && <TossPressable
            accessibilityLabel={place + " 지도에서 보기"}
            accessibilityState={{ selected: !!selected }}
            onPress={onFocus} scaleTo={0.96} hoverBg="#E4F1E9" pressBg="#D3E7DB"
            style={[actionStyle, { backgroundColor: selected ? "#F6DC98" : "transparent" }]}
          >
            <Icon name="map-pin" size={16} color={theme.greenDark} />
            <Text style={{ fontSize: 13, color: theme.greenDark }}>지도</Text>
          </TossPressable>}
          <TossPressable
            accessibilityLabel={place + " 수정"}
            onPress={onEdit} scaleTo={0.96} hoverBg="#F9EED7" pressBg="#F2E2C2"
            style={[actionStyle, { marginLeft: "auto", borderWidth: 1, borderColor: theme.line }]}
          >
            <Icon name="edit-2" size={16} color={theme.inkSub} />
            <Text style={{ fontSize: 13, color: theme.inkSub }}>수정</Text>
          </TossPressable>
        </View>
      </View>
    </View>
  );
}
