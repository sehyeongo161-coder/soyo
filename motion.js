import React, { Fragment, cloneElement, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, KeyboardAvoidingView, Modal, Platform, Pressable, View } from "react-native";

// 앱 전체가 같은 곡선과 시간을 쓴다. 빠르게 출발해 부드럽게 멈춘다.
const CURVE = [0.22, 1, 0.36, 1];
const CSS_EASE = `cubic-bezier(${CURVE.join(", ")})`;
export const ease = Easing.bezier(...CURVE);
export const TIME = { press: 160, page: 220, tab: 280, open: 260, close: 200 };

const web = Platform.OS === "web";
let nativeReduced = false;
if (!web) {
  AccessibilityInfo.isReduceMotionEnabled().then((value) => { nativeReduced = value; }).catch(() => {});
  AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => { nativeReduced = value; });
}
export function reducedMotion() {
  if (!web) return nativeReduced;
  return typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
}
// 웹에서 상태가 바뀔 때 부드럽게 이어 주는 스타일. 움직임 줄이기는 injectWebStyles가 처리한다.
export function webTransition(properties, duration) {
  return web
    ? { transitionProperty: properties, transitionDuration: `${duration}ms`, transitionTimingFunction: CSS_EASE }
    : null;
}
function play(node, frames, duration, fill = "none") {
  if (reducedMotion()) return null;
  return node?.animate?.(frames, { duration, easing: CSS_EASE, fill }) || null;
}

// 콜백 ref는 그리기 전에 불려서 첫 화면부터 실제 폭을 쓴다. 이후 크기 변화는 onLayout이 잇는다.
export function useBoxWidth() {
  const [width, setWidth] = useState(0);
  const ref = useCallback(node => { if (node?.offsetWidth > 0) setWidth(node.offsetWidth); }, []);
  const onLayout = useCallback(event => setWidth(event.nativeEvent.layout.width), []);
  return [width, { ref, onLayout }];
}

// 탭 표시 막대의 위치. measure(id)를 각 탭에 펼쳐 붙인다.
export function useTabSpots() {
  const [spots, setSpots] = useState({});
  const save = (id, { x, width }) =>
    setSpots(old => old[id]?.x === x && old[id]?.width === width ? old : { ...old, [id]: { x, width } });
  const measure = id => ({
    // x는 react-native-web의 onLayout과 같은 값이어야 막대가 튀지 않는다.
    ref: node => {
      if (node?.offsetWidth > 0) save(id, { x: node.offsetLeft + (node.offsetParent?.clientLeft || 0), width: node.offsetWidth });
    },
    onLayout: event => save(id, event.nativeEvent.layout),
  });
  return [spots, measure];
}

// 처음에는 현재 탭에 바로 놓고 이후에는 직전 위치에서 이어서 움직인다.
export function TabIndicator({ x, width, style }) {
  const [offset] = useState(() => web ? null : new Animated.Value(x));
  useLayoutEffect(() => {
    if (web) return;
    if (reducedMotion()) { offset.setValue(x); return; }
    const motion = Animated.timing(offset, {
      toValue: x, duration: TIME.tab, easing: ease, useNativeDriver: true, isInteraction: false,
    });
    motion.start();
    return () => motion.stop();
  }, [x, offset]);
  return <Animated.View pointerEvents="none" style={[style, {
    position: "absolute", width, transform: [{ translateX: web ? x : offset }],
    ...webTransition("transform, width", TIME.tab),
  }]} />;
}

// 아이콘만 움직여 주변 터치 영역과 자식의 상태를 유지한다.
export function MotionPop({ trigger, enabled = true, style, children }) {
  const previous = useRef(trigger);
  const node = useRef(null);
  const [scale] = useState(() => web ? null : new Animated.Value(1));
  useLayoutEffect(() => {
    const changed = !Object.is(previous.current, trigger);
    previous.current = trigger;
    if (!changed || !enabled || reducedMotion()) return;
    const peak = 1.12;
    const rise = 85;
    if (web) {
      const motion = node.current?.animate?.([
        { transform: "scale(1)", easing: CSS_EASE },
        { transform: "scale(" + peak + ")", offset: rise / TIME.page, easing: CSS_EASE },
        { transform: "scale(1)" },
      ], { duration: TIME.page });
      return () => motion?.cancel();
    }
    const step = (toValue, duration) => Animated.timing(scale, {
      toValue, duration, easing: ease, useNativeDriver: true, isInteraction: false,
    });
    const motion = Animated.sequence([step(peak, rise), step(1, TIME.page - rise)]);
    motion.start();
    return () => { motion.stop(); scale.setValue(1); };
  }, [trigger, enabled, scale]);
  if (web) return <View ref={node} style={style}>{children}</View>;
  return <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>;
}

// trigger가 바뀔 때마다 내용이 살짝 올라오며 나타난다.
export function PageIn({ trigger, skipFirst = false, fadeOnly = false, style, children }) {
  const node = useRef(null);
  const first = useRef(true);
  const [shown] = useState(() => web ? null : new Animated.Value(1));
  useLayoutEffect(() => {
    const skip = first.current && skipFirst;
    first.current = false;
    if (skip) return;
    if (web) {
      const motion = play(node.current, fadeOnly ? [{ opacity: 0 }, { opacity: 1 }] : [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], TIME.page);
      return () => motion?.cancel();
    }
    if (reducedMotion()) { shown.setValue(1); return; }
    shown.setValue(0);
    const motion = Animated.timing(shown, { toValue: 1, duration: TIME.page, easing: ease, useNativeDriver: true, isInteraction: false });
    motion.start();
    return () => motion.stop();
  }, [trigger, skipFirst, fadeOnly, shown]);
  if (web) return <View ref={node} style={style}>{children}</View>;
  return (
    <Animated.View style={[style, { opacity: shown }, !fadeOnly && { transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

const HANDLE_ZONE = 72;

// 휴대폰 웹에서 창을 손가락으로 끌어내리는 동작. 닫을 만큼 내렸으면 onDrop(내린 거리)을 부른다.
function followDrag(panel, backdrop, onDrop) {
  let start = null;
  let offset = 0;
  let speed = 0;
  let last = null;
  // 목록을 내려 보던 중이거나 지도처럼 손가락을 직접 쓰는 곳에서는 끌지 않는다.
  const canDrag = (target, y) => {
    if (y - panel.getBoundingClientRect().top <= HANDLE_ZONE) return true;
    // 입력 중인 내용이 실수로 사라지지 않도록, 입력칸이 있는 창은 윗부분으로만 끈다.
    if (panel.querySelector("input, textarea")) return false;
    for (let node = target; node && node !== panel; node = node.parentElement) {
      if (node.scrollTop > 0 || /none|pan/.test(getComputedStyle(node).touchAction)) return false;
    }
    return true;
  };
  const place = (value) => {
    offset = value;
    panel.style.transform = value ? `translateY(${value}px)` : "";
    backdrop.style.opacity = value ? String(Math.max(0, 1 - value / panel.offsetHeight)) : "";
  };
  const goBack = () => {
    const from = offset;
    const dim = backdrop.style.opacity;
    place(0);
    start = null;
    if (!from) return;
    play(panel, [{ transform: `translateY(${from}px)` }, { transform: "translateY(0)" }], TIME.close);
    play(backdrop, [{ opacity: dim }, { opacity: 1 }], TIME.close);
  };
  const down = (event) => {
    if (event.touches.length !== 1) return goBack();
    const { clientX: x, clientY: y } = event.touches[0];
    start = canDrag(event.target, y) ? { x, y, dragging: false } : null;
    last = { y, time: event.timeStamp };
    speed = 0;
  };
  const move = (event) => {
    if (!start) return;
    const { clientX: x, clientY: y } = event.touches[0];
    const dy = y - start.y;
    if (!start.dragging) {
      if (Math.max(Math.abs(dy), Math.abs(x - start.x)) < 3) return;
      if (dy <= Math.abs(x - start.x) || !event.cancelable) {
        start = null;
        return;
      }
      start.dragging = true;
      for (const node of [panel, backdrop]) node.getAnimations?.().forEach((motion) => motion.cancel());
    }
    if (event.cancelable) event.preventDefault();
    const time = event.timeStamp - last.time;
    if (time > 0) speed = (y - last.y) / time;
    last = { y, time: event.timeStamp };
    place(Math.max(0, dy));
  };
  const up = (event) => {
    if (!start?.dragging) {
      start = null;
      return;
    }
    const flicked = speed > 0.5 && event.timeStamp - last.time < 80;
    if (offset > 0 && (flicked || offset > Math.min(160, panel.offsetHeight * 0.3))) {
      start = null;
      // 미저장 확인처럼 같은 시트가 계속 열려 있으면 끌었던 위치를 복구한다.
      if (onDrop(offset) === false) goBack();
    } else goBack();
  };
  panel.addEventListener("touchstart", down, { passive: true });
  panel.addEventListener("touchmove", move, { passive: false });
  panel.addEventListener("touchend", up);
  panel.addEventListener("touchcancel", goBack);
  return () => {
    panel.removeEventListener("touchstart", down);
    panel.removeEventListener("touchmove", move);
    panel.removeEventListener("touchend", up);
    panel.removeEventListener("touchcancel", goBack);
  };
}

function SheetBody({ closing, swap, bottom, keyboard, containerStyle, panelStyle, dismissLabel, onDismiss, children }) {
  const backdrop = useRef(null);
  const panel = useRef(null);
  const [shown] = useState(() => new Animated.Value(web || swap ? 1 : 0));
  // swap이 바뀌었다고 움직임을 다시 시작하지 않도록 ref로 읽는다. 아래 두 effect의 순서를 지킨다.
  const swapped = useRef(swap);
  // 여는 도중 창 크기가 바뀌어도 처음부터 다시 움직이지 않게 방향은 ref로 읽는다.
  const fromBottom = useRef(bottom);
  const dismiss = useRef(onDismiss);
  const canDismiss = !!onDismiss;
  const dropped = useRef(0);
  useLayoutEffect(() => {
    fromBottom.current = bottom;
    dismiss.current = onDismiss;
    swapped.current = swap;
  }, [bottom, onDismiss, swap]);
  useLayoutEffect(() => {
    if (web) {
      const away = fromBottom.current
        ? { transform: "translateY(100%)" }
        : { opacity: 0, transform: "translateY(18px) scale(0.97)" };
      const here = fromBottom.current
        ? { transform: "translateY(0)" }
        : { opacity: 1, transform: "translateY(0) scale(1)" };
      const dim = { opacity: 1 };
      if (closing && dropped.current) {
        // 손가락을 놓은 자리에서 이어서 내려간다.
        here.transform = `translateY(${dropped.current}px)`;
        dim.opacity = backdrop.current.style.opacity || 1;
      } else {
        panel.current.style.transform = "";
        backdrop.current.style.opacity = "";
      }
      dropped.current = 0;
      // 다른 창과 맞바꿀 때는 어두운 배경이 깜박이지 않게 바로 보인다.
      if (!closing && swapped.current) return;
      const time = closing ? TIME.close : TIME.open;
      const keep = closing ? "forwards" : "none";
      const motions = [
        play(panel.current, closing ? [here, away] : [away, here], time, keep),
        play(backdrop.current, closing ? [dim, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], time, keep),
      ];
      return () => motions.forEach((motion) => motion?.cancel());
    }
    if (reducedMotion() || (!closing && swapped.current)) {
      shown.setValue(1);
      return;
    }
    Animated.timing(shown, { toValue: 1, duration: TIME.open, easing: ease, useNativeDriver: true }).start();
  }, [closing, shown]);
  useEffect(() => {
    if (!web || !bottom || closing || !canDismiss) return;
    return followDrag(panel.current, backdrop.current, (offset) => {
      dropped.current = offset;
      if (dismiss.current?.() === false) {
        dropped.current = 0;
        return false;
      }
    });
  }, [bottom, closing, canDismiss]);
  const nativeMotion = web ? null : {
    opacity: shown,
    transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [bottom ? 56 : 18, 0] }) }],
  };
  return (
    <View style={{ flex: 1 }} pointerEvents={closing ? "none" : "auto"}>
      <View ref={backdrop} style={[fill, { backgroundColor: "rgba(53, 37, 24, 0.42)" }]} />
      <KeyboardAvoidingView
        enabled={!!keyboard}
        behavior={keyboard || undefined}
        style={[{ flex: 1, alignItems: "center", justifyContent: bottom ? "flex-end" : "center" }, containerStyle]}
      >
        {onDismiss && <Pressable accessibilityLabel={dismissLabel} style={fill} onPress={onDismiss} />}
        <Animated.View ref={panel} style={[panelStyle, nativeMotion]}>
          {children}
          {bottom && onDismiss && (
            <View
              pointerEvents="none"
              style={{ position: "absolute", top: 8, alignSelf: "center", width: 38, height: 4, borderRadius: 99, backgroundColor: "#C9B698" }}
            />
          )}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

// 같은 순간에 한 창이 다른 창으로 바뀌었는지 알려 준다. kind는 열린 창의 이름이고 없으면 null이다.
export function useSheetSwap(kind) {
  const [state, setState] = useState({ kind, swap: false });
  if (state.kind !== kind) setState({ kind, swap: !!kind && !!state.kind });
  return state.swap;
}

// Planner와 라우트는 형제 요소다. 열린 창의 닫기 동작만 라우트로 전달한다.
const RegisterSheet = React.createContext(null);
export const ActiveSheet = React.createContext(null);

export function SheetBackProvider({ children }) {
  const [active, setActive] = useState(null);
  return <RegisterSheet.Provider value={setActive}>
    <ActiveSheet.Provider value={active}>{children}</ActiveSheet.Provider>
  </RegisterSheet.Provider>;
}

// 열릴 때와 닫힐 때 모두 움직이는 창. bottom이면 화면 밑에서, 아니면 가운데에서 나타난다.
// 닫히는 동안에는 마지막 내용을 그대로 보여 준다.
// swap이면 다른 창과 맞바꾸는 중이라 움직임 없이 바로 사라지거나 나타난다.
export function Sheet({ visible, onClose, swap, children, handleTripBack = false, ...body }) {
  const register = React.useContext(RegisterSheet);
  const closeRef = useRef(onClose);
  useLayoutEffect(() => { closeRef.current = onClose; }, [onClose]);
  useLayoutEffect(() => {
    if (!web || !handleTripBack || !visible || !register) return;
    register(closeRef);
    return () => register(current => current === closeRef ? null : current);
  }, [handleTripBack, visible, register]);
  const [mounted, setMounted] = useState(visible);
  const [last, setLast] = useState(children);
  if (visible && !mounted) setMounted(true);
  if (visible && last !== children) setLast(children);
  const dropped = !visible && !!swap;
  if (dropped && mounted) setMounted(false);
  useEffect(() => {
    if (visible || !mounted) return;
    const timer = setTimeout(() => setMounted(false), web && !reducedMotion() ? TIME.close : 0);
    return () => clearTimeout(timer);
  }, [visible, mounted]);
  // 네이티브는 창 두 개가 겹치면 열리지 않을 수 있어 닫기를 Modal에 맡긴다.
  const open = web ? visible || (mounted && !dropped) : visible;
  return (
    <Modal visible={open} pointerEvents={visible ? "auto" : "none"} transparent animationType={web || swap || reducedMotion() ? "none" : "fade"} onRequestClose={onClose}>
      {!dropped && <SheetBody closing={!visible} swap={swap} {...body}>{visible ? children : last}</SheetBody>}
    </Modal>
  );
}

// 닫히면서 대상이 사라지는 창도 끝까지 움직이도록, 마지막 모습을 visible만 끈 채 남겨 둔다.
// 다시 열면 새로 만들어 이전 입력이 남지 않는다.
export function KeepWhileClosing({ visible, swap, children }) {
  const [was, setWas] = useState(visible);
  const [round, setRound] = useState(0);
  const [last, setLast] = useState(visible ? children : null);
  // 닫힌 창이 원본 사진과 여행 데이터를 계속 붙잡지 않도록 한다.
  // 웹 Modal의 기본 fade(250ms)와 Sheet가 모두 끝난 뒤에만 해제한다.
  useEffect(() => {
    if (visible || !last || !web) return;
    const timer = setTimeout(() => setLast(null), Math.max(TIME.close, 250) + 100);
    return () => clearTimeout(timer);
  }, [visible, last]);
  if (was !== visible) {
    setWas(visible);
    if (visible) setRound(round + 1);
  }
  if (visible && last !== children) setLast(children);
  // 맞바꾼 창은 바로 버려서 나중에 다시 나타나지 않게 한다.
  if (!visible && swap && last) setLast(null);
  return <Fragment key={round}>{visible ? children : swap ? null : last && cloneElement(last, { visible: false, swap: false })}</Fragment>;
}
