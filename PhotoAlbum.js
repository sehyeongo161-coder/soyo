import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, Modal, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { theme, cardShadow, TossPressable, TossButton, AppIcon as Icon } from "./ui";
import { loadPhoto, savePhoto, waitForPhoto } from "./photoStore";
const { PHOTO_OWNERS, ALL_PHOTOS, tripPhotos, photoOwner, groupPhotos, photoDay, dayLabel } = require("./photos");

const GAP = 3;
const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

// 다른 기기가 올리는 중이면 파일 도착 알림을 받고, 연결 오류 때만 다시 시도한다.
export function usePhotoUrl(id, kind, canDownload) {
  const [loaded, setLoaded] = useState({ id: "", kind: "", canDownload: false, url: "", missing: false });
  const canDownloadRef = useRef(canDownload);
  const prevCanDownloadRef = useRef(canDownload);
  const triggerRef = useRef(null);

  useEffect(() => {
    canDownloadRef.current = canDownload;
    if (prevCanDownloadRef.current === canDownload) return;
    prevCanDownloadRef.current = canDownload;
    triggerRef.current?.(canDownload);
  }, [canDownload]);

  useEffect(() => {
    let alive = true, url = "", timer, unsubscribe, wait = 2000, loading = false;
    const stopWait = () => {
      const fn = unsubscribe;
      unsubscribe = null;
      fn?.();
      clearTimeout(timer);
      timer = undefined;
    };
    const show = blob => {
      if (!alive || url) return;
      url = URL.createObjectURL(blob);
      stopWait();
      setLoaded({ id, kind, canDownload: canDownloadRef.current, url, missing: false });
    };
    const retry = () => {
      if (!alive || url) return;
      stopWait();
      if (!canDownloadRef.current) return;
      timer = setTimeout(load, wait);
      wait = Math.min(wait * 2, 300000);
    };
    const load = async () => {
      if (!alive || url || loading) return;
      loading = true;
      const allowDownload = canDownloadRef.current;
      try {
        const blob = await loadPhoto(id, kind, allowDownload);
        loading = false;
        if (!alive || url) return;
        if (blob) return show(blob);
        if (!allowDownload && canDownloadRef.current) {
          load();
          return;
        }
        setLoaded({ id, kind, canDownload: canDownloadRef.current, url: "", missing: true });
        if (canDownloadRef.current) {
          let syncDone = false;
          const onReady = nextBlob => { syncDone = true; show(nextBlob); };
          const onError = () => { syncDone = true; retry(); };
          const unsub = waitForPhoto(id, kind, onReady, onError);
          if (!alive || url || syncDone || !canDownloadRef.current) {
            unsub?.();
          } else {
            unsubscribe = unsub;
            // 오래된 누락 파일마다 구독을 계속 유지하지 않는다.
            timer = setTimeout(retry, 60000);
          }
        }
      } catch {
        loading = false;
        if (!alive || url) return;
        if (!allowDownload && canDownloadRef.current) {
          load();
          return;
        }
        setLoaded({ id, kind, canDownload: canDownloadRef.current, url: "", missing: true });
        retry();
      }
    };
    triggerRef.current = nextCanDownload => {
      if (!alive || url) return;
      if (nextCanDownload) {
        stopWait();
        wait = 2000;
        load();
      } else {
        stopWait();
        if (!loading) setLoaded({ id, kind, canDownload: false, url: "", missing: true });
      }
    };
    load();
    return () => {
      alive = false;
      triggerRef.current = null;
      stopWait();
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, kind]);

  const valid = loaded.id === id && loaded.kind === kind && (!!loaded.url || loaded.canDownload === canDownload);
  return valid ? { id: loaded.id, url: loaded.url, missing: loaded.missing } : { id, url: "", missing: false };
}

const Tile = React.memo(function Tile({ id, label, badge, size, canDownload, onOpen }) {
  const { url, missing } = usePhotoUrl(id, "thumb", canDownload);
  return (
    <TossPressable
      accessibilityLabel={label + " 크게 보기"}
      onPress={() => onOpen(id)}
      scaleTo={0.97}
      style={{ width: size, height: size, borderRadius: 6, overflow: "hidden", backgroundColor: theme.line, alignItems: "center", justifyContent: "center" }}
    >
      {url ? <Image source={{ uri: url }} resizeMode="cover" style={{ width: size, height: size }} />
        : missing ? <Icon name="cloud-offline-outline" size={20} color={theme.gray} /> : null}
      {!!badge && (
        <View pointerEvents="none" style={{ position: "absolute", left: 5, bottom: 5, backgroundColor: "rgba(0,0,0,0.55)", borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
          <Text style={{ fontSize: 10.5, fontWeight: "700", color: "#FFFFFF" }}>{badge}</Text>
        </View>
      )}
    </TossPressable>
  );
});

function Page({ id, label, width, height, canDownload }) {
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

function RoundButton({ label, icon, onPress, disabled, style }) {
  return (
    <TossPressable accessibilityLabel={label} onPress={onPress} disabled={disabled} hoverBg="rgba(255,255,255,0.22)" scaleTo={0.92}
      style={[{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(255,255,255,0.12)", opacity: disabled ? 0.3 : 1 }, style]}>
      <Icon name={icon} size={20} color="#FFFFFF" />
    </TossPressable>
  );
}

function ChipRow({ values, selected, labelOf, hintOf, onPick }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
      {values.map((value) => (
        <TossPressable key={value} accessibilityLabel={hintOf(value)} accessibilityState={{ selected: value === selected }} onPress={() => onPick(value)}
          style={{ minHeight: 40, justifyContent: "center", paddingHorizontal: 14, borderRadius: 99, backgroundColor: value === selected ? theme.green : "rgba(255,255,255,0.16)" }}>
          <Text style={{ fontSize: 13, fontWeight: "700", color: "#FFFFFF" }}>{labelOf(value)}</Text>
        </TossPressable>
      ))}
    </ScrollView>
  );
}

function Viewer({ trip, photos, startId, canDownload, onClose, onChange, onRemove }) {
  const { width, height } = useWindowDimensions();
  const list = useRef(null);
  const [index, setIndex] = useState(() => Math.max(0, photos.findIndex((p) => p.id === startId)));
  const [panel, setPanel] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const at = Math.min(index, photos.length - 1);
  const photo = photos[at];
  const go = (next) => {
    if (next >= 0 && next < photos.length) list.current?.scrollToOffset({ offset: next * width, animated: true });
  };
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const onKey = (event) => {
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      if (at + step >= 0 && at + step < photos.length) list.current?.scrollToOffset({ offset: (at + step) * width, animated: true });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [at, photos.length, width]);
  const day = photoDay(trip, photo), owner = photoOwner(photo);
  const change = (values) => { setPanel(""); onChange(photo.id, values); };
  const time = String(photo.takenAt || "").slice(11, 16);
  const white = (size, weight = "600") => ({ fontSize: size, fontWeight: weight, color: "#FFFFFF" });
  const save = async () => {
    setMessage("");
    setSaving(true);
    try { await savePhoto(photo.id, `${trip.name}-${at + 1}.jpg`, canDownload, photo.takenAt || photo.savedAt); }
    catch (error) { setMessage(error?.message === "tap-again" ? "사진을 불러왔어요. 저장을 한 번 더 눌러 주세요." : "사진을 저장하지 못했어요. 인터넷 연결을 확인해 주세요."); }
    setSaving(false);
  };
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#0B0D0C" }}>
        <FlatList
          key={width}
          ref={list}
          data={photos}
          keyExtractor={(p) => p.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={at}
          initialNumToRender={1}
          windowSize={3}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          scrollEventThrottle={16}
          onScroll={(e) => {
            const next = Math.round(e.nativeEvent.contentOffset.x / width);
            if (next !== index && next >= 0 && next < photos.length) { setIndex(next); setPanel(""); setMessage(""); }
          }}
          renderItem={({ item, index: i }) => <Page id={item.id} label={`사진 ${i + 1}`} width={width} height={height} canDownload={canDownload} />}
          style={{ flex: 1 }}
        />
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, padding: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <RoundButton label="사진 닫기" icon="x" onPress={onClose} style={{ backgroundColor: "rgba(0,0,0,0.45)" }} />
          <Text style={{ ...white(14, "700"), fontVariant: ["tabular-nums"], backgroundColor: "rgba(0,0,0,0.45)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, overflow: "hidden" }}>{at + 1} / {photos.length}</Text>
          <View style={{ width: 44 }} />
        </View>
        {width >= 700 && photos.length > 1 && <>
          <RoundButton label="이전 사진" icon="chevron-left" disabled={at === 0} onPress={() => go(at - 1)} style={{ position: "absolute", left: 16, top: height / 2 - 22 }} />
          <RoundButton label="다음 사진" icon="chevron-right" disabled={at === photos.length - 1} onPress={() => go(at + 1)} style={{ position: "absolute", right: 16, top: height / 2 - 22 }} />
        </>}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 560, gap: 12 }}>
            {!!message && <Text accessibilityRole="alert" style={white(13)}>{message}</Text>}
            {panel === "delete" ? <>
              <Text style={{ ...white(14), lineHeight: 21 }}>이 사진을 지울까요? 함께 쓰는 기기의 사진첩에서도 사라져요.</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <TossButton title="취소" onPress={() => setPanel("")} style={{ flex: 1 }} />
                <TossButton danger title="삭제하기" onPress={() => { setPanel(""); onRemove(photo.id); }} style={{ flex: 1 }} />
              </View>
            </> : <>
              {panel === "info" && <>
                <ChipRow values={PHOTO_OWNERS} selected={owner} labelOf={(value) => value} hintOf={(value) => value + " 사진으로 바꾸기"} onPick={(value) => change({ owner: value })} />
                <ChipRow values={[...trip.days.map((_, i) => i + 1), 0]} selected={day} labelOf={(value) => dayLabel(trip, value)} hintOf={(value) => dayLabel(trip, value) + "로 옮기기"}
                  onPick={(value) => value === day ? setPanel("") : change({ day: value })} />
              </>}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TossPressable accessibilityLabel="사진 주인과 날짜 바꾸기" accessibilityState={{ expanded: panel === "info" }} onPress={() => setPanel(panel === "info" ? "" : "info")} hoverBg="rgba(255,255,255,0.1)"
                  style={{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingHorizontal: 6 }}>
                  <Icon name="calendar" size={16} color="#FFFFFF" />
                  <Text numberOfLines={1} style={{ ...white(14, "700"), flexShrink: 1 }}>{[owner, dayLabel(trip, day), time].filter(Boolean).join(" · ")}</Text>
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

export default function PhotoAlbum({ trip, owner, view, canDownload, onChange, onRemove }) {
  const [width, setWidth] = useState(0);
  // 보는 도중 날짜를 옮겨도 넘기던 순서가 바뀌지 않게, 열 때의 순서를 기억한다.
  const [viewing, setViewing] = useState(null);
  const groups = useMemo(() => groupPhotos(trip, owner, view), [trip, owner, view]);
  // 보는 도중 주인을 바꿔 지금 목록에서 빠져도 보던 사진은 그대로 둔다.
  const byId = useMemo(() => new Map(tripPhotos(trip).map((p) => [p.id, p])), [trip]);
  const shown = viewing ? viewing.order.map((id) => byId.get(id)).filter(Boolean) : [];
  const columns = width >= 700 ? 5 : width >= 520 ? 4 : 3;
  const size = Math.floor((width - GAP * (columns - 1)) / columns);
  const open = (id) => setViewing({ id, order: groups.flatMap((g) => g.photos.map((p) => p.id)) });

  const empty = (
    <View style={{ ...cardShadow, backgroundColor: theme.surface, borderRadius: 15, alignItems: "center", paddingVertical: 42, paddingHorizontal: 18, gap: 10 }}>
      <Icon name="images-outline" size={30} color={theme.gray} />
      <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>{view !== "all" ? `${view}일차 사진이 아직 없어요` : owner === ALL_PHOTOS ? "아직 여행 사진이 없어요" : `아직 ${owner} 사진이 없어요`}</Text>
      <Text style={{ fontSize: 13, fontWeight: "500", color: theme.gray, textAlign: "center", lineHeight: 20 }}>{view !== "all" ? `지금 추가하면 ${view}일차에 바로 담겨요.` : "여러 장을 고르면 촬영 날짜에 따라 일차별로 나뉘어요."}</Text>
    </View>
  );
  // 웹의 onLayout은 처음 붙을 때만 연결되므로, 빈 화면일 때도 같은 바깥 틀에서 폭을 잰다.
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: 24 }}>
      {!groups.length && empty}
      {width > 0 && groups.map((group) => (
        <View key={group.key} style={{ gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 2 }}>
            <Text style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>{group.label}</Text>
            <Text style={{ fontSize: 12.5, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>{group.photos.length}장</Text>
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
            {group.photos.map((photo, i) => <Tile key={photo.id} id={photo.id} label={`${group.label} 사진 ${i + 1}`} badge={owner === ALL_PHOTOS ? photoOwner(photo) : ""} size={size} canDownload={canDownload} onOpen={open} />)}
          </View>
        </View>
      ))}
      {shown.length > 0 && <Viewer trip={trip} photos={shown} startId={viewing.id} canDownload={canDownload} onClose={() => setViewing(null)} onChange={onChange} onRemove={onRemove} />}
    </View>
  );
}
