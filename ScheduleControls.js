import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, Pressable, Platform } from "react-native";
import { theme, TossButton, TossPressable, AppIcon as Icon } from "./ui";
import { MotionPop, PageIn, TIME, reducedMotion, webTransition } from "./motion";
import { CategoryGlyph, getCategoryStyle } from "./CategoryIcon";
const { formatTransferMinutes } = require("./model");
const { formatDistance } = require("./route");

export const transportModes = ["도보", "자동차", "대중교통", "택시", "자전거", "기차", "항공"];

const DEFAULT_TIME = [9, 0];
const ITEM_HEIGHT = 44;
const WHEEL_ROWS = 3;
const WHEEL_HEIGHT = ITEM_HEIGHT * WHEEL_ROWS;
const WHEEL_PAD = ITEM_HEIGHT;
const MINUTE_SHORTCUT_ROWS = [
  [0, 10, 15, 20],
  [30, 40, 45, 50],
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function wrapIndex(n, count) {
  return ((n % count) + count) % count;
}

function parseClockValue(raw) {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(raw || "").trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2])];
}

function formatClockValue(hour, minute) {
  return `${pad2(hour)}:${pad2(minute)}`;
}

function formatKoreanTime(hour, minute) {
  const period = hour < 12 ? "오전" : "오후";
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${period} ${h12}:${pad2(minute)}`;
}

function parseClockPaste(raw) {
  const text = String(raw || "").trim();
  const separated = /^(\d{1,2})\s*[:.]\s*(\d{1,2})$/.exec(text);
  const compact = !separated ? /^(\d{2})(\d{2})$/.exec(text) : null;
  const match = separated || compact;
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour > 23 || minute > 59) return null;
  return [hour, minute];
}

function Wheel({ count, value, label, onChange }) {
  const scrollRef = useRef(null);
  const currentRef = useRef(value);
  const readyRef = useRef(false);
  const didInitialSyncRef = useRef(false);
  const programmaticUntilRef = useRef(0);
  const programmaticTargetRef = useRef(value);
  const touchingRef = useRef(false);
  const lastScrollYRef = useRef(value * ITEM_HEIGHT);
  const snapTimerRef = useRef(null);

  const clearSnapTimer = useCallback(() => {
    if (snapTimerRef.current) {
      clearTimeout(snapTimerRef.current);
      snapTimerRef.current = null;
    }
  }, []);

  const scrollToIndex = useCallback((index, animated) => {
    const safe = clamp(index, 0, count - 1);
    const distance = Math.abs(safe - Math.round(lastScrollYRef.current / ITEM_HEIGHT));
    const shouldAnimate = animated && !reducedMotion() && distance <= 8;
    programmaticTargetRef.current = safe;
    programmaticUntilRef.current = Date.now() + (shouldAnimate ? 520 : 180);
    lastScrollYRef.current = safe * ITEM_HEIGHT;
    scrollRef.current?.scrollTo({ y: safe * ITEM_HEIGHT, animated: shouldAnimate });
  }, [count]);

  const finishInitialSync = useCallback(() => {
    if (didInitialSyncRef.current || !scrollRef.current) return;
    didInitialSyncRef.current = true;
    scrollToIndex(currentRef.current, false);
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => { readyRef.current = true; });
    } else {
      readyRef.current = true;
    }
  }, [scrollToIndex]);

  // 웹은 contentOffset을 무시해 0번이 먼저 보이므로 그리기 전에 옮긴다. 아래 동기화는 예비로 남긴다.
  useLayoutEffect(() => {
    scrollToIndex(currentRef.current, false);
  }, [scrollToIndex]);

  useEffect(() => {
    const timer = setTimeout(() => {
      finishInitialSync();
    }, 120);
    return () => {
      clearTimeout(timer);
      clearSnapTimer();
    };
  }, [finishInitialSync, clearSnapTimer]);

  useEffect(() => {
    if (value === currentRef.current) return;
    currentRef.current = value;
    clearSnapTimer();
    scrollToIndex(value, readyRef.current);
  }, [value, scrollToIndex, clearSnapTimer]);

  const selectIndex = useCallback((index, animated = true) => {
    const safe = clamp(index, 0, count - 1);
    didInitialSyncRef.current = true;
    readyRef.current = true;
    clearSnapTimer();
    currentRef.current = safe;
    scrollToIndex(safe, animated);
    onChange(safe);
  }, [count, onChange, scrollToIndex, clearSnapTimer]);

  const commitFromOffset = useCallback((y, snapAfter = false) => {
    const safe = clamp(Math.round(y / ITEM_HEIGHT), 0, count - 1);
    if (safe !== currentRef.current) {
      currentRef.current = safe;
      onChange(safe);
    }
    if (snapAfter && Math.abs(y - safe * ITEM_HEIGHT) > 1) {
      scrollToIndex(safe, true);
    }
  }, [count, onChange, scrollToIndex]);

  const scheduleWebSnap = useCallback(() => {
    if (Platform.OS !== "web" || touchingRef.current) return;
    clearSnapTimer();
    snapTimerRef.current = setTimeout(() => {
      snapTimerRef.current = null;
      if (touchingRef.current) return;
      if (Date.now() < programmaticUntilRef.current) return;
      commitFromOffset(lastScrollYRef.current, true);
    }, 140);
  }, [clearSnapTimer, commitFromOffset]);

  const reduce = reducedMotion();

  return (
    <View
      onTouchStart={() => {
        touchingRef.current = true;
        programmaticUntilRef.current = 0;
        clearSnapTimer();
      }}
      onTouchEnd={() => {
        touchingRef.current = false;
        scheduleWebSnap();
      }}
      onTouchCancel={() => {
        touchingRef.current = false;
        scheduleWebSnap();
      }}
      style={{
        height: WHEEL_HEIGHT + 2,
        borderRadius: 12,
        backgroundColor: theme.surface,
        borderWidth: 1,
        borderColor: theme.line,
        overflow: "hidden",
      }}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: WHEEL_PAD,
          height: ITEM_HEIGHT,
          left: 4,
          right: 4,
          backgroundColor: "#FFDE84",
          borderRadius: 10,
        }}
      />
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        nestedScrollEnabled
        keyboardShouldPersistTaps="handled"
        snapToInterval={ITEM_HEIGHT}
        decelerationRate="fast"
        contentOffset={{ x: 0, y: value * ITEM_HEIGHT }}
        contentContainerStyle={{ paddingVertical: WHEEL_PAD }}
        onLayout={() => {
          if (!didInitialSyncRef.current) scrollToIndex(currentRef.current, false);
        }}
        onContentSizeChange={(_, h) => {
          if (!didInitialSyncRef.current && h >= count * ITEM_HEIGHT) finishInitialSync();
        }}
        onScrollBeginDrag={() => {
          didInitialSyncRef.current = true;
          readyRef.current = true;
          touchingRef.current = true;
          programmaticUntilRef.current = 0;
          clearSnapTimer();
        }}
        onScrollEndDrag={(e) => {
          touchingRef.current = false;
          if (!readyRef.current) return;
          const y = e.nativeEvent.contentOffset.y;
          lastScrollYRef.current = y;
          commitFromOffset(y, false);
        }}
        onMomentumScrollEnd={(e) => {
          touchingRef.current = false;
          if (!readyRef.current) return;
          const y = e.nativeEvent.contentOffset.y;
          lastScrollYRef.current = y;
          commitFromOffset(y, false);
        }}
        onScroll={(e) => {
          if (!scrollRef.current || !readyRef.current) return;
          const y = e.nativeEvent.contentOffset.y;
          lastScrollYRef.current = y;
          if (Date.now() < programmaticUntilRef.current) {
            if (Math.abs(y - programmaticTargetRef.current * ITEM_HEIGHT) <= 2) {
              programmaticUntilRef.current = 0;
            }
            return;
          }
          commitFromOffset(y, false);
          scheduleWebSnap();
        }}
        scrollEventThrottle={16}
        style={
          Platform.OS === "web"
            ? { scrollSnapType: "y proximity", overscrollBehavior: "contain", touchAction: "pan-y" }
            : undefined
        }
      >
        {Array.from({ length: count }, (_, n) => {
          const active = n === value;
          return (
            <Pressable
              key={n}
              accessibilityRole="button"
              accessibilityLabel={`${pad2(n)}${label} 선택`}
              accessibilityState={{ selected: active }}
              onPress={() => selectIndex(n, true)}
              style={{
                height: ITEM_HEIGHT,
                alignItems: "center",
                justifyContent: "center",
                ...(Platform.OS === "web" ? { scrollSnapAlign: "center", cursor: "pointer" } : null),
              }}
            >
              <Text
                style={[
                  {
                    fontSize: 22,
                    fontWeight: active ? "700" : "500",
                    color: active ? theme.ink : "#806A51",
                    opacity: active ? 1 : 0.65,
                    transform: [{ scale: active || reduce ? 1 : 0.9 }],
                    fontVariant: ["tabular-nums"],
                  },
                  webTransition("transform, opacity, color", TIME.press),
                ]}
              >
                {pad2(n)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

function WheelColumn({ count, value, label, onChange }) {
  const unitName = label === "시" ? "1시간" : "1분";
  return (
    <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <TossPressable
          accessibilityRole="button"
          accessibilityLabel={`${unitName} 줄이기`}
          scaleTo={0.92}
          hoverBg="#EFE2C6"
          pressBg="#E6D5B2"
          hitSlop={4}
          onPress={() => onChange(wrapIndex(value - 1, count))}
          style={{
            width: 38,
            minHeight: 44,
            borderRadius: 10,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.line,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="minus" size={16} color={theme.ink} />
        </TossPressable>
        <Text style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub }}>{label}</Text>
        <TossPressable
          accessibilityRole="button"
          accessibilityLabel={`${unitName} 늘리기`}
          scaleTo={0.92}
          hoverBg="#EFE2C6"
          pressBg="#E6D5B2"
          hitSlop={4}
          onPress={() => onChange(wrapIndex(value + 1, count))}
          style={{
            width: 38,
            minHeight: 44,
            borderRadius: 10,
            backgroundColor: theme.surface,
            borderWidth: 1,
            borderColor: theme.line,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon name="plus" size={16} color={theme.ink} />
        </TossPressable>
      </View>
      <Wheel count={count} value={value} label={label} onChange={onChange} />
    </View>
  );
}

export function ClockField({ value, onChange }) {
  const parsed = parseClockValue(value);
  const hasValue = parsed !== null;
  const hour = parsed ? parsed[0] : DEFAULT_TIME[0];
  const minute = parsed ? parsed[1] : DEFAULT_TIME[1];

  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(null);
  const [inputNotice, setInputNotice] = useState("");

  const latestTimeRef = useRef([hour, minute]);
  const editingRef = useRef(editing);
  const hourInputRef = useRef(null);
  const minuteInputRef = useRef(null);
  const freshFocusRef = useRef({ hour: false, minute: false });

  useEffect(() => {
    latestTimeRef.current = [hour, minute];
  }, [hour, minute]);

  const setEditingState = useCallback((next) => {
    editingRef.current = next;
    setEditing(next);
  }, []);

  const commitTime = useCallback((nextHour, nextMinute) => {
    const safeHour = clamp(nextHour, 0, 23);
    const safeMinute = clamp(nextMinute, 0, 59);
    latestTimeRef.current = [safeHour, safeMinute];
    setInputNotice("");
    onChange(formatClockValue(safeHour, safeMinute));
  }, [onChange]);

  const toggleExpanded = () => {
    setEditingState(null);
    setInputNotice("");
    if (!expanded) {
      const base = parseClockValue(value) || DEFAULT_TIME;
      latestTimeRef.current = base;
      setExpanded(true);
    } else {
      setExpanded(false);
    }
  };

  const clearTime = () => {
    setEditingState(null);
    setInputNotice("");
    latestTimeRef.current = DEFAULT_TIME;
    onChange("");
    setExpanded(false);
  };

  const resolveFieldText = (raw, max, fallback) => {
    const digits = String(raw || "").replace(/\D/g, "");
    if (!digits) return fallback;
    return clamp(Number(digits), 0, max);
  };

  const confirmTime = () => {
    const curEdit = editingRef.current;
    const nextHour = curEdit?.field === "hour"
      ? resolveFieldText(curEdit.text, 23, latestTimeRef.current[0])
      : latestTimeRef.current[0];
    const nextMinute = curEdit?.field === "minute"
      ? resolveFieldText(curEdit.text, 59, latestTimeRef.current[1])
      : latestTimeRef.current[1];
    setEditingState(null);
    hourInputRef.current?.blur?.();
    minuteInputRef.current?.blur?.();
    commitTime(nextHour, nextMinute);
    setExpanded(false);
  };

  const handleDirectFocus = (field, e) => {
    const baseText = field === "hour" ? pad2(latestTimeRef.current[0]) : pad2(latestTimeRef.current[1]);
    freshFocusRef.current[field] = true;
    setEditingState({ field, text: baseText });
    setInputNotice("");
    if (Platform.OS === "web") e?.target?.select?.();
  };

  const handleDirectChange = (field, raw) => {
    const pasted = parseClockPaste(raw);
    if (pasted) {
      freshFocusRef.current[field] = false;
      setEditingState({ field, text: pad2(field === "hour" ? pasted[0] : pasted[1]) });
      commitTime(pasted[0], pasted[1]);
      return;
    }

    const prevText = editingRef.current?.field === field
      ? editingRef.current.text
      : pad2(field === "hour" ? latestTimeRef.current[0] : latestTimeRef.current[1]);
    let digits = String(raw || "").replace(/\D/g, "");
    if (freshFocusRef.current[field]) {
      freshFocusRef.current[field] = false;
      if (digits.length === 3 && prevText.length === 2 && digits.startsWith(prevText)) {
        digits = digits.slice(2);
      }
    }
    digits = digits.slice(0, 2);
    setEditingState({ field, text: digits });

    if (!digits) {
      setInputNotice("");
      return;
    }

    const max = field === "hour" ? 23 : 59;
    const num = Number(digits);
    if (num > max) {
      setInputNotice(field === "hour" ? "시는 00~23 사이로 입력해 주세요." : "분은 00~59 사이로 입력해 주세요.");
      return;
    }

    if (field === "hour") {
      commitTime(num, latestTimeRef.current[1]);
      if (digits.length === 2) {
        setEditingState(null);
        minuteInputRef.current?.focus?.();
      }
    } else {
      commitTime(latestTimeRef.current[0], num);
    }
  };

  const handleDirectBlur = (field) => {
    freshFocusRef.current[field] = false;
    const curEdit = editingRef.current;
    if (curEdit?.field !== field) return;
    setEditingState(null);
    setInputNotice("");
    if (field === "hour") {
      const resolved = resolveFieldText(curEdit.text, 23, latestTimeRef.current[0]);
      if (resolved !== latestTimeRef.current[0]) {
        commitTime(resolved, latestTimeRef.current[1]);
      }
    } else {
      const resolved = resolveFieldText(curEdit.text, 59, latestTimeRef.current[1]);
      if (resolved !== latestTimeRef.current[1]) {
        commitTime(latestTimeRef.current[0], resolved);
      }
    }
  };

  const handleDirectKeyPress = (field, e) => {
    const key = e?.nativeEvent?.key;
    if (key === "ArrowUp" || key === "ArrowDown") {
      e.preventDefault?.();
      const delta = key === "ArrowUp" ? 1 : -1;
      if (field === "hour") {
        const nextHour = wrapIndex(latestTimeRef.current[0] + delta, 24);
        setEditingState({ field: "hour", text: pad2(nextHour) });
        commitTime(nextHour, latestTimeRef.current[1]);
      } else {
        const nextMinute = wrapIndex(latestTimeRef.current[1] + delta, 60);
        setEditingState({ field: "minute", text: pad2(nextMinute) });
        commitTime(latestTimeRef.current[0], nextMinute);
      }
      return;
    }
    if (key === "Enter") {
      e.preventDefault?.();
      confirmTime();
      return;
    }
    if (key === "Escape") {
      e.preventDefault?.();
      setEditingState(null);
      setInputNotice("");
      setExpanded(false);
      return;
    }
    if (key === "Backspace" && field === "minute" && editingRef.current?.field === "minute" && !editingRef.current.text) {
      setEditingState(null);
      hourInputRef.current?.focus?.();
    }
  };

  const applyQuickTime = (nextHour, nextMinute) => {
    setEditingState(null);
    commitTime(nextHour, nextMinute);
  };

  const setPeriod = (isPm) => {
    const curHour = latestTimeRef.current[0];
    const nextHour = isPm ? (curHour < 12 ? curHour + 12 : curHour) : (curHour >= 12 ? curHour - 12 : curHour);
    applyQuickTime(nextHour, latestTimeRef.current[1]);
  };

  const focusedField = editing?.field || null;
  const hourText = editing?.field === "hour" ? editing.text : pad2(hour);
  const minuteText = editing?.field === "minute" ? editing.text : pad2(minute);
  const isPm = hour >= 12;

  return (
    <View style={{ gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <TossPressable
          accessibilityRole="button"
          accessibilityLabel={
            hasValue
              ? `일정 시간 ${value} (${formatKoreanTime(hour, minute)}), ${expanded ? "접기" : "수정"}`
              : `일정 시간 미정, ${expanded ? "접기" : "시간 선택"}`
          }
          accessibilityState={{ expanded }}
          scaleTo={0.985}
          hoverBg="#EADCC0"
          pressBg="#E4D3B2"
          onPress={toggleExpanded}
          style={{
            flex: 1,
            minWidth: 0,
            flexDirection: "row",
            minHeight: 50,
            paddingHorizontal: 14,
            borderRadius: 14,
            backgroundColor: theme.inputBg,
            borderWidth: 1.5,
            borderColor: expanded ? theme.green : "transparent",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <View style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name="clock" size={19} color={hasValue ? theme.greenDark : theme.inkSub} />
            <Text
              numberOfLines={1}
              style={{
                fontSize: hasValue ? 20 : 16,
                fontWeight: hasValue ? "700" : "600",
                color: hasValue ? theme.ink : theme.inkSub,
                fontVariant: ["tabular-nums"],
              }}
            >
              {hasValue ? value : "시간 미정"}
            </Text>
            {hasValue && (
              <Text
                numberOfLines={1}
                style={{
                  flexShrink: 1,
                  fontSize: 12.5,
                  fontWeight: "600",
                  color: theme.inkSub,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatKoreanTime(hour, minute)}
              </Text>
            )}
          </View>
          <Icon name={expanded ? "chevron-up" : "chevron-down"} size={18} color={theme.inkSub} />
        </TossPressable>

        {hasValue && !expanded && (
          <TossPressable
            accessibilityRole="button"
            accessibilityLabel="시간 지우기"
            scaleTo={0.94}
            hoverBg="#EFE2C6"
            pressBg="#E4D3B2"
            onPress={clearTime}
            style={{
              width: 44,
              minHeight: 50,
              borderRadius: 14,
              backgroundColor: theme.surfaceTint,
              borderWidth: 1.5,
              borderColor: theme.line,
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Icon name="x" size={18} color={theme.inkSub} />
          </TossPressable>
        )}
      </View>

      {expanded && (
        <PageIn
          trigger={expanded}
          style={{
            gap: 10,
            padding: 12,
            borderRadius: 16,
            backgroundColor: theme.surfaceTint,
            borderWidth: 1.5,
            borderColor: theme.line,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View
              style={[
                {
                  width: 52,
                  height: 48,
                  borderRadius: 11,
                  backgroundColor: theme.surface,
                  borderWidth: 1.6,
                  borderColor: focusedField === "hour" ? theme.green : theme.line,
                  justifyContent: "center",
                },
                webTransition("border-color", TIME.press),
              ]}
            >
              <TextInput
                ref={hourInputRef}
                value={hourText}
                accessibilityLabel="시 직접 입력"
                accessibilityHint="00부터 23까지 숫자로 입력할 수 있습니다"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={5}
                selectTextOnFocus
                returnKeyType="next"
                onFocus={(e) => handleDirectFocus("hour", e)}
                onBlur={() => handleDirectBlur("hour")}
                onChangeText={(text) => handleDirectChange("hour", text)}
                onKeyPress={(e) => handleDirectKeyPress("hour", e)}
                onSubmitEditing={() => minuteInputRef.current?.focus?.()}
                style={[
                  {
                    width: "100%",
                    height: "100%",
                    textAlign: "center",
                    fontSize: 19,
                    fontWeight: "700",
                    color: theme.ink,
                    fontVariant: ["tabular-nums"],
                    paddingHorizontal: 4,
                  },
                  Platform.OS === "web" ? { outlineStyle: "none", caretColor: theme.greenDark } : null,
                ]}
              />
            </View>
            <Text style={{ fontSize: 18, fontWeight: "700", color: theme.inkSub, width: 12, textAlign: "center" }}>:</Text>
            <View
              style={[
                {
                  width: 52,
                  height: 48,
                  borderRadius: 11,
                  backgroundColor: theme.surface,
                  borderWidth: 1.6,
                  borderColor: focusedField === "minute" ? theme.green : theme.line,
                  justifyContent: "center",
                },
                webTransition("border-color", TIME.press),
              ]}
            >
              <TextInput
                ref={minuteInputRef}
                value={minuteText}
                accessibilityLabel="분 직접 입력"
                accessibilityHint="00부터 59까지 숫자로 입력할 수 있습니다"
                keyboardType="number-pad"
                inputMode="numeric"
                maxLength={5}
                selectTextOnFocus
                returnKeyType="done"
                onFocus={(e) => handleDirectFocus("minute", e)}
                onBlur={() => handleDirectBlur("minute")}
                onChangeText={(text) => handleDirectChange("minute", text)}
                onKeyPress={(e) => handleDirectKeyPress("minute", e)}
                onSubmitEditing={confirmTime}
                style={[
                  {
                    width: "100%",
                    height: "100%",
                    textAlign: "center",
                    fontSize: 19,
                    fontWeight: "700",
                    color: theme.ink,
                    fontVariant: ["tabular-nums"],
                    paddingHorizontal: 4,
                  },
                  Platform.OS === "web" ? { outlineStyle: "none", caretColor: theme.greenDark } : null,
                ]}
              />
            </View>

            <View style={{ flex: 1, minWidth: 96, flexDirection: "row", gap: 4, marginLeft: 2 }}>
              {[
                { label: "오전", pm: false },
                { label: "오후", pm: true },
              ].map((opt) => {
                const active = isPm === opt.pm;
                return (
                  <TossPressable
                    key={opt.label}
                    accessibilityRole="button"
                    accessibilityLabel={`${opt.label} 선택`}
                    accessibilityState={{ selected: active }}
                    scaleTo={0.95}
                    hoverBg={active ? "#FFD04F" : "#EFE2C6"}
                    pressBg={active ? "#F5C642" : "#E6D5B2"}
                    onPress={() => setPeriod(opt.pm)}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      borderRadius: 11,
                      backgroundColor: active ? theme.gold : theme.surface,
                      borderWidth: 1.5,
                      borderColor: active ? theme.ink : theme.line,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: active ? "700" : "600", color: active ? theme.ink : theme.inkSub }}>
                      {opt.label}
                    </Text>
                  </TossPressable>
                );
              })}
            </View>
          </View>

          {!!inputNotice && (
            <Text accessibilityRole="alert" style={{ fontSize: 12, fontWeight: "600", color: theme.danger }}>
              {inputNotice}
            </Text>
          )}

          <View accessibilityLabel="분 빠른 선택" style={{ gap: 6 }}>
            {MINUTE_SHORTCUT_ROWS.map((shortcutRow, rowIndex) => (
              <View key={rowIndex} style={{ flexDirection: "row", gap: 6 }}>
                {shortcutRow.map((m) => {
                  const active = minute === m;
                  return (
                    <TossPressable
                      key={m}
                      accessibilityRole="button"
                      accessibilityLabel={`${pad2(m)}분으로 바로 선택`}
                      accessibilityState={{ selected: active }}
                      scaleTo={0.95}
                      hoverBg={active ? "#FFD04F" : "#EFE2C6"}
                      pressBg={active ? "#F5C642" : "#E6D5B2"}
                      onPress={() => applyQuickTime(latestTimeRef.current[0], m)}
                      style={{
                        flex: 1,
                        minHeight: 44,
                        borderRadius: 11,
                        backgroundColor: active ? theme.gold : theme.surface,
                        borderWidth: 1.5,
                        borderColor: active ? theme.ink : theme.line,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: active ? "700" : "600",
                          color: active ? theme.ink : theme.inkSub,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {pad2(m)}분
                      </Text>
                    </TossPressable>
                  );
                })}
              </View>
            ))}
          </View>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <WheelColumn
              count={24}
              value={hour}
              label="시"
              onChange={(nextHour) => applyQuickTime(nextHour, latestTimeRef.current[1])}
            />
            <WheelColumn
              count={60}
              value={minute}
              label="분"
              onChange={(nextMinute) => applyQuickTime(latestTimeRef.current[0], nextMinute)}
            />
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <TossPressable
              accessibilityRole="button"
              accessibilityLabel={hasValue ? "시간 지우기" : "시간 미정으로 닫기"}
              scaleTo={0.96}
              hoverBg="#EFE2C6"
              pressBg="#E4D3B2"
              onPress={hasValue ? clearTime : () => { setEditingState(null); setInputNotice(""); setExpanded(false); }}
              style={{
                minHeight: 44,
                paddingHorizontal: 13,
                borderRadius: 9,
                backgroundColor: theme.surface,
                borderWidth: 1.5,
                borderColor: theme.line,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: theme.inkSub }}>
                {hasValue ? "시간 지우기" : "시간 미정"}
              </Text>
            </TossPressable>
            <View style={{ flex: 1 }}>
              <TossButton small title="시간 확정" onPress={confirmTime} />
            </View>
          </View>
        </PageIn>
      )}
    </View>
  );
}

function CategoryChip({ type, active, field, onSelect }) {
  const palette = getCategoryStyle(type);
  return <TossPressable accessibilityRole="button" accessibilityLabel={type} accessibilityState={{ selected: active }}
    scaleTo={0.95} hoverBg={active ? "#FFD04F" : "#F6EBD4"} pressBg={active ? "#F5C642" : "#EFE0C0"}
    onPress={() => onSelect(type)}
    style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 44, paddingHorizontal: 9, borderRadius: 12, backgroundColor: active ? "#FFDA70" : "#FFFCF3", borderWidth: 1.7, borderColor: active ? palette.border : "#D6C5A6" }}>
    <MotionPop trigger={active} enabled={active}>
      {field === "targetDay" || field === "inputCurrency"
        ? <Icon name={field === "targetDay" ? "calendar" : "credit-card"} size={20}/>
        : <CategoryGlyph type={type} size={23} />}
    </MotionPop>
    <Text style={{ fontSize: 13, fontWeight: active ? "700" : "600", color: active ? palette.fg : "#665645" }}>{type}</Text>
  </TossPressable>;
}

export function CategoryPicker({ options, value, onChange, field }) {
  // 이전 일정의 이동 분류는 직접 다른 분류를 선택할 때까지 표시한다.
  const choices = field === "type" && value === "이동" ? [...options, value] : options;
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {choices.map((type) => (
      <CategoryChip key={type} type={type} active={value === type} field={field} onSelect={onChange} />
    ))}
  </View>;
}

export function TransferRow({ from, to, transfer, estimate, onPress }) {
  const guess = !transfer && estimate
    ? `직선 ${formatDistance(estimate.km)}` + (estimate.mode ? `, ${estimate.mode} 약 ${formatTransferMinutes(estimate.minutes)}` : "")
    : "";
  const label = transfer ? `${transfer.mode} ${formatTransferMinutes(transfer.minutes)}` : guess || "이동 설정";
  const palette = transfer ? getCategoryStyle(transfer.mode) : null;
  // 선은 카드 사진 가운데에 맞춘다.
  return <View style={{ flexDirection: "row", alignItems: "center", paddingLeft: 42, gap: 6, minHeight: 28 }}>
    <View style={{ width: 1.5, alignSelf: "stretch", backgroundColor: "#B1906A" }} />
    <TossPressable accessibilityRole="button" accessibilityLabel={`${from.place}에서 ${to.place} 이동 설정` + (guess ? `, 예상 ${guess}` : "")} onPress={onPress}
      scaleTo={0.96} hoverBg="#F5EAD2" pressBg="#ECDEC0" hitSlop={{ top: 6, bottom: 6, right: 12 }}
      style={{ flexShrink: 1, minHeight: 36, marginVertical: -4, paddingVertical: 4, flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 8, borderRadius: 10 }}>
      {transfer ? <CategoryGlyph type={transfer.mode} size={21} /> : <Icon name={guess ? "edit-2" : "add"} size={guess ? 13 : 17} color={guess ? theme.gray : "#67523D"} />}
      <Text style={{ flexShrink: 1, fontSize: 12, fontWeight: transfer ? "600" : guess ? "400" : "500", color: palette ? palette.fg : guess ? theme.gray : "#67523D" }}>{label}</Text>
    </TossPressable>
  </View>;
}
