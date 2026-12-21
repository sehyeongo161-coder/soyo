import React from "react";
import { View, Text, Pressable, Platform } from "react-native";
import { AppIcon, floatShadow } from "./ui";

export default function FloatingTabs({ tabs, value, onChange }) {
  return <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0,
    bottom: Platform.OS === "ios" ? 30 : 22, alignItems: "center", paddingHorizontal: 20 }}>
    <View style={{ flexDirection: "row", width: 268, maxWidth: "100%", padding: 6, gap: 4,
      borderRadius: 999, borderWidth: 1, borderColor: "rgba(255,255,255,0.85)",
      backgroundColor: Platform.OS === "web" ? "rgba(255,255,255,0.93)" : "#FFFFFF",
      ...floatShadow,
      ...(Platform.OS === "web" ? { backdropFilter: "blur(18px)", WebkitBackdropFilter: "blur(18px)" } : {}) }}>
      {tabs.map((tab) => {
        const active = value === tab.id;
        return <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label + " 탭"}
          accessibilityState={{ selected: active }} onPress={() => onChange(tab.id)}
          style={({ pressed }) => ({ flex: 1, minHeight: 56, paddingHorizontal: 12,
            borderRadius: 999, alignItems: "center", justifyContent: "center", gap: 4,
            backgroundColor: active ? "#EDF6F0" : pressed ? "#F2F4F6" : "transparent", opacity: pressed ? 0.75 : 1 })}>
          <AppIcon name={tab.icon} size={21} color={active ? "#247A50" : "#8B95A1"} />
          <Text style={{ fontSize: 11, fontWeight: active ? "700" : "500", color: active ? "#247A50" : "#6B7684" }}>{tab.label}</Text>
        </Pressable>;
      })}
    </View>
  </View>;
}
