import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { View, Text, Platform } from "react-native";
import { AppIcon as Icon, floatShadow } from "./ui";

function DragHandle({ label, start, move, finish, cancel, shift, active }) {
  const callbacks = useRef({ start, move, finish, cancel, shift }), gesture = useRef(null), timer = useRef(null);
  useLayoutEffect(() => { callbacks.current = { start, move, finish, cancel, shift }; }, [start, move, finish, cancel, shift]);
  const clear = () => { clearTimeout(timer.current); timer.current = null; };
  const begin = (y, x) => {
    clear();
    gesture.current = { y, x, active: false };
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
    else if (Math.abs(y - g.y) + Math.abs(x - g.x) > 9) clear();
  };
  const end = (aborted = false) => {
    clear();
    if (gesture.current?.active) {
      if (aborted) callbacks.current.cancel(); else callbacks.current.finish();
    }
    gesture.current = null;
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  const icon = <Icon name="reorder-three-outline" size={21} color={active ? "#195951" : "#978263"} />;
  if (Platform.OS === "web") return <div role="button" tabIndex={0} aria-label={label + " 순서 변경"}
    aria-roledescription="드래그 손잡이" title="길게 누른 뒤 드래그 · 키보드 위/아래 화살표로 이동"
    style={{ width: 40, minHeight: 48, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", touchAction: "none", userSelect: "none", cursor: active ? "grabbing" : "grab" }}
    onPointerDown={(e) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); begin(e.clientY, e.clientX); }}
    onPointerMove={(e) => update(e.clientY, e.clientX)} onPointerUp={() => end()}
    onPointerCancel={() => end(true)} onLostPointerCapture={() => end(true)}
    onContextMenu={(e) => e.preventDefault()}
    onKeyDown={(e) => {
      if (e.key === "Escape") { end(true); return; }
      if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); callbacks.current.shift(e.key === "ArrowUp" ? -1 : 1); }
    }}>{icon}</div>;
  return <View onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
    onResponderGrant={(e) => begin(e.nativeEvent.pageY, e.nativeEvent.pageX)}
    onResponderMove={(e) => update(e.nativeEvent.pageY, e.nativeEvent.pageX)}
    onResponderRelease={() => end()} onResponderTerminate={() => end(true)}
    onResponderTerminationRequest={() => !gesture.current?.active}
    accessible accessibilityRole="button" accessibilityLabel={label + " 순서 변경"}
    accessibilityHint="길게 누른 뒤 위아래로 끌어 이동하세요"
    accessibilityActions={[{ name: "increment", label: "아래로 이동" }, { name: "decrement", label: "위로 이동" }]}
    onAccessibilityAction={(e) => { if (e.nativeEvent.actionName === "increment" || e.nativeEvent.actionName === "decrement") callbacks.current.shift(e.nativeEvent.actionName === "increment" ? 1 : -1); }}
    style={{ width: 40, minHeight: 48, flexShrink: 0, alignItems: "center", justifyContent: "center" }}>{icon}</View>;
}

export default function SortableItinerary({ items, renderItem, renderBetween, onReorder, onDragging, scroll, scrollInfo }) {
  const layouts = useRef(new Map()), drag = useRef(null), frame = useRef(null);
  const latest = useRef({ items, onReorder, onDragging });
  useLayoutEffect(() => { latest.current = { items, onReorder, onDragging }; }, [items, onReorder, onDragging]);
  const [preview, setPreview] = useState(null);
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
    if (commit && g && g.from !== g.target) latest.current.onReorder(g.id, g.target);
  }, []);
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
    {items.length > 1 && <Text style={{ fontSize: 11, color: "#79674E", paddingBottom: 10 }}>왼쪽 손잡이를 길게 눌러 순서 변경</Text>}
    {items.map((item, index) => {
      const active = preview?.id === item.id;
      const shift = !preview || active ? 0 : preview.from < preview.target && index > preview.from && index <= preview.target ? -preview.height :
        preview.from > preview.target && index >= preview.target && index < preview.from ? preview.height : 0;
      const handle = items.length > 1 && <DragHandle label={item.place} active={active}
        start={(y) => start(item, index, y)} move={(y) => { if (drag.current) { drag.current.pointer = y; refresh(); } }}
        finish={() => stop(true)} cancel={() => stop(false)} shift={(delta) => { if (!drag.current) onReorder(item.id, index + delta); }} />;
      return <View key={item.id} onLayout={(e) => layouts.current.set(item.id, e.nativeEvent.layout.height)}
        style={{ zIndex: active ? 10 : 0, transform: [{ translateY: active ? preview.dy : shift }] }}>
        <View style={active ? { backgroundColor: "#FFFCF3", borderRadius: 13, ...floatShadow } : undefined}>
          {renderItem(item, index, handle)}
        </View>
        {items.length > 1 && <View style={{ height: 44, opacity: preview ? 0 : 1 }} pointerEvents={preview ? "none" : "auto"}>
          {index < items.length - 1 && renderBetween(item, items[index + 1])}
        </View>}
      </View>;
    })}
  </View>;
}
