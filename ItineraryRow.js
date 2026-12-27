import React, { useState } from "react";
import { View, Text, Pressable, TextInput } from "react-native";
import { theme, TossPressable, AppIcon as Icon } from "./ui";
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
  onSaveMemo,
  onComplete,
  dragHandle,
  draft,
  onDraft,
}) {
  const memoText =
    typeof item.memo === "string"
      ? item.memo
      : item.memo == null
        ? ""
        : String(item.memo);
  const [expanded, setExpanded] = useState(draft !== undefined);
  const [editingMemo, setEditingMemo] = useState(draft !== undefined);
  const [memoDraft, setMemoDraft] = useState(draft !== undefined ? draft : memoText);
  const hasMemo = !!memoText.trim();
  const changeDraft = (v) => {
    setMemoDraft(v);
    onDraft?.(v);
  };

  const toggleExpanded = () => {
    setExpanded((v) => {
      if (v && editingMemo) return v;
      return !v;
    });
  };
  const startMemoEdit = () => {
    if (!onSaveMemo) {
      onEdit?.();
      return;
    }
    changeDraft(memoText);
    setEditingMemo(true);
  };
  const saveMemo = () => {
    onSaveMemo?.(memoDraft.trim());
    onDraft?.(undefined);
    setEditingMemo(false);
  };
  const cancelMemoEdit = () => {
    setMemoDraft(memoText);
    onDraft?.(undefined);
    setEditingMemo(false);
  };

  return (
    <View>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 2, paddingVertical: 12, paddingHorizontal: 5,
          borderWidth: 1.6, borderColor: theme.ink, borderRadius: 13,
          backgroundColor: selected ? "#FFE7A0" : theme.surface,
        }}
      >
        {dragHandle}
        <TossPressable
          accessibilityLabel={
            item.place + (item.completed ? " 완료 취소" : " 완료 표시")
          }
          accessibilityRole="checkbox"
          accessibilityState={{ checked: !!item.completed }}
          onPress={onComplete}
          style={{
            width: 40,
            minHeight: 44,
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Icon
            name={item.completed ? "check-circle" : "circle"}
            size={22}
            color={item.completed ? "#195951" : "#978263"}
          />
        </TossPressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            onInspect
              ? item.place + " 장소 정보 보기"
              : item.place + (expanded ? " 메모 접기" : " 메모 펼치기")
          }
          accessibilityState={onInspect ? undefined : { expanded }}
          onPress={onInspect || toggleExpanded}
          style={{
            flex: 1,
            minWidth: 0,
            gap: 4,
            minHeight: 54,
            justifyContent: "center",
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text style={{ fontSize: 12,fontWeight:"800",color:theme.ink,backgroundColor:theme.gold,paddingVertical:3,paddingHorizontal:7,borderRadius:5 }}>
              {index + 1} · {item.time || "시간 미정"}
            </Text>
            <CategoryBadge
              type={item.type}
              size={26}
              radius={8}
              completed={item.completed}
              selected={selected}
              selectedColor={color}
            />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Text
              numberOfLines={2}
              style={{
                flex: 1,
                fontSize: 16,
                lineHeight: 22,
                fontWeight: "700",
                letterSpacing: -0.3,
                color: item.completed ? theme.gray : theme.ink,
                textDecorationLine: item.completed ? "line-through" : "none",
              }}
            >
              {item.place}
            </Text>
            <Icon
              name={onInspect ? "chevron-right" : expanded ? "chevron-up" : "chevron-down"}
              size={14}
              color={theme.gray}
            />
          </View>
          <Text
            numberOfLines={1}
            style={{ fontSize: 13, lineHeight: 19, color: theme.inkSub }}
          >
            {[item.type, item.address].filter(Boolean).join(" · ")}
          </Text>
          {!expanded && hasMemo && (
            <Text
              numberOfLines={1}
              style={{ fontSize: 13, lineHeight: 19, color: theme.gray }}
            >
              {memoText.trim()}
            </Text>
          )}
        </Pressable>

        <View style={{ flexDirection: "row", alignItems: "center", gap: 2, flexShrink: 0 }}>
          {hasPin && (
            <TossPressable
              accessibilityLabel={item.place + " 지도에서 보기"}
              onPress={onFocus}
              hoverBg="#E4F1E9"
              style={{
                width: 44,
                height: 44,
                borderRadius: 11,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: selected ? "#F6DC98" : "#F6EBD4",
              }}
            >
              <Icon name="map-pin" size={16} color="#195951" />
            </TossPressable>
          )}
          <TossPressable
            accessibilityLabel={item.place + " 수정"}
            onPress={onEdit}
            hoverBg="#F9EED7"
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

      {expanded && (
        <View
          style={{
            marginLeft: 42,
            marginBottom: 12,
            padding: 14,
            gap: 10,
            borderRadius: 12,
            backgroundColor: "#FBF0D6",
          }}
        >
          {editingMemo ? (
            <View style={{ gap: 10 }}>
              <TextInput
                accessibilityLabel={item.place + " 메모 입력"}
                value={memoDraft}
                onChangeText={changeDraft}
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
                  borderColor: "#D5EEE5",
                  fontSize: 13,
                  lineHeight: 20,
                  color: theme.ink,
                }}
              />
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "flex-end",
                  gap: 8,
                }}
              >
                <TossPressable
                  accessibilityLabel="메모 수정 취소"
                  onPress={cancelMemoEdit}
                  hoverBg="#EBDDBF"
                  style={{
                    paddingHorizontal: 12,
                    minHeight: 34,
                    borderRadius: 9,
                    backgroundColor: "#F2E9D6",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "600",
                      color: theme.inkSub,
                    }}
                  >
                    취소
                  </Text>
                </TossPressable>
                <TossPressable
                  accessibilityLabel="메모 저장"
                  onPress={saveMemo}
                  hoverBg={theme.greenDark}
                  style={{
                    paddingHorizontal: 14,
                    minHeight: 34,
                    borderRadius: 9,
                    backgroundColor: "#195951",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: "700",
                      color: "#FFFFFF",
                    }}
                  >
                    저장
                  </Text>
                </TossPressable>
              </View>
            </View>
          ) : (
            <View
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                gap: 8,
              }}
            >
              <Text
                style={{
                  flex: 1,
                  fontSize: 13,
                  lineHeight: 21,
                  color: hasMemo ? theme.inkSub : theme.gray,
                }}
              >
                {hasMemo ? memoText.trim() : "아직 메모가 없어요."}
              </Text>
              <TossPressable
                accessibilityLabel={item.place + " 메모 수정"}
                onPress={startMemoEdit}
                hoverBg="#EBDDBF"
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  marginTop: -4,
                  marginRight: -4,
                }}
              >
                <Icon name="edit-2" size={14} color={theme.inkSub} />
              </TossPressable>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
