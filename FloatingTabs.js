import React, { useState } from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { AppIcon, TossPressable, cardShadow, theme } from "./ui";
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
          borderRadius: 12,
          width:"100%", maxWidth:420,
          backgroundColor:theme.surface,
          ...cardShadow,
        }}
      >
        {spot && (
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              // onLayout의 x는 테두리를 포함하지만 left는 테두리 안쪽부터 센다.
              left: -2,
              top: 6,
              bottom: 6,
              width: spot.width,
              borderRadius: 12,
              backgroundColor: theme.gold,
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
                  pressBg={theme.gold}
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 12,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: theme.coral,borderWidth:1.5,borderColor:theme.ink,
                  }}
                >
                  <AppIcon name="plus" size={24} color={theme.ink} />
                </TossPressable>
              )}
              <Pressable
                accessibilityRole="tab"
                accessibilityLabel={tab.label + " 탭"}
                accessibilityState={{ selected: active }}
                aria-selected={active}
                onPress={() => onChange(tab.id)}
                onLayout={(e) => {
                  const { x, width } = e.nativeEvent.layout;
                  setSpots((old) => ({ ...old, [tab.id]: { x, width } }));
                }}
                style={({ pressed }) => ({
                  flexDirection: "column", flex:1,
                  minHeight: 48,
                  paddingHorizontal: 3,
                  borderRadius: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  backgroundColor: pressed && !active ? theme.inputBg : "transparent",
                  transform: [{ scale: pressed ? 0.965 : 1 }],
                  ...webTransition("transform, background-color", TIME.press),
                  ...(Platform.OS === "web" ? { cursor: "pointer" } : null),
                })}
              >
                <AppIcon
                  name={tab.icon}
                  size={23}
                  color={active ? theme.ink : theme.gray}
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: active ? "700" : "600",
                    color: active ? theme.ink : theme.inkSub,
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
