import React, { createContext, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, View, Text, Platform } from "react-native";
import { floatShadow, theme } from "./ui";
import { TIME, ease, reducedMotion, webTransition } from "./motion";

const web = Platform.OS === "web";

const HOLD = 350, SLOP = 9;
// 네이티브에서 카드 버튼이 받아 쓰는 길게 누르기와 접근성 동작. 웹에서는 비어 있다.
export const DragPress = createContext(undefined);

// 카드 어디든 길게 누르면 끌기를 시작한다. 짧게 누르기와 목록 넘기기는 그대로 둔다.
function WebDragSurface({ enabled, active, start, move, finish, cancel, shift, children }) {
  const callbacks = useRef({ start, move, finish, cancel });
  useLayoutEffect(() => { callbacks.current = { start, move, finish, cancel }; }, [start, move, finish, cancel]);
  const node = useRef(null), gesture = useRef(null), suppressClick = useRef(false);
  const end = useCallback((aborted) => {
    const g = gesture.current;
    if (!g) return;
    gesture.current = null;
    g.dispose();
    if (g.active) callbacks.current[aborted ? "cancel" : "finish"]();
  }, []);
  useEffect(() => {
    // 터치가 시작된 뒤에 붙이면 브라우저가 넘기기를 막지 못할 수 있어 미리 붙여 둔다.
    const element = node.current;
    const holdScroll = (e) => { if (gesture.current?.active && e.cancelable) e.preventDefault(); };
    element.addEventListener("touchmove", holdScroll, { passive: false });
    return () => { element.removeEventListener("touchmove", holdScroll); end(true); };
  }, [end]);
  const down = (e) => {
    if (e.button !== 0 || e.isPrimary === false) return;
    suppressClick.current = false;
    end(true);
    if (!enabled) return;
    const g = { id: e.pointerId, x: e.clientX, y: e.clientY, active: false };
    const abort = () => { suppressClick.current = true; end(true); };
    const listeners = {
      pointermove: (ev) => {
        if (ev.pointerId !== g.id) return;
        if (g.active) callbacks.current.move(ev.clientY);
        else if (Math.hypot(ev.clientX - g.x, ev.clientY - g.y) > SLOP) abort();
      },
      pointerup: (ev) => { if (ev.pointerId === g.id) end(false); },
      pointercancel: (ev) => { if (ev.pointerId === g.id) end(true); },
      pointerdown: (ev) => { if (ev.pointerId !== g.id) abort(); },
      keydown: (ev) => { if (ev.key === "Escape") { ev.preventDefault(); abort(); } },
      selectstart: (ev) => ev.preventDefault(),
      blur: () => end(true),
    };
    const timer = setTimeout(() => {
      g.active = true;
      suppressClick.current = true;
      callbacks.current.start(g.y);
    }, HOLD);
    g.dispose = () => {
      clearTimeout(timer);
      for (const [type, listener] of Object.entries(listeners)) window.removeEventListener(type, listener);
    };
    for (const [type, listener] of Object.entries(listeners)) window.addEventListener(type, listener);
    gesture.current = g;
  };
  return <div ref={node}
    style={{ display: "flex", flexDirection: "column", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none", cursor: active ? "grabbing" : undefined }}
    onPointerDown={down}
    onClickCapture={(e) => {
      // 끌거나 길게 누른 뒤에 따라오는 클릭으로 창이 열리지 않게 한다. 키보드 클릭(detail 0)은 통과시킨다.
      if (suppressClick.current && e.detail !== 0) { e.preventDefault(); e.stopPropagation(); }
      suppressClick.current = false;
    }}
    onContextMenu={(e) => e.preventDefault()}
    onDragStart={(e) => e.preventDefault()}
    onKeyDown={(e) => {
      if (!enabled || !e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
      e.preventDefault();
      const focused = e.target;
      shift(e.key === "ArrowUp" ? -1 : 1);
      // 행이 옮겨지면 초점이 풀릴 수 있어 되돌린다.
      requestAnimationFrame(() => { if (focused.isConnected) focused.focus(); });
    }}>{children}</div>;
}

function NativeDragSurface({ enabled, start, move, finish, cancel, shift, canMoveUp, canMoveDown, children }) {
  const callbacks = useRef({ finish, cancel });
  useLayoutEffect(() => { callbacks.current = { finish, cancel }; }, [finish, cancel]);
  const gesture = useRef(null);
  const end = useCallback((aborted) => {
    if (!gesture.current) return;
    gesture.current = null;
    callbacks.current[aborted ? "cancel" : "finish"]();
  }, []);
  useEffect(() => () => end(true), [end]);
  // 길게 누르기는 카드 버튼이 알려 주고, 그 뒤의 움직임만 이 View가 가져온다.
  const press = enabled ? {
    delayLongPress: HOLD,
    onLongPress: (e) => { gesture.current = { owned: false }; start(e.nativeEvent.pageY); },
    onPressOut: () => { if (gesture.current && !gesture.current.owned) end(false); },
    accessibilityActions: [...(canMoveUp ? [{ name: "moveUp", label: "위로 이동" }] : []), ...(canMoveDown ? [{ name: "moveDown", label: "아래로 이동" }] : [])],
    onAccessibilityAction: (e) => {
      const action = e.nativeEvent.actionName;
      if (action === "moveUp" || action === "moveDown") shift(action === "moveUp" ? -1 : 1);
    },
  } : undefined;
  return <View
    onTouchStart={(e) => { if (e.nativeEvent.touches.length > 1) end(true); }}
    onMoveShouldSetResponderCapture={() => !!gesture.current}
    onResponderGrant={() => { if (gesture.current) gesture.current.owned = true; }}
    onResponderMove={(e) => { if (gesture.current) move(e.nativeEvent.pageY); }}
    onResponderRelease={() => end(false)} onResponderTerminate={() => end(true)}
    onResponderTerminationRequest={() => !gesture.current}
  ><DragPress.Provider value={press}>{children}</DragPress.Provider></View>;
}

const DragSurface = web ? WebDragSurface : NativeDragSurface;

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
          style={[{ minHeight: 28, opacity: dragging ? 0 : 1 }, webTransition("opacity", TIME.press)]}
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
          style={{ minHeight: 28, opacity: betweenOpacity }}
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
      {announcement || "길게 눌러 끌면 순서를 바꿀 수 있어요"}
    </Text>}
    {items.map((item, index) => {
      const active = preview?.id === item.id;
      const shift = !preview || active ? 0 : preview.from < preview.target && index > preview.from && index <= preview.target ? -preview.height :
        preview.from > preview.target && index >= preview.target && index < preview.from ? preview.height : 0;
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
        <DragSurface enabled={items.length > 1} active={active} canMoveUp={index > 0} canMoveDown={index < items.length - 1}
          start={(y) => start(item, index, y)} move={(y) => { if (drag.current) { drag.current.pointer = y; refresh(); } }}
          finish={() => stop(true)} cancel={() => stop(false)} shift={(delta) => shiftItem(item.id, delta)}>
          {renderItem(item, index)}
        </DragSurface>
      </SortableSlot>;
    })}
  </View>;
}
