import React, { useState, useEffect, useRef } from "react";
import {
  Animated,
  View,
  Text,
  Pressable,
  ScrollView,
  PanResponder,
  Platform,
  useWindowDimensions,
} from "react-native";
import Icon from "@expo/vector-icons/Feather";
import RouteMap from "./RouteMap";
import { centers } from "./Explore";
import { theme, cardShadow, floatShadow, TossPressable, Badge } from "./ui";

const { locationOf, routeFor, tint } = require("./route");
export { locationOf };

function Grip({ start, move, end, step }) {
  const first = useRef(null);
  const bars = (
    <View style={{ height: 28, alignItems: "center", justifyContent: "center" }}>
      <View
        style={{
          width: 44,
          height: 5,
          borderRadius: 999,
          backgroundColor: "#D1D6DB",
        }}
      />
    </View>
  );
  if (Platform.OS === "web")
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="일정표 높이 조절"
        style={{
          touchAction: "none",
          cursor: "ns-resize",
          userSelect: "none",
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          first.current = e.clientY;
          start();
        }}
        onPointerMove={(e) => {
          if (first.current != null) move(e.clientY - first.current);
        }}
        onPointerUp={(e) => {
          if (first.current != null) end(e.clientY - first.current);
          first.current = null;
        }}
        onPointerCancel={() => {
          first.current = null;
          end(0, true);
        }}
        onKeyDown={(e) => {
          if (["Enter", " ", "ArrowUp", "ArrowDown"].includes(e.key)) {
            e.preventDefault();
            step(e.key);
          }
        }}
      >
        {bars}
      </div>
    );
  return <MobileGrip {...{ start, move, end }}>{bars}</MobileGrip>;
}

function MobileGrip({ start, move, end, children }) {
  const live = useRef();
  live.current = { start, move, end };
  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => live.current.start(),
      onPanResponderMove: (_, g) => live.current.move(g.dy),
      onPanResponderRelease: (_, g) => live.current.end(g.dy),
      onPanResponderTerminate: () => live.current.end(0, true),
    }),
  ).current;
  return <View {...pan.panHandlers}>{children}</View>;
}

export default function MapHome({
  trip,
  day,
  changeDay,
  focus,
  reset,
  edit,
  subtitle,
  dday,
  children,
  scroll,
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [height, H] = useState(570);
  const [index, I] = useState(1);
  const [reload, L] = useState(0);
  const size = useRef(new Animated.Value(280)).current;
  const stops = [
    108,
    Math.max(180, Math.round(height * 0.5)),
    Math.max(200, height - 48),
  ];
  const startAt = useRef(0);
  const current = useRef(280);

  useEffect(() => {
    const id = size.addListener(({ value }) => (current.current = value));
    return () => size.removeListener(id);
  }, []);

  const snap = (i) => {
    I(i);
    Animated.spring(size, {
      toValue: stops[i],
      tension: 68,
      friction: 11,
      useNativeDriver: false,
    }).start();
  };

  useEffect(() => {
    size.stopAnimation();
    size.setValue(stops[index]);
  }, [height]);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [day]);

  const x = trip.days[day].items.find((v) => v.id === focus?.id);
  const pin = locationOf(trip, x);

  useEffect(() => {
    if (pin && !isDesktop) snap(0);
  }, [focus, isDesktop]);

  const point = pin || centers[trip.name];
  const [lat, lng] = point || centers[trip.province] || [36.3, 127.8];
  const route = routeFor(trip, day);
  const dayTint = tint(day);

  const step = (k) =>
    snap(
      k === "ArrowUp"
        ? Math.min(2, index + 1)
        : k === "ArrowDown"
          ? Math.max(0, index - 1)
          : index === 2
            ? 0
            : index + 1,
    );
  const start = () => {
    size.stopAnimation();
    startAt.current = current.current;
  };
  const move = (dy) =>
    size.setValue(Math.max(stops[0], Math.min(stops[2], startAt.current - dy)));
  function end(dy, cancel) {
    if (cancel) return snap(index);
    if (Math.abs(dy) < 5) return step();
    const to = startAt.current - dy;
    let near = stops.reduce(
      (a, v, i) => (Math.abs(v - to) < Math.abs(stops[a] - to) ? i : a),
      0,
    );
    if (index === near && Math.abs(dy) > 40)
      near = Math.min(2, Math.max(0, index - Math.sign(dy)));
    snap(near);
  }

  const mapCanvas = (
    <View
      style={{
        flex: 1,
        backgroundColor: "#DCE8E2",
        borderRadius: isDesktop ? 24 : 0,
        overflow: "hidden",
        ...(isDesktop ? cardShadow : null),
      }}
    >
      <RouteMap
        key={reload}
        stops={route}
        center={[lat, lng]}
        zoom={point ? 13 : centers[trip.province] ? 9 : 7}
        day={day}
        tint={dayTint}
        focus={pin ? trip.days[day].items.indexOf(x) + 1 : 0}
      />

      {(isDesktop || index !== 2) && (
        <View
          style={{
            position: "absolute",
            top: 14,
            left: 14,
            right: 58,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            pointerEvents: "box-none",
          }}
        >
          <TossPressable
            onPress={() => {
              reset();
              L(reload + 1);
            }}
            hoverBg="#F7FAF8"
            style={{
              backgroundColor: "rgba(255,255,255,0.96)",
              paddingHorizontal: 14,
              paddingVertical: 10,
              borderRadius: 999,
              flexDirection: "row",
              gap: 7,
              alignItems: "center",
              maxWidth: isDesktop ? 280 : "62%",
              ...floatShadow,
            }}
          >
            <Icon
              name={pin ? "x" : "crosshair"}
              size={15}
              color={dayTint}
            />
            <Text
              style={{ fontWeight: "700", fontSize: 13, color: theme.ink }}
              numberOfLines={1}
            >
              {pin ? "전체 동선 보기" : trip.name + " · " + (day + 1) + "일차"}
            </Text>
          </TossPressable>

          {trip.days.length > 1 && (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {[-1, 1].map((dir) => (
                <TossPressable
                  key={dir}
                  accessibilityLabel={dir < 0 ? "이전 일차" : "다음 일차"}
                  onPress={() =>
                    changeDay((day + dir + trip.days.length) % trip.days.length)
                  }
                  hoverBg="#F7FAF8"
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 999,
                    backgroundColor: "rgba(255,255,255,0.96)",
                    alignItems: "center",
                    justifyContent: "center",
                    ...floatShadow,
                  }}
                >
                  <Icon
                    name={dir < 0 ? "chevron-left" : "chevron-right"}
                    color={theme.ink}
                    size={18}
                  />
                </TossPressable>
              ))}
            </View>
          )}
        </View>
      )}
    </View>
  );

  const tripHeader = (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        paddingHorizontal: 22,
        paddingTop: isDesktop ? 22 : 6,
        paddingBottom: 14,
        gap: 12,
      }}
    >
      <TossPressable
        onPress={edit}
        scaleTo={0.985}
        accessibilityLabel="여행 수정"
        style={{ flex: 1, gap: 5 }}
      >
        <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
          <Text
            numberOfLines={1}
            style={{
              fontWeight: "800",
              fontSize: isDesktop ? 23 : 21,
              color: theme.ink,
              flexShrink: 1,
              letterSpacing: -0.4,
            }}
          >
            {trip.name} 여행
          </Text>
          <Badge label={dday} tone="green" />
          <Icon name="edit-2" size={14} color={theme.gray} />
        </View>
        <Text
          numberOfLines={1}
          style={{ fontSize: 13, fontWeight: "500", color: theme.inkSub }}
        >
          {subtitle}
        </Text>
      </TossPressable>

      {!isDesktop && (
        <TossPressable
          onPress={() => snap(index === 2 ? 0 : 2)}
          hoverBg={theme.greenSoftHover}
          accessibilityLabel={index === 2 ? "일정표 접기" : "일정표 펼치기"}
          style={{
            backgroundColor: theme.greenSoft,
            paddingHorizontal: 13,
            paddingVertical: 9,
            borderRadius: 999,
            flexDirection: "row",
            alignItems: "center",
            gap: 4,
          }}
        >
          <Text style={{ color: theme.green, fontWeight: "700", fontSize: 13 }}>
            {day + 1}일차
          </Text>
          <Icon
            name={index === 2 ? "chevrons-down" : "chevrons-up"}
            size={16}
            color={theme.green}
          />
        </TossPressable>
      )}
    </View>
  );

  if (isDesktop) {
    const panelWidth = width >= 1280 ? 450 : 390;
    return (
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          padding: 20,
          gap: 20,
          backgroundColor: theme.bg,
        }}
      >
        <View
          style={{
            width: panelWidth,
            backgroundColor: theme.surface,
            borderRadius: 24,
            overflow: "hidden",
            ...cardShadow,
          }}
        >
          {tripHeader}
          <ScrollView
            ref={scroll}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 22,
              paddingBottom: 40,
            }}
            showsVerticalScrollIndicator={false}
          >
            {children}
          </ScrollView>
        </View>
        {mapCanvas}
      </View>
    );
  }

  return (
    <View
      style={{ flex: 1, overflow: "hidden", backgroundColor: "#DCE8E2" }}
      onLayout={(e) => H(Math.round(e.nativeEvent.layout.height))}
    >
      {mapCanvas}
      <Animated.View
        style={{
          height: size,
          backgroundColor: theme.surface,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          overflow: "hidden",
          ...(Platform.OS === "web"
            ? { boxShadow: "0 -6px 24px rgba(25, 31, 40, 0.09)" }
            : { elevation: 10 }),
        }}
      >
        <Grip {...{ start, move, end, step }} />
        {tripHeader}
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 45 }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </Animated.View>
    </View>
  );
}
