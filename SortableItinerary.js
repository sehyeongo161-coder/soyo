import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, View, Text, Platform } from "react-native";
import { AppIcon as Icon, floatShadow, theme, TossPressable } from "./ui";
import { TIME, ease, reducedMotion, webTransition } from "./motion";

const web = Platform.OS === "web";

function DragHandle({ label, start, move, finish, cancel, shift, active, expanded, toggle, close, canMoveUp, canMoveDown, disabled }) {
  const callbacks = useRef({ start, move, finish, cancel, shift }), gesture = useRef(null), timer = useRef(null);
  useLayoutEffect(() => { callbacks.current = { start, move, finish, cancel, shift }; }, [start, move, finish, cancel, shift]);
  const clear = () => { clearTimeout(timer.current); timer.current = null; };
  const begin = (y, x) => {
    clear();
    if (disabled) return;
    gesture.current = { y, x, active: false, moved: false };
    timer.current = setTimeout(() => {
      if (!gesture.current) return;
      gesture.current.active = true;
      callbacks.current.start(gesture.current.y);
    }, 350);
  };
  const update = (y, x) => {
    const g = gesture.current;
    if (!g) return;
    if (g.active) callbacks.current.move(y);
    else if (Math.abs(y - g.y) + Math.abs(x - g.x) > 9) { g.moved = true; clear(); }
  };
  const end = (aborted = false) => {
    clear();
    const g = gesture.current;
    gesture.current = null;
    if (g?.active) {
      if (aborted) callbacks.current.cancel(); else callbacks.current.finish();
    } else if (g && !g.moved && !aborted) toggle();
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const icon = <><Icon name="reorder-three-outline" size={21} color={active ? theme.greenDark : theme.inkSub} /><Text style={{ fontSize: 11, lineHeight: 16, color: theme.inkSub }}>순서</Text></>;
  const handle = web ? <div role="button" tabIndex={disabled ? -1 : 0} aria-label={label + " 순서 변경"}
    aria-expanded={expanded} aria-disabled={disabled}
    title="탭하여 위로·아래로 이동 버튼 열기, 길게 눌러 드래그, 화살표 키로 한 칸 이동"
    style={{ width: 44, minHeight: 52, flexShrink: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: expanded ? theme.surfaceTint : "transparent", touchAction: "none", userSelect: "none", cursor: active ? "grabbing" : "grab" }}
    onPointerDown={(e) => { if (e.button !== 0 || disabled || e.isPrimary === false) return; e.currentTarget.setPointerCapture(e.pointerId); begin(e.clientY, e.clientX); }}
    onPointerMove={(e) => update(e.clientY, e.clientX)} onPointerUp={() => end()}
    onPointerCancel={() => end(true)} onLostPointerCapture={() => end(true)}
    onClick={(e) => { if (e.detail === 0 && !disabled) toggle(); }}
    onContextMenu={(e) => e.preventDefault()}
    onKeyDown={(e) => {
      if (e.key === "Escape") { end(true); close(); return; }
      if (disabled) return;
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (!e.repeat) toggle(); }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); callbacks.current.shift(e.key === "ArrowUp" ? -1 : 1); }
    }}>{icon}</div> : <View onStartShouldSetResponder={() => !disabled} onMoveShouldSetResponder={() => !disabled}
    onResponderGrant={(e) => begin(e.nativeEvent.pageY, e.nativeEvent.pageX)}
    onResponderMove={(e) => update(e.nativeEvent.pageY, e.nativeEvent.pageX)}
    onResponderRelease={() => end()} onResponderTerminate={() => end(true)}
    onResponderTerminationRequest={() => !gesture.current?.active}
    accessible accessibilityRole="button" accessibilityLabel={label + " 순서 변경"}
    accessibilityState={{ expanded, disabled }}
    accessibilityHint="탭하면 위로·아래로 이동 버튼이 열려요. 길게 누른 뒤 끌어서 이동할 수도 있어요"
    accessibilityActions={[{ name: "activate", label: "이동 버튼 열기 또는 닫기" }, ...(canMoveDown ? [{ name: "increment", label: "아래로 이동" }] : []), ...(canMoveUp ? [{ name: "decrement", label: "위로 이동" }] : [])]}
    onAccessibilityAction={(e) => {
      if (disabled) return;
      const action = e.nativeEvent.actionName;
      if (action === "activate") toggle();
      if (action === "increment" || action === "decrement") callbacks.current.shift(action === "increment" ? 1 : -1);
    }}
    style={{ width: 44, minHeight: 52, flexShrink: 0, alignItems: "center", justifyContent: "center", borderRadius: 10, backgroundColor: expanded ? theme.surfaceTint : "transparent" }}>{icon}</View>;
  return <View style={{ width: 44, flexShrink: 0, gap: 4 }}>
    {handle}
    {expanded && <>
      {[{ delta: -1, enabled: canMoveUp, name: "chevron-up", text: "위로" }, { delta: 1, enabled: canMoveDown, name: "chevron-down", text: "아래로" }].map(({ delta, enabled, name, text }) => <TossPressable
        key={delta} accessibilityLabel={`${label} ${text} 한 칸 이동`} disabled={!enabled || disabled}
        onPress={() => callbacks.current.shift(delta)} scaleTo={0.96} hoverBg="#E4F1E9" pressBg="#D3E7DB"
        style={{ minWidth: 44, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: theme.line, borderRadius: 10, backgroundColor: theme.surfaceTint, opacity: enabled && !disabled ? 1 : 0.45 }}
      ><Icon name={name} size={16} color={theme.greenDark} /><Text style={{ fontSize: 11, lineHeight: 16, color: theme.greenDark }}>{text}</Text></TossPressable>)}
    </>}
  </View>;
}

const activeUnderlayStyle = {
  position: "absolute",
  top: -1,
  left: -1,
  right: -1,
  bottom: -1,
  backgroundColor: "#FFFCF3",
  borderRadius: 13,
  ...floatShadow,
};

function WebSortableSlot({ active, dragging, dy, shift, showBetween, onHeight, children, between }) {
  return (
    <View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      style={[
        { zIndex: active ? 10 : 0, transform: [{ translateY: active ? dy : shift }] },
        // 끌고 있는 행은 지연 없이 손가락을 1:1 추적하고, 드래그 중 밀려나는 형제 행만 부드럽게 비킨다.
        dragging && !active ? webTransition("transform", TIME.press) : null,
      ]}
    >
      <View
        style={[
          { position: "relative", transform: [{ scale: active && !reducedMotion() ? 1.02 : 1 }] },
          webTransition("transform", TIME.press),
        ]}
      >
        {/* floatShadow의 테두리가 행 레이아웃 높이를 바꾸지 않도록 절대 배치로 감싼다. */}
        <View
          pointerEvents="none"
          style={[activeUnderlayStyle, { opacity: active ? 1 : 0 }, webTransition("opacity", TIME.press)]}
        />
        {children}
      </View>
      {showBetween && (
        <View
          style={[{ height: 44, opacity: dragging ? 0 : 1 }, webTransition("opacity", TIME.press)]}
          pointerEvents={dragging ? "none" : "auto"}
        >
          {between}
        </View>
      )}
    </View>
  );
}

function NativeSortableSlot({ active, dragging, dy, shift, showBetween, onHeight, children, between }) {
  const [shiftAnim] = useState(() => new Animated.Value(0));
  const [liftAnim] = useState(() => new Animated.Value(1));
  const [betweenOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    // 드래그 종료 시 즉시 0으로 맞춰 재정렬 후 되튐(flyback)을 막는다.
    if (!dragging || active) {
      shiftAnim.setValue(0);
      return;
    }
    if (reducedMotion()) {
      shiftAnim.setValue(shift);
      return;
    }
    const motion = Animated.timing(shiftAnim, { toValue: shift, duration: TIME.press, easing: ease, useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [dragging, active, shift, shiftAnim]);

  useEffect(() => {
    const toValue = active && !reducedMotion() ? 1.02 : 1;
    if (reducedMotion()) {
      liftAnim.setValue(toValue);
      return;
    }
    const motion = Animated.timing(liftAnim, { toValue, duration: TIME.press, easing: ease, useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [active, liftAnim]);

  useEffect(() => {
    const toValue = dragging ? 0 : 1;
    if (reducedMotion()) {
      betweenOpacity.setValue(toValue);
      return;
    }
    const motion = Animated.timing(betweenOpacity, { toValue, duration: TIME.press, easing: ease, useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [dragging, betweenOpacity]);

  return (
    <Animated.View
      onLayout={(e) => onHeight(e.nativeEvent.layout.height)}
      style={{ zIndex: active ? 10 : 0, transform: [{ translateY: active ? dy : shiftAnim }] }}
    >
      <Animated.View style={{ position: "relative", transform: [{ scale: liftAnim }] }}>
        {active && <View pointerEvents="none" style={activeUnderlayStyle} />}
        {children}
      </Animated.View>
      {showBetween && (
        <Animated.View
          style={{ height: 44, opacity: betweenOpacity }}
          pointerEvents={dragging ? "none" : "auto"}
        >
          {between}
        </Animated.View>
      )}
    </Animated.View>
  );
}

const SortableSlot = web ? WebSortableSlot : NativeSortableSlot;

export default function SortableItinerary({ items, renderItem, renderBetween, onReorder, onDragging, scroll, scrollInfo }) {
  const layouts = useRef(new Map()), drag = useRef(null), frame = useRef(null);
  const latest = useRef({ items, onReorder, onDragging });
  useLayoutEffect(() => { latest.current = { items, onReorder, onDragging }; }, [items, onReorder, onDragging]);
  const [preview, setPreview] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [announcement, setAnnouncement] = useState("");
  useEffect(() => {
    if (!announcement) return;
    const timeout = setTimeout(() => setAnnouncement(""), 3000);
    return () => clearTimeout(timeout);
  }, [announcement]);
  const announceMove = useCallback((item, target, count) => {
    const message = `${item.place || "일정"}, 전체 ${count}개 중 ${target + 1}번째로 이동했어요.`;
    setAnnouncement(message);
    if (!web) AccessibilityInfo.announceForAccessibility(message);
  }, []);
  const shiftItem = useCallback((id, delta) => {
    if (drag.current) return;
    const rows = latest.current.items;
    const from = rows.findIndex((row) => row.id === id);
    const target = from + delta;
    // 키보드와 보조기기에서도 첫 행·마지막 행 바깥의 인덱스를 넘기지 않는다.
    if (from < 0 || target < 0 || target >= rows.length) return;
    latest.current.onReorder(id, target);
    announceMove(rows[from], target, rows.length);
  }, [announceMove]);
  const refresh = useCallback(() => {
    const g = drag.current;
    if (!g) return;
    const rows = latest.current.items;
    // 웹에서는 순서만 바뀌면 onLayout의 y가 갱신되지 않는다.
    const boxes = [];
    let top = 0;
    for (const row of rows) {
      const height = layouts.current.get(row.id);
      if (!height) return;
      boxes.push({ height, center: top + height / 2 });
      top += height;
    }
    const source = boxes[g.from];
    if (!source || rows[g.from].id !== g.id) return;
    const dy = g.pointer - g.start + (scrollInfo.current.offset - g.scrollStart);
    const center = source.center + dy;
    let target = g.from, distance = Infinity;
    boxes.forEach((box, i) => {
      const delta = Math.abs(box.center - center);
      if (delta < distance) { distance = delta; target = i; }
    });
    g.target = target;
    setPreview({ id: g.id, from: g.from, target, dy, height: source.height });
  }, [scrollInfo]);
  const stop = useCallback((commit) => {
    const g = drag.current;
    drag.current = null;
    if (frame.current != null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setPreview(null);
    latest.current.onDragging(false);
    if (commit && g && g.from !== g.target) {
      const rows = latest.current.items;
      const item = rows[g.from];
      if (item?.id === g.id && g.target < rows.length) {
        latest.current.onReorder(g.id, g.target);
        announceMove(item, g.target, rows.length);
      }
    }
  }, [announceMove]);
  useEffect(() => () => {
    if (frame.current != null) cancelAnimationFrame(frame.current);
    if (drag.current) latest.current.onDragging(false);
  }, []);
  const start = (item, index, pointer) => {
    if (items.length < 2 || drag.current) return;
    drag.current = { id: item.id, from: index, target: index, start: pointer, pointer, scrollStart: scrollInfo.current.offset };
    onDragging(true); refresh();
    const tick = () => {
      const g = drag.current;
      if (!g) return;
      const info = scrollInfo.current;
      const edge = 48;
      const speed = g.pointer < info.top + edge ? -Math.min(12, (info.top + edge - g.pointer) / 4) :
        g.pointer > info.top + info.height - edge ? Math.min(12, (g.pointer - info.top - info.height + edge) / 4) : 0;
      const offset = Math.max(0, Math.min(Math.max(0, info.contentHeight - info.height), info.offset + speed));
      if (info.height && offset !== info.offset) {
        info.offset = offset; scroll.current?.scrollTo({ y: offset, animated: false }); refresh();
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  };
  return <View>
    {items.length > 1 && <Text numberOfLines={1} accessibilityLiveRegion={web ? "polite" : "none"}
      style={{ fontSize: 12, lineHeight: 18, color: announcement ? theme.greenDark : theme.inkSub, marginBottom: 8 }}>
      {announcement || "‘순서’를 눌러 한 칸 이동 · 길게 눌러 끌기"}
    </Text>}
    {items.map((item, index) => {
      const active = preview?.id === item.id;
      const shift = !preview || active ? 0 : preview.from < preview.target && index > preview.from && index <= preview.target ? -preview.height :
        preview.from > preview.target && index >= preview.target && index < preview.from ? preview.height : 0;
      const handle = items.length > 1 && <DragHandle label={item.place || "일정"} active={active}
        expanded={expandedId === item.id} toggle={() => setExpandedId((id) => id === item.id ? null : item.id)} close={() => setExpandedId(null)}
        canMoveUp={index > 0} canMoveDown={index < items.length - 1} disabled={!!preview}
        start={(y) => start(item, index, y)} move={(y) => { if (drag.current) { drag.current.pointer = y; refresh(); } }}
        finish={() => stop(true)} cancel={() => stop(false)} shift={(delta) => shiftItem(item.id, delta)} />;
      return <SortableSlot
        key={item.id}
        active={active}
        dragging={!!preview}
        dy={preview?.dy || 0}
        shift={shift}
        showBetween={items.length > 1}
        onHeight={(height) => layouts.current.set(item.id, height)}
        between={index < items.length - 1 ? renderBetween(item, items[index + 1]) : null}
      >
        {renderItem(item, index, handle)}
      </SortableSlot>;
    })}
  </View>;
}
