import React, { useCallback, useLayoutEffect, useRef, useState } from "react";
import { View, Text, ScrollView, useWindowDimensions } from "react-native";
import RouteMap from "./RouteMap";
import { CategoryBadge } from "./CategoryIcon";
import { centers } from "./Explore";
import { PageIn } from "./motion";
import { theme, floatShadow, TossPressable, AppIcon as Icon } from "./ui";
const { candidatePins } = require("./model");

const { locationOf, routeFor, tint } = require("./route");
const { centerFor } = require("./mapRegion");
export { locationOf };

function MapCaption({ card = false, trigger, style, children }) {
  return (
    <View
      pointerEvents={card ? "box-none" : "none"}
      style={{ position: "absolute", left: 16, right: 16, bottom: 30, alignItems: card ? "stretch" : "flex-start" }}
    >
      <PageIn trigger={trigger} skipFirst style={style}>{children}</PageIn>
    </View>
  );
}

export default function MapHome({
  trip,
  day,
  changeDay,
  focus,
  reset,
  onViewport,
  onSelectPlace,
  onInspectFocus,
  onCloseMap,
  children,
  scroll: scrollRef,
  toolbar,
  footer,
  showMap = true,
  mode = "일정",
  scrollInfo: scrollInfoRef,
  scrollEnabled = true,
  overlay,
}) {
  const { width } = useWindowDimensions();
  const desktop = width >= 900;
  const viewport = useRef(null);
  const [reload, setReload] = useState(0);
  // MapHome은 여행별로 다시 마운트된다. 지도 전환과 탭 이동 중에는 각 목록 위치를 유지한다.
  const offsets = useRef(new Map());
  const listKey = JSON.stringify([trip.id, day, mode]);
  const restorePending = useRef(true);
  const attachScroll = useCallback((node) => {
    scrollRef.current = node;
    if (node) restorePending.current = true;
  }, [scrollRef]);

  const restoreListOffset = () => {
    const y = offsets.current.get(listKey) || 0;
    scrollRef.current?.scrollTo({ y, animated: false });
    if (scrollInfoRef) scrollInfoRef.current.offset = y;
  };

  const measureViewport = () =>
    viewport.current?.measureInWindow((x, y, w, h) => {
      if (scrollInfoRef) Object.assign(scrollInfoRef.current, { top: y, height: h });
    });

  useLayoutEffect(() => {
    if (scrollInfoRef) scrollInfoRef.current.offset = offsets.current.get(listKey) || 0;
  }, [listKey, scrollInfoRef]);

  const item = trip.days[day].items.find((v) => v.id === focus?.id);
  const candidates = candidatePins(trip);
  const candidate = candidates.find(c=>c.id===focus?.candidateId);
  const pin = candidate?.p || locationOf(trip, item);
  const itemIndex = item ? trip.days[day].items.indexOf(item) : -1;
  const route = routeFor(trip, day);
  const center = pin || centerFor(trip, [...route,...candidates], centers);
  const color = tint(day);

  const contentMaxWidth =
    mode === "준비물" ? 760 : mode === "경비" ? 920 : 880;

  const map = (
    <View
      style={{
        flex: 1,
        minWidth: 0,
        minHeight: 0,
        overflow: "hidden",
        backgroundColor: "#F9F1DD",
      }}
    >
      <RouteMap
        onViewport={onViewport}
        trip={trip}
        fitVersion={reload}
        onSelect={(v) => {
          if (v === null) { onSelectPlace?.(null); return; }
          if (v && typeof v === "object") {
            if (v.candidateId) {
              onSelectPlace?.({ candidateId: v.candidateId, openInfo: !!v.openInfo });
              return;
            }
            const chosen = trip.days[day].items[(v.n || 0) - 1];
            if (chosen) onSelectPlace?.({ id: chosen.id, openInfo: !!v.openInfo });
            return;
          }
          const chosen = trip.days[day].items[v - 1];
          if (chosen) onSelectPlace?.({ id: chosen.id, openInfo: false });
        }}
        stops={route}
        candidates={candidates}
        focusCandidate={candidate?.id}
        center={center}
        zoom={pin ? 16 : centers[trip.name] ? 13 : 9}
        day={day}
        tint={color}
        focus={pin && itemIndex >= 0 ? itemIndex + 1 : 0}
        keepCamera={!!focus?.keepCamera}
      />
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          top: 30,
          left: 16,
          right: 16,
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: 8,
        }}
      >
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, minWidth: 0, marginRight: 8 }}>
          {!desktop && onCloseMap && (
            <TossPressable
              accessibilityLabel="목록으로 돌아가기"
              onPress={onCloseMap}
              hoverBg={theme.bg}
              pressBg={theme.line}
              scaleTo={0.92}
              style={{
                width: 42,
                height: 42,
                borderRadius: 21,
                backgroundColor: theme.surface,
                alignItems: "center",
                justifyContent: "center",
                ...floatShadow,
              }}
            >
              <Icon name="arrow-left" size={20} color={theme.ink} />
            </TossPressable>
          )}
          <TossPressable
            accessibilityLabel="전체 장소 보기"
            onPress={() => {
              reset();
              setReload((v) => v + 1);
            }}
            style={{
              backgroundColor: theme.surface,
              borderRadius: 14,
              paddingHorizontal: 14,
              paddingVertical: 12,
              gap: 7,
              flexDirection: "row",
              alignItems: "center",
              ...floatShadow,
              flexShrink: 1,
              minWidth: 0,
            }}
          >
            <Icon name="maximize" size={15} color={theme.inkSub} />
            <Text
              numberOfLines={1}
              style={{ fontSize: 13, fontWeight: "700", color: theme.ink, flexShrink: 1, minWidth: 0 }}
            >
              {pin ? "전체 장소" : (desktop ? trip.name + " " : "") + (day + 1) + "일차"}
            </Text>
          </TossPressable>
        </View>

        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            backgroundColor: theme.surface,
            borderRadius: 14,
            ...floatShadow,
          }}
        >
          {[-1, 1].map((dir) => (
            <TossPressable
              key={dir}
              accessibilityLabel={dir < 0 ? "이전 일차" : "다음 일차"}
              onPress={() =>
                changeDay((day + dir + trip.days.length) % trip.days.length)
              }
              style={{ padding: 12 }}
            >
              <Icon
                name={dir < 0 ? "chevron-left" : "chevron-right"}
                size={17}
                color={theme.inkSub}
              />
            </TossPressable>
          ))}
        </View>
      </View>

      {!desktop && (item || candidate) ? (
        <MapCaption
          card
          trigger={candidate ? "candidate:" + candidate.id : "item:" + item.id}
          style={{
            backgroundColor: theme.surface,
            borderRadius: 18,
            paddingHorizontal: 16,
            paddingVertical: 14,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            ...floatShadow,
          }}
        >
          <TossPressable
            accessibilityLabel={(candidate?.title || item?.place) + " 장소 정보 보기"}
            onPress={onInspectFocus}
            style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 }}
          >
            {candidate ? <CategoryBadge type={candidate.type} size={32} radius={16}/> : <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                backgroundColor: color,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: "800", color: "#FFFFFF" }}>
                {itemIndex + 1}
              </Text>
            </View>}
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                numberOfLines={1}
                style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}
              >
                {candidate?.title || item?.place}
              </Text>
              <Text
                numberOfLines={1}
                style={{ fontSize: 12, color: theme.inkSub }}
              >
                {candidate ? candidate.type : [item.time || "시간 미정", item.type, item.address].filter(Boolean).join(" / ")}
              </Text>
            </View>
          </TossPressable>
          {onCloseMap && (
            <TossPressable
              accessibilityLabel="목록에서 보기"
              onPress={onCloseMap}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 8,
                borderRadius: 10,
                backgroundColor: "#FFE7A0",
              }}
            >
              <Text style={{ fontSize: 12, fontWeight: "700", color: "#195951" }}>
                목록으로
              </Text>
            </TossPressable>
          )}
        </MapCaption>
      ) : (
        <MapCaption
          trigger={day}
          style={{
            backgroundColor: "#FFFCF3",
            paddingHorizontal: 14,
            paddingVertical: 10,
            borderRadius: 12,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            ...floatShadow,
          }}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: color,
            }}
          />
          <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>
            {day + 1}일차 일정 {route.length}곳
          </Text>
        </MapCaption>
      )}
    </View>
  );

  const content = (full = false) => (
    <View ref={viewport} onLayout={measureViewport} style={{ flex: 1, minHeight: 0 }}>
      <ScrollView
        key={listKey}
        ref={attachScroll}
        scrollEnabled={scrollEnabled}
        style={{ flex: 1, minHeight: 0 }}
        scrollEventThrottle={16}
        onScroll={(e) => {
          if (restorePending.current) return;
          offsets.current.set(listKey, Math.max(0, e.nativeEvent.contentOffset.y));
          if (scrollInfoRef)
            Object.assign(scrollInfoRef.current, {
              offset: e.nativeEvent.contentOffset.y,
              height: e.nativeEvent.layoutMeasurement.height,
            });
        }}
        onContentSizeChange={(w, h) => {
          if (scrollInfoRef) scrollInfoRef.current.contentHeight = h;
          if (restorePending.current) {
            restoreListOffset();
            restorePending.current = false;
          }
        }}
        contentContainerStyle={
          full
            ? {
                paddingHorizontal: desktop ? 24 : 16,
                paddingVertical: 16,
                paddingBottom: 28,
                width: "100%",
                maxWidth: contentMaxWidth,
                alignSelf: "center",
              }
            : { paddingHorizontal: 20, paddingBottom: 24 }
        }
        showsVerticalScrollIndicator={true}
      >
        {children}
      </ScrollView>
      <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>{overlay}</View>
    </View>
  );

  if (!showMap) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, minHeight: 0 }}>
        <View style={{ flex: 1, width: "100%", minHeight: 0 }}>
          <View style={{ backgroundColor: theme.surface, borderBottomWidth: 2, borderColor: theme.ink }}>
            <View
              style={{
                width: "100%",
                maxWidth: contentMaxWidth,
                alignSelf: "center",
              }}
            >
              {toolbar}
            </View>
          </View>
          {content(true)}
          {footer && (
            <View style={{ backgroundColor: theme.bg, paddingTop: 6, paddingBottom: 16 }}>
              <View
                style={{
                  width: "100%",
                  maxWidth: contentMaxWidth,
                  alignSelf: "center",
                  paddingHorizontal: desktop ? 24 : 16,
                }}
              >
                {footer}
              </View>
            </View>
          )}
        </View>
      </View>
    );
  }

  if (desktop) {
    const panelWidth = width >= 1200 ? 464 : 408;
    return (
      <View style={{ flex: 1, minHeight: 0 }}>
        <View style={{ flex: 1, minHeight: 0, flexDirection: "row" }}>
          <View
            style={{
              width: panelWidth,
              backgroundColor: theme.surface,
              borderRightWidth: 1,
              borderColor: theme.line,
            }}
          >
            {toolbar}
            {content()}
            {footer && (
              <View
                style={{
                  paddingHorizontal: 24,
                  paddingVertical: 16,
                  backgroundColor: theme.surface,
                  borderTopWidth: 1,
                  borderColor: theme.line,
                }}
              >
                {footer}
              </View>
            )}
          </View>
          {map}
        </View>
      </View>
    );
  }

  return <View style={{ flex: 1, minHeight: 0, overflow: "hidden" }}>
    {map}
    {/* 지도만 보일 때는 아래쪽 장소 카드를 가리지 않게 위에 띄운다. */}
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 108 }}>{overlay}</View>
  </View>;
}
