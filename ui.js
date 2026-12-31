import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { TIME, ease, reducedMotion, webTransition } from "./motion";
import Svg, { Circle, Rect, Path } from "react-native-svg";
const { iconParts } = require("./appArt");
const shapes = { Circle, Rect, Path };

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
  const parts = iconParts(mapped, color);
  if (parts) return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style} accessible={false}>
      {parts.map(([tag, props], i) => React.createElement(shapes[tag], { ...props, key: i }))}
    </Svg>
  );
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
  ink: "#392F26", inkSub: "#665645", gray: "#73604B",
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

export const floatShadow = cardShadow;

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
    [role="button"]:focus-visible, [role="tab"]:focus-visible, [role="checkbox"]:focus-visible, [role="radio"]:focus-visible, button:focus-visible, input:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid ${theme.greenDark}; outline-offset: 2px; }
    @media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: rgba(128, 111, 92, 0.35); border-radius: 999px; }
    ::-webkit-scrollbar-thumb:hover { background: rgba(128, 111, 92, 0.6); }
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
    const rawBase = String(process.env.EXPO_PUBLIC_BASE_URL || "").trim().replace(/^\/+|\/+$/g, "");
    const basePath = rawBase ? `/${rawBase}/` : "/";
    navigator.serviceWorker.register(`${basePath}sw.js`, { scope: basePath }).catch(() => {});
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
  onLongPress,
  delayLongPress,
  onPressOut,
  accessibilityActions,
  onAccessibilityAction,
}) {
  const [scale] = useState(() => new Animated.Value(1));
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);

  // 웹은 CSS가, 네이티브는 Animated가 같은 곡선으로 움직인다.
  const press = (down) => {
    setPressed(down);
    if (Platform.OS === "web") return;
    if (reducedMotion() || scaleTo === 1) { scale.setValue(1); return; }
    Animated.timing(scale, {
      toValue: down ? scaleTo : 1,
      duration: down ? 85 : TIME.press,
      easing: ease,
      useNativeDriver: true,
    }).start();
  };

  const activeBg = pressed ? (pressBg || hoverBg) : hovered ? hoverBg : null;
  const webAria = Platform.OS === "web" && accessibilityState ? {
    ...(accessibilityState.selected !== undefined
      ? (accessibilityRole === "button" ? { "aria-pressed": !!accessibilityState.selected } : { "aria-selected": !!accessibilityState.selected })
      : null),
    ...(accessibilityState.expanded !== undefined ? { "aria-expanded": !!accessibilityState.expanded } : null),
    ...(accessibilityState.checked !== undefined ? { "aria-checked": accessibilityState.checked } : null),
  } : null;

  return (
    <AnimatedPressable
      disabled={disabled} onPress={onPress} onPressIn={()=>press(true)} onPressOut={()=>{press(false);onPressOut?.();}}
      onLongPress={onLongPress} delayLongPress={delayLongPress}
      accessibilityActions={accessibilityActions} onAccessibilityAction={onAccessibilityAction}
      onHoverIn={()=>setHovered(true)} onHoverOut={()=>setHovered(false)}
      hitSlop={hitSlop} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, ...(disabled !== undefined ? { disabled: !!disabled } : {}) }}
      {...webAria}
      style={[style,activeBg?{backgroundColor:activeBg}:null,
        {transform:[{scale:Platform.OS==="web"?(pressed&&!reducedMotion()?scaleTo:1):scale}]},webTransition("transform, background-color",pressed?85:TIME.press),Platform.OS==="web"?{cursor:disabled?"default":"pointer"}:null]}>
      {children}
    </AnimatedPressable>
  );
}

// 앱의 모든 입력칸. 초점은 테두리 색으로 보여 준다.
export function Field({ icon, left, right, onClear, clearLabel, small, boxStyle, style, ref, multiline, value, onFocus, onBlur, ...props }) {
  const [focused, setFocused] = useState(false);
  const clear = !!onClear && !!value;
  const lead = left || (icon ? <AppIcon name={icon} size={17} color={theme.gray} /> : null);
  const size = small ? 40 : 44;
  return (
    <View style={[{ flexDirection: "row", alignItems: multiline ? "flex-start" : "center", paddingHorizontal: 3, paddingVertical: small ? 0 : 2,
      borderRadius: multiline ? 20 : 25, borderWidth: 1.5, borderColor: focused ? theme.green : theme.line, backgroundColor: theme.surface },
      webTransition("border-color", TIME.press), boxStyle]}>
      {!!lead && <View style={{ paddingLeft: 12, flexShrink: 0, ...(multiline ? { paddingTop: 12 } : null) }}>{lead}</View>}
      <TextInput ref={ref} value={value} multiline={multiline} placeholderTextColor={theme.gray} selectionColor={theme.green}
        onFocus={e => { setFocused(true); onFocus?.(e); }} onBlur={e => { setFocused(false); onBlur?.(e); }}
        {...props}
        style={[{ flex: 1, minWidth: 0, minHeight: size, backgroundColor: "transparent", paddingLeft: lead ? 8 : 12, paddingRight: right || clear ? 6 : 12,
          color: theme.ink, fontSize: Platform.OS === "web" ? 16 : 15 },
          multiline ? { paddingVertical: 10, lineHeight: 22, textAlignVertical: "top" } : null,
          style,
          Platform.OS === "web" ? { outlineStyle: "none", caretColor: theme.greenDark } : null]} />
      {right}
      {clear && <TossPressable accessibilityLabel={clearLabel} onPress={onClear}
        style={{ width: size, height: size, borderRadius: 22, alignItems: "center", justifyContent: "center" }}>
        <AppIcon name="x" size={17} color={theme.inkSub} />
      </TossPressable>}
    </View>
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
      {icon && <AppIcon name={icon} size={small ? 17 : 20} color={color} />}
      {!!title && (
        <Text
          style={{
            flexShrink: 1, textAlign: "center", fontSize: small ? 14 : 15,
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

function StripArrow({ label, disabled, hoverBg, width, color, size, icon, onPress }) {
  return (
    <TossPressable accessibilityLabel={label} disabled={disabled} accessibilityState={{ disabled }}
      hoverBg={disabled ? undefined : hoverBg}
      style={{ width, minHeight: 44, borderRadius: 10, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.25 : 1 }}
      onPress={onPress}>
      <AppIcon name={icon} color={color} size={size} />
    </TossPressable>
  );
}

export function CategoryStrip({
  children,
  selectedIndex,
  gap = 7,
  prevLabel = "이전 카테고리",
  nextLabel = "다음 카테고리",
  arrowColor = theme.greenDark,
  arrowHoverBg = theme.inputBg,
  arrowSize = 20,
  style,
  contentContainerStyle,
}) {
  const list = useRef(null);
  const offset = useRef(0);
  const target = useRef({ x: 0, until: 0 });
  const [width, setWidth] = useState(0);
  const [content, setContent] = useState(0);
  const [edges, setEdges] = useState({ start: true, end: false });
  const arrowWidth = 34;
  const overflow = width > 0 && content > width + 1;
  const viewport = Math.max(0, width - (overflow ? arrowWidth * 2 : 0));
  const limit = Math.max(0, content - viewport);
  const positions = useRef([]);
  const revealSelected = React.useCallback(() => {
    const box = positions.current[selectedIndex];
    if (!overflow || !box || !viewport) return;
    const left = offset.current;
    if (box.x >= left && box.x + box.width <= left + viewport) return;
    const x = Math.min(limit, Math.max(0, box.x - (viewport - box.width) / 2));
    target.current.until = 0;
    list.current?.scrollTo({ x, animated: false });
  }, [selectedIndex, overflow, viewport, limit]);
  useEffect(revealSelected, [revealSelected]);
  const update = React.useCallback(x => {
    offset.current = Math.max(0, Math.min(x, limit));
    const start = offset.current <= 1, end = offset.current >= limit - 1;
    setEdges(old => old.start === start && old.end === end ? old : { start, end });
  }, [limit]);
  useEffect(() => {
    if (!overflow && offset.current > 0) {
      target.current.until = 0;
      list.current?.scrollTo({ x: 0, animated: false });
      update(0);
      return;
    }
    update(offset.current);
  }, [overflow, update]);
  const step = direction => {
    const now = Date.now();
    const base = now < target.current.until ? target.current.x : offset.current;
    const next = Math.max(0, Math.min(limit, base + direction * Math.max(60, viewport - 48)));
    const animated = !reducedMotion();
    target.current = { x: next, until: animated ? now + 450 : 0 };
    update(next);
    list.current?.scrollTo({ x: next, animated });
  };
  return <View onLayout={e => setWidth(e.nativeEvent.layout.width)} style={[{ flexDirection: "row", alignItems: "center" }, style]}>
    {overflow && <StripArrow label={prevLabel} disabled={edges.start} hoverBg={arrowHoverBg} width={arrowWidth} color={arrowColor} size={arrowSize} icon="chevron-left" onPress={() => step(-1)} />}
    <ScrollView ref={list} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
      style={{ flex: 1, minWidth: 0 }} contentContainerStyle={[{ gap, paddingVertical: 2 }, contentContainerStyle]}
      onScrollBeginDrag={() => { target.current.until = 0; }}
      onContentSizeChange={w => setContent(w)}
      onScroll={e => {
        const x = e.nativeEvent.contentOffset.x;
        if (Date.now() < target.current.until) {
          if (Math.abs(x - target.current.x) <= 2) target.current.until = 0;
          else return;
        }
        update(x);
      }}
      scrollEventThrottle={32}>
      {selectedIndex == null ? children : React.Children.toArray(children).map((child, index) =>
        <View key={child.key} onLayout={e => {
          positions.current[index] = e.nativeEvent.layout;
          if (index === selectedIndex) revealSelected();
        }}>{child}</View>)}
    </ScrollView>
    {overflow && <StripArrow label={nextLabel} disabled={edges.end} hoverBg={arrowHoverBg} width={arrowWidth} color={arrowColor} size={arrowSize} icon="chevron-right" onPress={() => step(1)} />}
  </View>;
}

export function SegmentedControl({ options, value, onChange, style }) {
  const [width, setWidth] = useState(0);
  const activeIndex = Math.max(0, options.indexOf(value));
  const [translateX] = useState(() => new Animated.Value(0));
  const lastWidth = useRef(0);
  const pad = 4;
  const segmentWidth = width > pad * 2 ? (width - pad * 2) / options.length : 0;

  useLayoutEffect(() => {
    if (!segmentWidth) return;
    const resized = lastWidth.current !== segmentWidth;
    lastWidth.current = segmentWidth;
    const toValue = activeIndex * segmentWidth;
    if (resized || reducedMotion()) { translateX.setValue(toValue); return; }
    const motion = Animated.timing(translateX, {
      toValue,
      duration: TIME.tab,
      easing: ease,
      useNativeDriver: Platform.OS !== "web",
    });
    motion.start();
    return () => motion.stop();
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
              ? { boxShadow: "1px 2px 0 #4A382B" }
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
            aria-selected={active}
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
    if (reducedMotion()) { anim.setValue(clamped); return; }
    const motion = Animated.timing(anim, {
      toValue: clamped,
      duration: TIME.tab,
      easing: ease,
      useNativeDriver: false,
    });
    motion.start();
    return () => motion.stop();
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
    <CategoryStrip prevLabel="이전 항목" nextLabel="다음 항목" style={{ flexGrow: 0 }}>
      {content}
    </CategoryStrip>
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
