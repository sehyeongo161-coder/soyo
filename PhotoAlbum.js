import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Modal, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { theme, cardShadow, CategoryStrip, TossPressable, TossButton, useWebKeyboardInsets, AppIcon as Icon } from "./ui";
import { KeepWhileClosing, PageIn, Sheet, reducedMotion, useBoxWidth } from "./motion";
import { savePhoto } from "./photoStore";
import { usePhotoUrl } from "./usePhotoUrl";
import PhotoRoute, { PhotoPlacePicker } from "./PhotoRoute";
const { NO_PLACE, assignedPhotoPlace, photoPlaceStates, resolveViewerScroll } = require("./routeStops");
const { PHOTO_OWNERS, ALL_PHOTOS, tripPhotos, photoOwner, albumStart, albumGroups, ownerSections, photoDay, dayLabel } = require("./photos");

const WEB = Platform.OS === "web";
const GAP = 3;
const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

function OwnerHeader({ owner, label, count }) {
  const palette = owner === PHOTO_OWNERS[0]
    ? { bg: "#DFF3EC", border: "#9CDECA", fg: theme.greenDark }
    : owner === PHOTO_OWNERS[1]
      ? { bg: "#FFE8DF", border: "#FFAB97", fg: "#9A3D2C" }
      : { bg: theme.surfaceTint, border: theme.line, fg: theme.inkSub };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View style={{ backgroundColor: palette.bg, borderWidth: 1, borderColor: palette.border, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 }}>
        <Text accessibilityRole="header" style={{ fontSize: 12, fontWeight: "700", color: palette.fg }}>{label}</Text>
      </View>
      <Text style={{ fontSize: 11.5, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>{count}장</Text>
    </View>
  );
}

export const Tile = React.memo(function Tile({ id, label, badge, size, canDownload, onOpen, selected, action, placeKind, placeName }) {
  const { url, missing } = usePhotoUrl(id, "thumb", canDownload);
  const Frame = onOpen ? TossPressable : View;
  const named = placeName ? `${label}, ${placeName}` : label;
  const unplaced = placeKind === "missing", placeColor = unplaced ? theme.ink : "#FFFFFF";
  return (
    <Frame
      {...(onOpen ? {
        accessibilityLabel: named + (action ?? (selected === undefined ? " 크게 보기" : " 선택")),
        accessibilityState: selected === undefined ? undefined : { selected },
        onPress: () => onOpen(id), scaleTo: 0.97,
      } : { accessible: true, accessibilityRole: "image", accessibilityLabel: named })}
      style={{ width: size, height: size, borderRadius: 6, overflow: "hidden", backgroundColor: theme.line, alignItems: "center", justifyContent: "center" }}
    >
      {url ? <Image source={{ uri: url }} resizeMode="cover" style={{ width: size, height: size }} />
        : missing ? <Icon name="cloud-offline-outline" size={20} color={theme.gray} /> : null}
      {selected !== undefined && <View pointerEvents="none" style={{ ...fill, borderRadius: 6, borderWidth: selected ? 3 : 0,
        borderColor: theme.greenDark, backgroundColor: selected ? "rgba(23,84,76,0.18)" : "transparent" }}>
        <View style={{ position: "absolute", right: 5, top: 5, width: 24, height: 24, borderRadius: 12, alignItems: "center", justifyContent: "center",
          backgroundColor: selected ? theme.greenDark : "rgba(0,0,0,0.26)", borderColor: "#fff", borderWidth: 2 }}>
          {selected && <Icon name="check" size={15} color="#fff" />}
        </View>
      </View>}
      {!!badge && (
        <View pointerEvents="none" style={{ position: "absolute", left: 5, bottom: 5, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
          <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#FFFFFF" }}>{badge}</Text>
        </View>
      )}
      {!!placeKind && (
        <View pointerEvents="none" style={{ position: "absolute", left: 5, bottom: 5, maxWidth: size - 10, flexDirection: "row", alignItems: "center", gap: 3,
          backgroundColor: unplaced ? theme.gold : "rgba(0,0,0,0.55)", borderRadius: 6, paddingHorizontal: 5, paddingVertical: 2 }}>
          <Icon name="map-pin" size={10} color={placeColor} />
          <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 10.5, fontWeight: "700", color: placeColor }}>{placeName}</Text>
        </View>
      )}
    </Frame>
  );
});

export function Page({ id, label, width, height, canDownload }) {
  const thumb = usePhotoUrl(id, "thumb", canDownload);
  const full = usePhotoUrl(id, "full", canDownload);
  return (
    <View style={{ width, height, alignItems: "center", justifyContent: "center" }}>
      {!!thumb.url && <Image source={{ uri: thumb.url }} resizeMode="contain" style={fill} />}
      {!!full.url && <Image accessibilityLabel={label} source={{ uri: full.url }} resizeMode="contain" style={fill} />}
      {!full.url && !full.missing && <ActivityIndicator color="#FFFFFF" />}
      {!full.url && full.missing && (
        <Text style={{ color: "#FFFFFF", fontSize: 13, fontWeight: "600", textAlign: "center", lineHeight: 20, backgroundColor: "rgba(0,0,0,0.6)", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 }}>
          아직 사진을 가져오지 못했어요.{"\n"}올린 기기에서 앱을 열어 두면 곧 보여요.
        </Text>
      )}
    </View>
  );
}

export function RoundButton({ label, icon, onPress, disabled, style }) {
  return (
    <TossPressable accessibilityLabel={label} onPress={onPress} disabled={disabled} hoverBg="rgba(255,255,255,0.22)" scaleTo={0.92}
      style={[{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)", opacity: disabled ? 0.3 : 1 }, style]}>
      <Icon name={icon} size={20} color="#FFFFFF" />
    </TossPressable>
  );
}

function ChipRow({ values, selected, labelOf, hintOf, onPick, prevLabel = "이전 항목", nextLabel = "다음 항목" }) {
  return (
    <CategoryStrip gap={7} prevLabel={prevLabel} nextLabel={nextLabel} arrowColor="#FFFFFF" arrowHoverBg="rgba(255,255,255,0.18)">
      {values.map((value) => (
        <TossPressable key={value} accessibilityLabel={hintOf(value)} accessibilityState={{ selected: value === selected }} onPress={() => onPick(value)}
          style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 99, backgroundColor: value === selected ? theme.green : "rgba(255,255,255,0.16)" }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>{labelOf(value)}</Text>
        </TossPressable>
      ))}
    </CategoryStrip>
  );
}

// 닫힌 동안에는 보여 줄 사진이 없으므로 뷰어를 만들지 않는다.
function Viewer(props) {
  return props.photos.length ? <ViewerBody {...props} /> : null;
}

function ViewerBody({ visible, trip, photos, placeStates, startId, canDownload, onClose, onChange, onRemove }) {
  const { width, height } = useWindowDimensions();
  const list = useRef(null);
  const startIndex = Math.max(0, photos.findIndex((p) => p.id === startId));
  const [index, setIndex] = useState(startIndex);
  const [panel, setPanel] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const pendingRef = useRef(startIndex > 0 ? startIndex : null);
  const userActiveRef = useRef(false);
  const prevStartIdRef = useRef(startId);
  const at = Math.min(index, photos.length - 1);
  const atRef = useRef(at);
  useLayoutEffect(() => { atRef.current = at; }, [at]);
  const photo = photos[at];

  const jumpTo = useCallback((target) => {
    if (!width || target < 0 || target >= photos.length) return;
    const x = target * width;
    const node = list.current?.getScrollableNode?.();
    if (WEB && node && typeof node.scrollLeft === "number") {
      node.scrollLeft = x;
    }
    list.current?.scrollTo?.({ x, y: 0, animated: false });
  }, [width, photos.length]);

  useLayoutEffect(() => {
    if (prevStartIdRef.current !== startId) {
      prevStartIdRef.current = startId;
      userActiveRef.current = false;
      pendingRef.current = startIndex > 0 ? startIndex : null;
      setIndex(startIndex);
      setPanel("");
      setMessage("");
    }
  }, [startId, startIndex]);

  // 웹에서 열거나 창 크기가 바뀔 때 첫 사진(scrollLeft=0)으로 튀지 않도록 페인트 전에 목표 위치로 바로 맞춘다.
  useLayoutEffect(() => {
    const target = pendingRef.current ?? atRef.current;
    if (target <= 0 || !width) return;
    userActiveRef.current = false;
    pendingRef.current = target;
    jumpTo(target);
    if (!WEB || typeof requestAnimationFrame !== "function") return;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      if (pendingRef.current !== null && !userActiveRef.current) jumpTo(pendingRef.current);
      raf2 = requestAnimationFrame(() => {
        if (pendingRef.current !== null && !userActiveRef.current) jumpTo(pendingRef.current);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      if (raf2) cancelAnimationFrame(raf2);
    };
  }, [width, startId, jumpTo]);

  const markUserScroll = useCallback(() => {
    userActiveRef.current = true;
    pendingRef.current = null;
  }, []);

  const go = useCallback((next) => {
    if (next < 0 || next >= photos.length) return;
    userActiveRef.current = true;
    pendingRef.current = null;
    setPanel("");
    setMessage("");
    list.current?.scrollTo?.({ x: next * width, y: 0, animated: !reducedMotion() });
  }, [photos.length, width]);

  useEffect(() => {
    if (!WEB || !visible || panel === "place") return;
    const onKey = (event) => {
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      go(at + step);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, at, panel, go]);
  const startDate = useMemo(() => albumStart(trip), [trip]);
  const day = photoDay(trip, photo, startDate), owner = photoOwner(photo);
  const selectedPlace = useMemo(() => assignedPhotoPlace(trip, day, photo.stop), [trip, day, photo.stop]);
  // 직접 고르지 않아도 자동으로 찾은 장소는 타일과 같게 보여 준다. 표시만 하고 저장 파일에는 쓰지 않는다.
  const state = placeStates.get(photo.id);
  const placeLabel = selectedPlace?.name || (state?.kind === "placed" || state?.kind === "guess" ? state.name : "");
  const change = (values) => { setPanel(""); onChange(photo.id, values); };
  const time = String(photo.takenAt || "").slice(11, 16);
  const white = (size, weight = "600") => ({ fontSize: size, fontWeight: weight, color: "#FFFFFF" });
  const showNavArrows = width >= 700 || (WEB && typeof window !== "undefined" && !!window.matchMedia?.("(pointer: fine)").matches);
  const save = async () => {
    setMessage("");
    setSaving(true);
    // 직접 지정한 장소가 먼저다. 일정 시간으로 짐작한 장소는 사실처럼 파일에 남기지 않는다.
    try { await savePhoto(photo.id, `${trip.name}-${at + 1}.jpg`, canDownload, photo.takenAt || photo.savedAt, photo.stop === NO_PLACE ? null : selectedPlace?.p || photo.gps); }
    catch (error) { setMessage(error?.message === "tap-again" ? "사진을 불러왔어요. 저장을 한 번 더 눌러 주세요." : "사진을 저장하지 못했어요. 인터넷 연결을 확인해 주세요."); }
    setSaving(false);
  };
  return (
    <Modal visible={visible} pointerEvents={visible ? "auto" : "none"} transparent animationType={!WEB && reducedMotion() ? "none" : "fade"} onRequestClose={panel ? () => setPanel("") : onClose}>
      <View style={{ flex: 1, backgroundColor: "#0B0D0C" }}>
        <ScrollView
          ref={list}
          horizontal
          pagingEnabled
          scrollEnabled={panel !== "place"}
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: startIndex * width, y: 0 }}
          scrollEventThrottle={16}
          onTouchStart={markUserScroll}
          onScrollBeginDrag={markUserScroll}
          onLayout={() => {
            if (pendingRef.current !== null && !userActiveRef.current) jumpTo(pendingRef.current);
          }}
          onContentSizeChange={() => {
            if (pendingRef.current !== null && !userActiveRef.current) jumpTo(pendingRef.current);
          }}
          onScroll={(e) => {
            const offsetX = e.nativeEvent.contentOffset.x;
            const res = resolveViewerScroll({
              offsetX,
              width,
              count: photos.length,
              pendingIndex: pendingRef.current,
              userActive: userActiveRef.current,
            });
            if (res.ignore) {
              if (pendingRef.current !== null) jumpTo(pendingRef.current);
              return;
            }
            if (res.clearPending) pendingRef.current = null;
            if (res.nextIndex !== index) { setIndex(res.nextIndex); setPanel(""); setMessage(""); }
          }}
          style={{ flex: 1 }}
        >
          {photos.map((item, i) => (
            <View key={item.id} style={{ width, height }}>
              {Math.abs(i - at) <= 1 ? (
                <Page id={item.id} label={`사진 ${i + 1}`} width={width} height={height} canDownload={canDownload} />
              ) : null}
            </View>
          ))}
        </ScrollView>
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <RoundButton label="사진 닫기" icon="x" onPress={onClose} style={{ backgroundColor: "rgba(0,0,0,0.45)" }} />
          <Text style={{ ...white(14, "700"), fontVariant: ["tabular-nums"], backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, overflow: "hidden" }}>{at + 1} / {photos.length}</Text>
          <View style={{ width: 44 }} />
        </View>
        {panel !== "place" && showNavArrows && photos.length > 1 && <>
          <RoundButton label="이전 사진" icon="chevron-left" disabled={at === 0} onPress={() => go(at - 1)} style={{ position: "absolute", left: 16, top: height / 2 - 22 }} />
          <RoundButton label="다음 사진" icon="chevron-right" disabled={at === photos.length - 1} onPress={() => go(at + 1)} style={{ position: "absolute", right: 16, top: height / 2 - 22 }} />
        </>}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 560, gap: 12 }}>
            {!!message && <PageIn trigger={message}><Text accessibilityRole="alert" style={white(13)}>{message}</Text></PageIn>}
            {panel === "place" ? <PhotoPlacePicker bottom key={photo.id} trip={trip} photo={photo} day={day}
              onCancel={() => setPanel("")} onPick={stop => change({ stop })} /> :
            panel === "delete" ? <PageIn trigger="delete" style={{ gap: 12 }}>
              <Text style={{ ...white(14), lineHeight: 21 }}>이 사진을 지울까요? 함께 쓰는 기기의 사진첩에서도 사라져요.</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TossButton title="취소" onPress={() => setPanel("")} style={{ flex: 1 }} />
                <TossButton danger title="삭제하기" onPress={() => { setPanel(""); onRemove([photo.id]); }} style={{ flex: 1 }} />
              </View>
            </PageIn> : <>
              {panel === "info" && <PageIn trigger="info" style={{ gap: 12 }}>
                <ChipRow prevLabel="이전 사람" nextLabel="다음 사람" values={PHOTO_OWNERS} selected={owner} labelOf={(value) => value} hintOf={(value) => value + " 사진으로 바꾸기"} onPick={(value) => change({ owner: value })} />
                <ChipRow prevLabel="이전 날짜" nextLabel="다음 날짜" values={[...trip.days.map((_, i) => i + 1), 0]} selected={day} labelOf={(value) => dayLabel(trip, value, startDate)} hintOf={(value) => dayLabel(trip, value, startDate) + "로 옮기기"}
                  onPick={(value) => value === day ? setPanel("") : change({ day: value })} />
              </PageIn>}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TossPressable
                  accessibilityLabel={placeLabel ? `장소 변경 (현재 ${placeLabel})` : "장소 지정"}
                  onPress={() => setPanel("place")}
                  hoverBg="rgba(255,255,255,0.22)"
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    minHeight: 40,
                    maxWidth: "100%",
                    paddingHorizontal: 13,
                    borderRadius: 99,
                    backgroundColor: placeLabel ? "rgba(156,222,202,0.22)" : "rgba(255,255,255,0.14)",
                    borderWidth: 1,
                    borderColor: placeLabel ? "rgba(156,222,202,0.55)" : "rgba(255,255,255,0.24)",
                  }}
                >
                  <Icon name="map-pin" size={16} color="#FFFFFF" />
                  <Text numberOfLines={1} style={{ ...white(13.5, "700"), flexShrink: 1 }}>
                    {placeLabel || "장소 지정"}
                  </Text>
                  {!!placeLabel && (
                    <Text style={{ fontSize: 11.5, fontWeight: "700", color: "rgba(255,255,255,0.8)" }}>변경</Text>
                  )}
                </TossPressable>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TossPressable accessibilityLabel="사진 주인, 날짜 바꾸기" accessibilityState={{ expanded: panel === "info" }} onPress={() => setPanel(panel === "info" ? "" : "info")} hoverBg="rgba(255,255,255,0.1)"
                  style={{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingHorizontal: 6 }}>
                  <Icon name="calendar" size={16} color="#FFFFFF" />
                  <Text numberOfLines={1} style={{ ...white(14, "700"), flexShrink: 1 }}>{[owner, dayLabel(trip, day, startDate), time].filter(Boolean).join(" / ")}</Text>
                  <Icon name={panel === "info" ? "chevron-down" : "chevron-up"} size={14} color="#FFFFFF" />
                </TossPressable>
                <RoundButton label="사진 저장" icon="download-outline" disabled={saving} onPress={save} />
                <RoundButton label="사진 삭제" icon="trash-outline" onPress={() => setPanel("delete")} />
              </View>
            </>}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function PhotoBatchActionSheet({ trip, action, selection, canDownload, onAssign, onDay, onRemove, onClose, onDone }) {
  const { width, height } = useWindowDimensions();
  const { chosen = [], day = 0, assigned } = selection || {};
  const startDate = useMemo(() => albumStart(trip), [trip]);
  const panelWidth = Math.min(width - 24, 520);
  const columns = panelWidth >= 420 ? 5 : 3;
  const thumbSize = Math.floor((panelWidth - 28 - GAP * (columns - 1)) / columns);
  const showDelete = action === "delete" && chosen.length > 0;
  const showDays = action === "day" && chosen.length > 0;
  const showPlaces = action === "place" && chosen.length > 0;
  const insets = useWebKeyboardInsets(showPlaces);
  if (!showDelete && !showDays && !showPlaces) return null;
  return (
    <Sheet visible onClose={onClose} onDismiss={onClose} dismissLabel="창 닫기"
      containerStyle={showPlaces && (insets.top || insets.bottom) ? { paddingTop: insets.top, paddingBottom: insets.bottom } : undefined}
      panelStyle={{ width: panelWidth, backgroundColor: theme.surface, borderRadius: 18, padding: 14, gap: 10 }}>
      {showDelete && (
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: theme.ink }}>사진 {chosen.length}장을 삭제할까요?</Text>
            <TossButton small title="취소" onPress={onClose} />
          </View>
          <Text style={{ color: theme.inkSub, fontSize: 14, lineHeight: 21 }}>두 사람의 여행 사진첩에서 삭제돼요. 휴대폰 원본은 그대로 남아요.</Text>
          <ScrollView style={{ maxHeight: Math.min(280, height * 0.42) }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
              {chosen.map((p, i) => (
                <Tile key={p.id} id={p.id} label={`삭제할 사진 ${i + 1}`} size={thumbSize} badge="" canDownload={canDownload} />
              ))}
            </View>
          </ScrollView>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TossButton small title="돌아가기" onPress={onClose} style={{ flex: 1 }} />
            <TossButton small danger title={`${chosen.length}장 삭제하기`} style={{ flex: 1.3 }}
              onPress={() => { onRemove(chosen.map(p => p.id)); onDone(); }} />
          </View>
        </View>
      )}
      {showDays && (
        <View style={{ gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: theme.ink }}>사진 {chosen.length}장 날짜 변경</Text>
            <TossButton small title="취소" onPress={onClose} />
          </View>
          <ScrollView style={{ maxHeight: height * 0.56 }}>
            {[...trip.days.map((_, i) => i + 1), 0, undefined].map(value => {
              const title = value === undefined ? "자동으로 분류" : dayLabel(trip, value, startDate);
              const active = assigned === value;
              return <TossPressable key={value ?? "auto"} accessibilityLabel={title} accessibilityState={{ selected: active }}
                onPress={() => { if (!active) onDay(chosen.map(p => p.id), value, title); onDone(); }}
                style={{ flexDirection: "row", alignItems: "center", minHeight: 50, paddingHorizontal: 12, borderRadius: 10,
                  backgroundColor: active ? theme.greenSoft : theme.surface }}>
                <Text style={{ flex: 1, fontSize: 15, fontWeight: "600", color: theme.ink }}>{title}</Text>
                {active && <Icon name="check-circle" size={20} color={theme.greenDark} />}
              </TossPressable>;
            })}
          </ScrollView>
        </View>
      )}
      {showPlaces && (
        <PhotoPlacePicker trip={trip} photo={chosen[0]} batch={chosen} day={day}
          onCancel={onClose} onPick={(stop, name) => { onAssign(chosen.map(p => p.id), stop, name); onDone(); }} />
      )}
    </Sheet>
  );
}

const EMPTY_SET = new Set();
const NO_STATES = new Map();

export default function PhotoAlbum({
  trip,
  owner,
  view,
  mode = "모아보기",
  batch = false,
  batchEnded = false,
  selectedIds = EMPTY_SET,
  selection,
  batchAction = "",
  onTogglePhoto,
  onToggleGroup,
  onStartBatch,
  onCloseBatchAction,
  onBatchDone,
  canDownload,
  onChange,
  onRemove,
  onAssign,
  onDay,
}) {
  const [width, widthBox] = useBoxWidth();
  // 보는 도중 날짜를 옮겨도 넘기던 순서가 바뀌지 않게, 열 때의 순서를 기억한다.
  const [viewing, setViewing] = useState(null);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const groups = useMemo(() => albumGroups(trip, owner, view), [trip, owner, view]);
  const selecting = batch && groups.length > 0;
  // 경로에서 고를 사진이 없어지면 선택을 끝낸다. 남겨 두면 날짜를 되돌릴 때 저절로 다시 켜진다.
  useEffect(() => { if (batchEnded) onBatchDone?.(); }, [batchEnded, onBatchDone]);
  // 보는 도중 주인을 바꿔 지금 목록에서 빠져도 보던 사진은 그대로 둔다.
  const byId = useMemo(() => new Map(tripPhotos(trip).map((p) => [p.id, p])), [trip]);
  const shown = viewing ? viewing.order.map((id) => byId.get(id)).filter(Boolean) : [];
  const needsPlaces = mode === "모아보기" || !!viewing;
  const placeStates = useMemo(() => needsPlaces ? photoPlaceStates(trip) : NO_STATES, [trip, needsPlaces]);
  const columns = width >= 700 ? 5 : width >= 520 ? 4 : 3;
  const size = Math.floor((width - GAP * (columns - 1)) / columns);
  const currentOrder = useRef([]);
  const displayOrder = useMemo(() => (
    owner === ALL_PHOTOS
      ? groups.flatMap(g => g.periods.flatMap(p => ownerSections(p.photos).flatMap(s => s.photos.map(x => x.id))))
      : groups.flatMap(g => g.photos.map(p => p.id))
  ), [groups, owner]);
  React.useLayoutEffect(() => { currentOrder.current = displayOrder; }, [displayOrder]);
  const open = React.useCallback(id => setViewing({ id, order: currentOrder.current }), []);
  const onTilePress = selecting ? onTogglePhoto : open;

  const empty = (
    <View style={{ ...cardShadow, backgroundColor: theme.surface, borderRadius: 15, alignItems: "center", paddingVertical: 42, paddingHorizontal: 18, gap: 10 }}>
      <Icon name="images-outline" size={30} color={theme.gray} />
      <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>{view !== "all" ? `${view}일차 사진이 아직 없어요` : owner === ALL_PHOTOS ? "아직 여행 사진이 없어요" : `아직 ${owner} 사진이 없어요`}</Text>
      <Text style={{ fontSize: 13, fontWeight: "500", color: theme.gray, textAlign: "center", lineHeight: 20 }}>{view !== "all" ? `지금 추가하면 ${view}일차에 바로 담겨요.` : "여러 장을 고르면 촬영 날짜에 따라 일차별로 나뉘어요."}</Text>
    </View>
  );
  // 웹의 onLayout은 처음 붙을 때만 연결되므로, 빈 화면일 때도 같은 바깥 틀에서 폭을 잰다.
  return (
    <View {...widthBox} style={{ gap: 20 }}>
      {!groups.length && empty}
      {!!notice && !selecting && <Text accessibilityRole="alert" style={{ color: theme.greenDark, fontWeight: "700" }}>{notice}</Text>}
      {selecting && !!batchAction && (
        <PhotoBatchActionSheet
          trip={trip}
          action={batchAction}
          selection={selection}
          canDownload={canDownload}
          onClose={() => onCloseBatchAction?.()}
          onDone={() => onBatchDone?.()}
          onDay={(ids, day, title) => {
            onDay(ids, day, ids.length === groups.reduce((n, g) => n + g.photos.length, 0));
            setNotice(`사진 ${ids.length}장 (${title})`);
          }}
          onRemove={ids => {
            onRemove(ids);
            setNotice(`사진 ${ids.length}장을 삭제했어요.`);
          }}
          onAssign={(ids, stop, name) => {
            onAssign(ids, stop);
            setNotice(`사진 ${ids.length}장 (${name})`);
          }}
        />
      )}
      {width > 0 && groups.length > 0 && <PageIn trigger={mode + owner + view} skipFirst style={{ gap: 24 }}>
      {mode === "경로" && <PhotoRoute {...{ trip, owner, view, width, canDownload, onChange, selecting, selectedIds, onTogglePhoto, onToggleGroup, onStartBatch }} onExpand={(id, order) => setViewing({ id, order })} />}
      {mode === "모아보기" && groups.map((group) => {
        const groupAll = selecting && group.photos.every(p => selectedIds.has(p.id));
        return (
          <View key={group.key} style={{ gap: 12 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 2, minHeight: 28 }}>
              <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>{group.label}</Text>
              {selecting ? (
                <TossPressable
                  accessibilityLabel={`${group.label} 전체 ${groupAll ? "해제" : "선택"}`}
                  onPress={() => onToggleGroup?.(group.photos.map(p => p.id), groupAll)}
                  hoverBg={theme.greenSoft}
                  style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, borderRadius: 8 }}
                >
                  <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.greenDark }}>{groupAll ? "전체 해제" : "전체 선택"}</Text>
                </TossPressable>
              ) : (
                <Text style={{ fontSize: 12.5, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>{group.photos.length}장</Text>
              )}
            </View>
            {group.periods.map(period => {
              const periodAll = selecting && period.photos.every(p => selectedIds.has(p.id));
              const splits = owner === ALL_PHOTOS ? ownerSections(period.photos) : null;
              return <View key={period.key} style={{ gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: "600", color: theme.greenDark, fontVariant: ["tabular-nums"] }}>{period.label}</Text>
                  {selecting && group.periods.length > 1 && (
                    <TossPressable
                      accessibilityLabel={`${group.label} ${period.label} ${period.photos.length}장 ${periodAll ? "해제" : "선택"}`}
                      onPress={() => onToggleGroup?.(period.photos.map(p => p.id), periodAll)}
                      hoverBg={theme.greenSoft}
                      style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, borderRadius: 8 }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>{period.photos.length}장 {periodAll ? "해제" : "선택"}</Text>
                    </TossPressable>
                  )}
                </View>
                {splits ? splits.map(section => {
                  const secAll = selecting && section.photos.every(p => selectedIds.has(p.id));
                  return (
                    <View key={section.owner || "none"} style={{ gap: 6 }}>
                      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                        <OwnerHeader owner={section.owner} label={section.label} count={section.photos.length} />
                        {selecting && splits.length > 1 && (
                          <TossPressable
                            accessibilityLabel={`${group.label} ${period.label} ${section.label} ${section.photos.length}장 ${secAll ? "해제" : "선택"}`}
                            onPress={() => onToggleGroup?.(section.photos.map(p => p.id), secAll)}
                            hoverBg={theme.greenSoft}
                            style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 8, borderRadius: 8 }}
                          >
                            <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>{section.photos.length}장 {secAll ? "해제" : "선택"}</Text>
                          </TossPressable>
                        )}
                      </View>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
                        {section.photos.map((photo, i) => (
                          <Tile
                            key={photo.id}
                            id={photo.id}
                            label={`${group.label} ${period.label} ${section.label} 사진 ${i + 1}`}
                            badge=""
                            placeKind={placeStates.get(photo.id)?.kind}
                            placeName={placeStates.get(photo.id)?.name}
                            size={size}
                            canDownload={canDownload}
                            selected={selecting ? selectedIds.has(photo.id) : undefined}
                            onOpen={onTilePress}
                          />
                        ))}
                      </View>
                    </View>
                  );
                }) : (
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
                    {period.photos.map((photo, i) => (
                      <Tile
                        key={photo.id}
                        id={photo.id}
                        label={`${group.label} ${period.label} 사진 ${i + 1}`}
                        badge=""
                        placeKind={placeStates.get(photo.id)?.kind}
                        placeName={placeStates.get(photo.id)?.name}
                        size={size}
                        canDownload={canDownload}
                        selected={selecting ? selectedIds.has(photo.id) : undefined}
                        onOpen={onTilePress}
                      />
                    ))}
                  </View>
                )}
              </View>;
            })}
          </View>
        );
      })}
      </PageIn>}
      {(WEB || shown.length > 0) && <KeepWhileClosing visible={shown.length > 0}><Viewer visible={shown.length > 0} trip={trip} photos={shown} placeStates={placeStates} startId={viewing?.id} canDownload={canDownload} onClose={() => setViewing(null)} onChange={onChange} onRemove={onRemove} /></KeepWhileClosing>}
    </View>
  );
}
