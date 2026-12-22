import React, { useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import { theme, TossPressable, AppIcon as Icon } from "./ui";
import { categoryIcons } from "./ScheduleControls";

export default function ItineraryRow({ item, index, color, selected, hasPin, onFocus, onEdit, onSaveMemo, onComplete, dragHandle }) {
  const [expanded, setExpanded] = useState(false);
  const [editingMemo, setEditingMemo] = useState(false);
  const [memoDraft, setMemoDraft] = useState(item.memo || "");
  const toggleExpanded = () => {
    setExpanded(v => {
      if (v) setEditingMemo(false);
      return !v;
    });
  };
  const startMemoEdit = () => {
    if (!onSaveMemo) {
      onEdit?.();
      return;
    }
    setMemoDraft(item.memo || "");
    setEditingMemo(true);
  };
  const saveMemo = () => {
    onSaveMemo?.(memoDraft.trim());
    setEditingMemo(false);
  };
  const cancelMemoEdit = () => {
    setMemoDraft(item.memo || "");
    setEditingMemo(false);
  };
  return (
    <View>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8,
      paddingVertical: 18, paddingHorizontal: 8, marginHorizontal: -8,
      borderRadius: 14, backgroundColor: selected ? "#EDF6F0" : "transparent" }}>
      {dragHandle}
      <TossPressable accessibilityLabel={item.place + (item.completed ? " 완료 취소" : " 완료 표시")}
        onPress={onComplete} scaleTo={0.94}
        style={{ width: 32, minHeight: 48, alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <View style={{ width: 28, height: 28, borderRadius: 10,
          backgroundColor: item.completed ? "#E5E8EB" : selected ? color : "#F2F4F6",
          alignItems: "center", justifyContent: "center" }}>
          <Icon name={item.completed ? "check" : categoryIcons[item.type] || categoryIcons.기타} size={18} color={selected && !item.completed ? "white" : theme.inkSub} />
        </View>
      </TossPressable>
      <Pressable accessibilityRole="button" accessibilityLabel={item.place + (expanded ? " 메모 접기" : " 메모 펼치기")} accessibilityState={{ expanded }}
        onPress={toggleExpanded} style={{ flex: 1, minWidth: 0, gap: 5, minHeight: 60, justifyContent: "center" }}>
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
    {expanded && <View style={{ marginLeft: 52, marginBottom: 14, padding: 14, gap: 10, borderRadius: 12, backgroundColor: "#F5F7F6" }}>
      {editingMemo ? (
        <View style={{ gap: 10 }}>
          <TextInput
            accessibilityLabel={item.place + " 메모 입력"}
            value={memoDraft}
            onChangeText={setMemoDraft}
            placeholder="메모를 입력해 주세요."
            placeholderTextColor={theme.gray}
            multiline
            autoFocus
            textAlignVertical="top"
            style={{
              minHeight: 76,
              paddingHorizontal: 12,
              paddingVertical: 10,
              borderRadius: 10,
              backgroundColor: "#FFFFFF",
              borderWidth: 1,
              borderColor: "#D6E5D2",
              fontSize: 13,
              lineHeight: 20,
              color: theme.ink,
            }}
          />
          <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
            <TossPressable accessibilityLabel="메모 수정 취소" onPress={cancelMemoEdit} hoverBg="#E6ECE8" scaleTo={0.96}
              style={{ paddingHorizontal: 12, minHeight: 34, borderRadius: 9, backgroundColor: "#ECEFED", alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>취소</Text>
            </TossPressable>
            <TossPressable accessibilityLabel="메모 저장" onPress={saveMemo} hoverBg={theme.greenDark} scaleTo={0.96}
              style={{ paddingHorizontal: 14, minHeight: 34, borderRadius: 9, backgroundColor: theme.green, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>저장</Text>
            </TossPressable>
          </View>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 8 }}>
            <Text style={{ flex: 1, fontSize: 13, lineHeight: 21, color: item.memo?.trim() ? theme.inkSub : theme.gray }}>
              {item.memo?.trim() || "아직 메모가 없어요."}
            </Text>
            <TossPressable accessibilityLabel={item.place + " 메모 수정"} onPress={startMemoEdit} hoverBg="#E6ECE8" scaleTo={0.94}
              style={{ width: 32, height: 32, borderRadius: 9, alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: -4, marginRight: -4 }}>
              <Icon name="edit-2" size={14} color={theme.inkSub} />
            </TossPressable>
          </View>
          {hasPin && <Pressable accessibilityRole="button" accessibilityLabel={item.place + " 지도에서 보기"} onPress={onFocus}
            style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, minHeight: 36 }}>
            <Icon name="map-pin" size={14} color="#247A50" /><Text style={{ fontSize: 12, fontWeight: "600", color: "#247A50" }}>지도에서 보기</Text>
          </Pressable>}
        </>
      )}
    </View>}
    </View>
  );
}
