import React, { useState } from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { AppIcon, TossPressable, floatShadow, theme } from "./ui";
import { TIME, webTransition } from "./motion";

export default function FloatingTabs({ tabs, value, onChange, onAdd }) {
  const [spots, setSpots] = useState({});
  const spot = spots[value];
  return (
    <View
      pointerEvents="box-none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        bottom: Platform.OS === "ios" ? 26 : 18,
        paddingBottom: Platform.OS === "web" ? "env(safe-area-inset-bottom, 0px)" : 0,
        alignItems: "center",
        paddingHorizontal: 16,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          padding: 6,
          gap: 6,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: theme.line,
          backgroundColor:
            Platform.OS === "web" ? "rgba(255,255,255,0.96)" : "#FFFFFF",
          ...floatShadow,
          ...(Platform.OS === "web"
            ? {
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
              }
            : {}),
        }}
      >
        {spot && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              // onLayout의 x는 테두리를 포함하지만 left는 테두리 안쪽부터 센다.
              left: -1,
              top: 6,
              bottom: 6,
              width: spot.width,
              borderRadius: 999,
              backgroundColor: theme.greenSoft,
              transform: [{ translateX: spot.x }],
              ...webTransition("transform, width", TIME.tab),
            }}
          />
        )}
        {tabs.map((tab, idx) => {
          const active = value === tab.id;
          return (
            <React.Fragment key={tab.id}>
              {onAdd && idx === 1 && (
                <TossPressable
                  accessibilityLabel="새 여행 만들기"
                  onPress={onAdd}
                  pressBg="#21642C"
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: theme.greenDark,
                  }}
                >
                  <AppIcon name="plus" size={22} color="#FFFFFF" />
                </TossPressable>
              )}
              <Pressable
                accessibilityRole="tab"
                accessibilityLabel={tab.label + " 탭"}
                accessibilityState={{ selected: active }}
                onPress={() => onChange(tab.id)}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  setSpots((old) => ({ ...old, [tab.id]: { x, width } }));
                }}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  minHeight: 46,
                  paddingHorizontal: tabs.length >= 3 ? 13 : 18,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  backgroundColor: pressed && !active ? theme.inputBg : "transparent",
                  transform: [{ scale: pressed ? 0.965 : 1 }],
                  ...webTransition("transform, background-color", TIME.press),
                  ...(Platform.OS === "web" ? { cursor: "pointer" } : null),
                })}
              >
                <AppIcon
                  name={tab.icon}
                  size={18}
                  color={active ? theme.greenDark : theme.gray}
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: active ? "700" : "600",
                    color: active ? theme.greenDark : theme.inkSub,
                  }}
                >
                  {tab.label}
                </Text>
              </Pressable>
            </React.Fragment>
          );
        })}
      </View>
    </View>
  );
}
