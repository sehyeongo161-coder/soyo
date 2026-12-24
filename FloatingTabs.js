import React from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { AppIcon, floatShadow, theme } from "./ui";

export default function FloatingTabs({ tabs, value, onChange, onAdd }) {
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
        {tabs.map((tab, idx) => {
          const active = value === tab.id;
          return (
            <React.Fragment key={tab.id}>
              {onAdd && idx === 1 && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="새 여행 만들기"
                  onPress={onAdd}
                  style={({ pressed }) => ({
                    width: 46,
                    height: 46,
                    borderRadius: 999,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: pressed ? "#21642C" : theme.greenDark,
                    transform: [{ scale: pressed ? 0.94 : 1 }],
                    ...(Platform.OS === "web" ? { cursor: "pointer" } : null),
                  })}
                >
                  <AppIcon name="plus" size={22} color="#FFFFFF" />
                </Pressable>
              )}
              <Pressable
                accessibilityRole="tab"
                accessibilityLabel={tab.label + " 탭"}
                accessibilityState={{ selected: active }}
                onPress={() => onChange(tab.id)}
                style={({ pressed }) => ({
                  flexDirection: "row",
                  minHeight: 46,
                  paddingHorizontal: tabs.length >= 3 ? 13 : 18,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 5,
                  backgroundColor: active
                    ? theme.greenSoft
                    : pressed
                      ? theme.inputBg
                      : "transparent",
                  opacity: pressed ? 0.8 : 1,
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
