import React, { useEffect, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { TIME, ease, webTransition } from "./motion";
import Svg, { Defs, LinearGradient, Stop, Rect, Path } from "react-native-svg";

const ICON_MAP = {
  "map-pin": "location",
  map: "map",
  compass: "compass",
  globe: "earth",
  navigation: "navigate",
  coffee: "cafe",
  home: "home",
  camera: "camera",
  "shopping-bag": "bag-handle",
  tag: "pricetag",
  "credit-card": "card",
  calendar: "calendar",
  "check-square": "checkbox",
  "check-circle": "checkmark-circle",
  circle: "ellipse-outline",
  check: "checkmark",
  "plus-circle": "add-circle",
  plus: "add",
  minus: "remove",
  search: "search",
  settings: "settings",
  sliders: "options",
  "edit-2": "pencil",
  "file-text": "document-text",
  download: "cloud-download",
  upload: "cloud-upload",
  "external-link": "open-outline",
  "arrow-up-right": "arrow-up",
  "arrow-right": "arrow-forward",
  "arrow-left": "arrow-back",
  maximize: "expand",
  x: "close",
  "chevron-right": "chevron-forward",
  "chevron-left": "chevron-back",
  "chevron-down": "chevron-down",
  "chevron-up": "chevron-up",
  clock: "time",
  wind: "compass",
};

export function AppIcon({ name, size = 18, color = "#392F26", style }) {
  const mapped = ICON_MAP[name] || name;
  return <Ionicons name={mapped} size={size} color={color} style={style} />;
}

export const fonts = {
  sans:
    Platform.OS === "web"
      ? '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif'
      : undefined,
  serif:
    Platform.OS === "web"
      ? '"Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif'
      : undefined,
};

export const theme = {
  bg: "#FFF3CE", surface: "#FFFCF3", surfaceTint: "#F9F1DD",
  sky: "#FFEBAB", gold: "#FFDA70", blue: "#AEE3EA", coral: "#FF9481",
  green: "#29736E", greenDark: "#195951",
  mint: "#9CDECA", greenSoft: "#D5EEE5", greenSoftHover: "#BCE4D8",
  ink: "#392F26", inkSub: "#665645", gray: "#806F5C",
  line: "#D6C5A6", inputBg: "#F4E9D3",
  danger: "#A73930", dangerSoft: "#FFE1D7", warn: "#935017", warnSoft: "#FFEDBC",
};

export const outline = { borderWidth: 1.8, borderColor: theme.ink };
export const cardShadow = {
  ...outline,
  ...(Platform.OS === "web"
    ? { boxShadow: "2px 3px 0 #4A382B" }
    : { shadowColor: theme.ink, shadowOffset: { width: 2, height: 3 },
        shadowOpacity: 0.8, shadowRadius: 0, elevation: 3 }),
};

export const floatShadow =
  Platform.OS === "web"
    ? { boxShadow: "0 8px 24px rgba(25, 31, 40, 0.10)" }
    : {
        shadowColor: "#392F26",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.1,
        shadowRadius: 16,
        elevation: 6,
      };

let styleInjected = false;
export function injectWebStyles() {
  if (Platform.OS !== "web" || styleInjected || typeof document === "undefined")
    return;
  styleInjected = true;

  const fontHref =
    "https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable-dynamic-subset.min.css";
  if (!document.querySelector(`link[href="${fontHref}"]`)) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = fontHref;
    document.head.appendChild(link);
  }

  const style = document.createElement("style");
  style.textContent = `
    * { box-sizing: border-box; }
    html, body, #root, button, input, textarea, select {
      font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif;
      background-color: ${theme.bg};
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
      word-break: keep-all;
    }
    #root [dir="auto"] {
      font-family: "Pretendard Variable", Pretendard, -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", sans-serif;
    }
    [role="button"]:focus-visible, [role="tab"]:focus-visible, [role="checkbox"]:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid ${theme.greenDark}; outline-offset: 2px; }
    #soyo-password-field:focus-within { outline: 2px solid ${theme.greenDark}; outline-offset: 2px; }
    #soyo-password-field input:focus { outline: none; }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }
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
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
export function TossPressable({
  children,
  onPress,
  style,
  scaleTo = 0.965,
  hoverBg,
  pressBg,
  disabled,
  accessibilityLabel,
  accessibilityRole = "button",
  accessibilityState,
  hitSlop,
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  // 웹은 CSS가, 네이티브는 Animated가 같은 곡선으로 움직인다.
  const press = (down) => {
    setPressed(down);
    if (Platform.OS === "web") return;
    Animated.timing(scale, {
      toValue: down ? scaleTo : 1,
      duration: TIME.press,
      easing: ease,
      useNativeDriver: true,
    }).start();
  };

  const activeBg = pressed ? (pressBg || hoverBg) : hovered ? hoverBg : null;

  return (
    <AnimatedPressable
      disabled={disabled} onPress={onPress} onPressIn={()=>press(true)} onPressOut={()=>press(false)}
      onHoverIn={()=>setHovered(true)} onHoverOut={()=>setHovered(false)}
      hitSlop={hitSlop} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, ...(disabled !== undefined ? { disabled: !!disabled } : {}) }}
      style={[style,activeBg?{backgroundColor:activeBg}:null,
        {transform:[{scale:Platform.OS==="web"?(pressed?scaleTo:1):scale}]},webTransition("transform, background-color",TIME.press),Platform.OS==="web"?{cursor:disabled?"default":"pointer"}:null]}>
      {children}
    </AnimatedPressable>
  );
}

export function Card({ children, style }) {
  return (
    <View
      style={[
        {
          backgroundColor: theme.surface,
          borderRadius: 14,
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
    green: { bg: theme.greenSoft, color: theme.greenDark },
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
      ? theme.greenDark
      : theme.greenSoft;
  const hoverBg = danger
    ? "#FADADA"
    : solid
      ? "#113E3B"
      : theme.greenSoftHover;
  const color = danger ? theme.danger : solid ? "#FFFFFF" : theme.greenDark;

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
          borderRadius: small ? 9 : 12, ...outline,
          paddingHorizontal: small ? 13 : 18,
          minHeight: small ? 44 : 50,
          opacity: disabled ? 0.55 : 1,
        },
        style,
      ]}
    >
      {icon && <AppIcon name={icon} size={small ? 15 : 17} color={color} />}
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
  const [translateX] = useState(() => new Animated.Value(0));
  const pad = 4;
  const segmentWidth = width > pad * 2 ? (width - pad * 2) / options.length : 0;

  useEffect(() => {
    if (!segmentWidth) return;
    Animated.timing(translateX, {
      toValue: activeIndex * segmentWidth,
      duration: TIME.tab,
      easing: ease,
      useNativeDriver: Platform.OS !== "web",
    }).start();
  }, [activeIndex, segmentWidth, translateX]);

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[
        {
          flexDirection: "row",
          backgroundColor: theme.inputBg,
          borderRadius: 12,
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
            backgroundColor: theme.gold,
            borderRadius: 8, ...outline,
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
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onChange(opt)}
            style={{
              flex: 1,
              minHeight: 44,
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
  const [anim] = useState(() => new Animated.Value(clamped));

  useEffect(() => {
    Animated.timing(anim, {
      toValue: clamped,
      duration: 350,
      easing: ease,
      useNativeDriver: false,
    }).start();
  }, [clamped, anim]);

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
            hoverBg={active ? theme.greenDark : "#EADDBD"}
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
      <Defs>
        <LinearGradient id="soyoLimeBg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0%" stopColor="#B8F274" />
          <Stop offset="100%" stopColor="#64CA46" />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" rx="23" fill="url(#soyoLimeBg)" />
      <Path
        d="M 23 87 C 19 72 34 65 45 75 C 56 85 76 89 78 72 C 80 57 62 56 45 52 C 28 48 25 34 36 28 C 47 22 51 39 60 42 C 65 43.5 68 42 69.5 40.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="7.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M 71 10 C 64.5 10 59.5 15 59.5 21.5 C 59.5 29.2 68.4 36.2 71 38.6 C 73.6 36.2 82.5 29.2 82.5 21.5 C 82.5 15 77.5 10 71 10 Z M 71 26.1 A 4.6 4.6 0 1 1 71 16.9 A 4.6 4.6 0 1 1 71 26.1 Z"
        fill="#FFFFFF"
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </Svg>
  );
}

// 모바일 웹에서 키보드가 열리면 브라우저가 입력칸을 따라 화면을 위로 밀기도 한다.
const noInsets = { top: 0, bottom: 0 };
export function useWebKeyboardInsets(active = true) {
  const [insets, setInsets] = useState(noInsets);

  useEffect(() => {
    if (!active || Platform.OS !== "web" || typeof window === "undefined") return undefined;
    const vv = window.visualViewport;
    if (!vv) return undefined;

    const update = () => {
      const covered = window.innerHeight - vv.height;
      const top = covered > 60 ? Math.max(0, Math.round(vv.offsetTop)) : 0;
      const bottom = covered > 60 ? Math.max(0, Math.round(covered - vv.offsetTop)) : 0;
      setInsets(prev => prev.top === top && prev.bottom === bottom ? prev : { top, bottom });
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, [active]);

  return active ? insets : noInsets;
}

export function useWebKeyboardInset(active = true) {
  const { bottom } = useWebKeyboardInsets(active);
  return bottom > 60 ? bottom : 0;
}
