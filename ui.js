import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Icon from "@expo/vector-icons/Feather";
import Svg, { Rect, Path, Circle, G } from "react-native-svg";

export const theme = {
  bg: "#F4F6F3",
  surface: "#FFFFFF",
  surfaceTint: "#F9FBF8",
  green: "#49B838",
  greenDark: "#389928",
  greenSoft: "#EEF9E6",
  greenSoftHover: "#DCF3CA",
  ink: "#191F28",
  inkSub: "#4E5968",
  gray: "#8B95A1",
  line: "#ECEFF2",
  inputBg: "#F3F5F7",
  danger: "#D93829",
  dangerSoft: "#FEECEC",
  warn: "#D96B27",
  warnSoft: "#FFF3E8",
};

export const cardShadow =
  Platform.OS === "web"
    ? { boxShadow: "0 2px 14px rgba(25, 31, 40, 0.045)" }
    : {
        shadowColor: "#191F28",
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 10,
        elevation: 2,
      };

export const floatShadow =
  Platform.OS === "web"
    ? { boxShadow: "0 8px 28px rgba(25, 31, 40, 0.10)" }
    : {
        shadowColor: "#191F28",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.12,
        shadowRadius: 16,
        elevation: 6,
      };

let styleInjected = false;
export function injectWebStyles() {
  if (Platform.OS !== "web" || styleInjected || typeof document === "undefined")
    return;
  styleInjected = true;
  const style = document.createElement("style");
  style.textContent = `
    * { box-sizing: border-box; }
    html, body, #root {
      font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif;
      background-color: ${theme.bg};
      -webkit-font-smoothing: antialiased;
    }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(139, 149, 161, 0.35); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(139, 149, 161, 0.6); }
  `;
  document.head.appendChild(style);
  if (
    typeof navigator !== "undefined" &&
    "serviceWorker" in navigator &&
    typeof window !== "undefined" &&
    (window.location.protocol === "https:" ||
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1")
  ) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export function TossPressable({
  children,
  onPress,
  style,
  scaleTo = 0.965,
  hoverBg,
  disabled,
  accessibilityLabel,
  accessibilityRole = "button",
  hitSlop,
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const [hovered, setHovered] = useState(false);

  const pressIn = () => {
    Animated.timing(scale, {
      toValue: scaleTo,
      duration: 90,
      easing: Easing.out(Easing.quad),
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  const pressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      friction: 7,
      tension: 210,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  };

  return (
    <AnimatedPressable
      disabled={disabled} onPress={onPress} onPressIn={pressIn} onPressOut={pressOut}
      onHoverIn={()=>setHovered(true)} onHoverOut={()=>setHovered(false)}
      hitSlop={hitSlop} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel}
      style={[style,hovered&&hoverBg?{backgroundColor:hoverBg}:null,
        {transform:[{scale}]},Platform.OS==="web"?{cursor:disabled?"default":"pointer"}:null]}>
      {children}
    </AnimatedPressable>
  );
}

export function FadeSlideView({ children, triggerKey, style, distance = 12 }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(distance)).current;

  useEffect(() => {
    opacity.setValue(0);
    translateY.setValue(distance);
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== "web",
      }),
    ]).start();
  }, [triggerKey]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function Card({ children, style }) {
  return (
    <View
      style={[
        {
          backgroundColor: theme.surface,
          borderRadius: 22,
          padding: 20,
          ...cardShadow,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Badge({ label, tone = "green" }) {
  const palettes = {
    green: { bg: theme.greenSoft, color: theme.green },
    warn: { bg: theme.warnSoft, color: theme.warn },
    danger: { bg: theme.dangerSoft, color: theme.danger },
    neutral: { bg: theme.bg, color: theme.inkSub },
  };
  const p = palettes[tone] || palettes.neutral;
  return (
    <View
      style={{
        backgroundColor: p.bg,
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        alignSelf: "flex-start",
      }}
    >
      <Text style={{ fontSize: 12, fontWeight: "700", color: p.color }}>
        {label}
      </Text>
    </View>
  );
}

export function TossButton({
  title,
  icon,
  onPress,
  solid = false,
  danger = false,
  small = false,
  disabled = false,
  style,
}) {
  const bg = danger
    ? theme.dangerSoft
    : solid
      ? theme.green
      : theme.greenSoft;
  const hoverBg = danger
    ? "#FADADA"
    : solid
      ? theme.greenDark
      : theme.greenSoftHover;
  const color = danger ? theme.danger : solid ? "#FFFFFF" : theme.green;

  return (
    <TossPressable
      onPress={onPress}
      disabled={disabled}
      hoverBg={hoverBg}
      accessibilityLabel={title || "버튼"}
      style={[
        {
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          backgroundColor: bg,
          borderRadius: small ? 12 : 16,
          paddingHorizontal: small ? 13 : 18,
          minHeight: small ? 38 : 50,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {icon && <Icon name={icon} size={small ? 15 : 17} color={color} />}
      {!!title && (
        <Text
          style={{
            fontSize: small ? 14 : 15,
            fontWeight: "700",
            color,
          }}
        >
          {title}
        </Text>
      )}
    </TossPressable>
  );
}

export function SegmentedControl({ options, value, onChange, style }) {
  const [width, setWidth] = useState(0);
  const activeIndex = Math.max(0, options.indexOf(value));
  const translateX = useRef(new Animated.Value(0)).current;
  const pad = 4;
  const segmentWidth = width > pad * 2 ? (width - pad * 2) / options.length : 0;

  useEffect(() => {
    if (!segmentWidth) return;
    Animated.spring(translateX, {
      toValue: activeIndex * segmentWidth,
      friction: 10,
      tension: 120,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [activeIndex, segmentWidth]);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        {
          flexDirection: "row",
          backgroundColor: theme.bg,
          borderRadius: 14,
          padding: pad,
          position: "relative",
        },
        style,
      ]}
    >
      {segmentWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: "absolute",
            top: pad,
            bottom: pad,
            left: pad,
            width: segmentWidth,
            backgroundColor: theme.surface,
            borderRadius: 11,
            transform: [{ translateX }],
            ...(Platform.OS === "web"
              ? { boxShadow: "0 2px 8px rgba(25, 31, 40, 0.08)" }
              : { elevation: 2 }),
          }}
        />
      )}
      {options.map((opt) => {
        const active = opt === value;
        return (
          <Pressable
            key={opt}
            onPress={() => onChange(opt)}
            style={{
              flex: 1,
              paddingVertical: 10,
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1,
              ...(Platform.OS === "web" ? { cursor: "pointer" } : null),
            }}
          >
            <Text
              style={{
                fontSize: 14,
                fontWeight: active ? "700" : "600",
                color: active ? theme.ink : theme.gray,
              }}
            >
              {opt}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({ ratio, color = theme.green, trackColor = theme.bg, height = 8 }) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0));
  const anim = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: clamped,
      duration: 380,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped]);

  const widthInterpolated = anim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <View
      style={{
        height,
        borderRadius: 999,
        backgroundColor: trackColor,
        overflow: "hidden",
      }}
    >
      <Animated.View
        style={{
          height: "100%",
          width: widthInterpolated,
          backgroundColor: color,
          borderRadius: 999,
        }}
      />
    </View>
  );
}

export function ChipBar({ options, value, select, wrap = false }) {
  const content = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 7,
        flexWrap: wrap ? "wrap" : "nowrap",
      }}
    >
      {options.map((x) => {
        const active = x === value;
        return (
          <TossPressable
            key={x}
            onPress={() => select(x)}
            hoverBg={active ? theme.greenDark : "#E5E8EB"}
            style={{
              backgroundColor: active ? theme.green : theme.bg,
              borderRadius: 999,
              paddingHorizontal: 14,
              paddingVertical: 8,
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: active ? "#FFFFFF" : theme.inkSub,
              }}
            >
              {x}
            </Text>
          </TossPressable>
        );
      })}
    </View>
  );

  if (wrap) return content;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0 }}
    >
      {content}
    </ScrollView>
  );
}

export function SoyoLogo({ size = 30 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="소요 로고">
      <Rect x="0" y="0" width="100" height="100" rx="24" fill={theme.green} />
      <G transform="rotate(14 50 50)">
        <Path
          d="M50 20C36.7 20 26 30.7 26 44C26 60.4 44.3 75.6 48.2 78.7C49.2 79.5 50.8 79.5 51.8 78.7C55.7 75.6 74 60.4 74 44C74 30.7 63.3 20 50 20Z"
          fill="#FFFFFF"
        />
        <Circle cx="50" cy="44" r="9.5" fill={theme.green} />
      </G>
    </Svg>
  );
}
