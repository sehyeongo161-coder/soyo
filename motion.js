import React, { Fragment, cloneElement, useEffect, useLayoutEffect, useRef, useState } from "react";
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

// trigger가 바뀔 때마다 내용이 살짝 올라오며 나타난다.
export function PageIn({ trigger, skipFirst = false, style, children }) {
  const node = useRef(null);
  const first = useRef(true);
  const [shown] = useState(() => new Animated.Value(1));
  useLayoutEffect(() => {
    const skip = first.current && skipFirst;
    first.current = false;
    if (skip) return;
    if (web) {
      const motion = play(node.current, [
        { opacity: 0, transform: "translateY(8px)" },
        { opacity: 1, transform: "translateY(0)" },
      ], TIME.page);
      return () => motion?.cancel();
    }
    if (reducedMotion()) return;
    shown.setValue(0);
    Animated.timing(shown, { toValue: 1, duration: TIME.page, easing: ease, useNativeDriver: true }).start();
  }, [trigger, skipFirst, shown]);
  if (web) return <View ref={node} style={style}>{children}</View>;
  return (
    <Animated.View style={[style, { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}

const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

function SheetBody({ closing, bottom, keyboard, containerStyle, panelStyle, dismissLabel, onDismiss, children }) {
  const backdrop = useRef(null);
  const panel = useRef(null);
  const [shown] = useState(() => new Animated.Value(web ? 1 : 0));
  // 여는 도중 창 크기가 바뀌어도 처음부터 다시 움직이지 않게 방향은 ref로 읽는다.
  const fromBottom = useRef(bottom);
  useLayoutEffect(() => { fromBottom.current = bottom; }, [bottom]);
  useLayoutEffect(() => {
    if (web) {
      const away = fromBottom.current
        ? { transform: "translateY(100%)" }
        : { opacity: 0, transform: "translateY(18px) scale(0.97)" };
      const here = fromBottom.current
        ? { transform: "translateY(0)" }
        : { opacity: 1, transform: "translateY(0) scale(1)" };
      const time = closing ? TIME.close : TIME.open;
      const keep = closing ? "forwards" : "none";
      const motions = [
        play(panel.current, closing ? [here, away] : [away, here], time, keep),
        play(backdrop.current, closing ? [{ opacity: 1 }, { opacity: 0 }] : [{ opacity: 0 }, { opacity: 1 }], time, keep),
      ];
      return () => motions.forEach((motion) => motion?.cancel());
    }
    if (reducedMotion()) {
      shown.setValue(1);
      return;
    }
    Animated.timing(shown, { toValue: 1, duration: TIME.open, easing: ease, useNativeDriver: true }).start();
  }, [closing, shown]);
  const nativeMotion = web ? null : {
    opacity: shown,
    transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [bottom ? 56 : 18, 0] }) }],
  };
  return (
    <View style={{ flex: 1 }} pointerEvents={closing ? "none" : "auto"}>
      <View ref={backdrop} style={[fill, { backgroundColor: "rgba(17, 25, 23, 0.45)" }]} />
      <KeyboardAvoidingView
        enabled={!!keyboard}
        behavior={keyboard || undefined}
        style={[{ flex: 1, alignItems: "center", justifyContent: bottom ? "flex-end" : "center" }, containerStyle]}
      >
        {onDismiss && <Pressable accessibilityLabel={dismissLabel} style={fill} onPress={onDismiss} />}
        <Animated.View ref={panel} style={[panelStyle, nativeMotion]}>{children}</Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

// 열릴 때와 닫힐 때 모두 움직이는 창. bottom이면 화면 밑에서, 아니면 가운데에서 나타난다.
// 닫히는 동안에는 마지막 내용을 그대로 보여 준다.
export function Sheet({ visible, onClose, children, ...body }) {
  const [mounted, setMounted] = useState(visible);
  const [last, setLast] = useState(children);
  if (visible && !mounted) setMounted(true);
  if (visible && last !== children) setLast(children);
  useEffect(() => {
    if (visible || !mounted) return;
    const timer = setTimeout(() => setMounted(false), web && !reducedMotion() ? TIME.close : 0);
    return () => clearTimeout(timer);
  }, [visible, mounted]);
  // 네이티브는 창 두 개가 겹치면 열리지 않을 수 있어 닫기를 Modal에 맡긴다.
  const open = web ? visible || mounted : visible;
  return (
    <Modal visible={open} transparent animationType={web ? "none" : "fade"} onRequestClose={onClose}>
      <SheetBody closing={!visible} {...body}>{visible ? children : last}</SheetBody>
    </Modal>
  );
}

// 닫히면서 대상이 사라지는 창도 끝까지 움직이도록, 마지막 모습을 visible만 끈 채 남겨 둔다.
// 다시 열면 새로 만들어 이전 입력이 남지 않는다.
export function KeepWhileClosing({ visible, children }) {
  const [was, setWas] = useState(visible);
  const [round, setRound] = useState(0);
  const [last, setLast] = useState(children);
  if (was !== visible) {
    setWas(visible);
    if (visible) setRound(round + 1);
  }
  if (visible && last !== children) setLast(children);
  return <Fragment key={round}>{visible ? children : cloneElement(last, { visible: false })}</Fragment>;
}
