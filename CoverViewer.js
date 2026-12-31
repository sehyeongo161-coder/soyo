import React, { useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Modal, Platform, Text, View, useWindowDimensions } from "react-native";
import { theme, TossButton, AppIcon as Icon } from "./ui";
import { Sheet, reducedMotion } from "./motion";
import { Page, RoundButton, Tile } from "./PhotoAlbum";
const { placePhotoIds } = require("./routeStops");
const { groupPhotos } = require("./photos");

const WEB = Platform.OS === "web";
const GAP = 3;
const DIM = "rgba(0,0,0,0.45)";

// 일정 카드의 사진을 크게 본다. photos는 [{ id, ref }]이고 ref는 카드에 저장할 값이다.
export function CoverViewer({ visible, trip, photos, coverId, name, canDownload, keys, busy, onClose, onPick, onUse }) {
  const { width, height } = useWindowDimensions();
  const list = useRef(null);
  const [index, setIndex] = useState(0);
  // 보는 도중 사진첩에서 지워진 사진은 뺀다. 카드 전용 파일은 사진첩에 없는 것이 정상이다.
  const albumIds = useMemo(() => new Set((trip.photos || []).map(p => p?.id)), [trip]);
  const shown = photos.filter(p => p.ref.startsWith("file:") || albumIds.has(p.id));
  const at = Math.max(0, Math.min(index, shown.length - 1));
  const photo = shown[at];
  const go = next => {
    if (next >= 0 && next < shown.length) list.current?.scrollToOffset({ offset: next * width, animated: !reducedMotion() });
  };
  useEffect(() => {
    if (!WEB || !visible || !keys) return;
    const onKey = event => {
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      if (at + step >= 0 && at + step < shown.length) list.current?.scrollToOffset({ offset: (at + step) * width, animated: !reducedMotion() });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, keys, at, shown.length, width]);
  const showNavArrows = width >= 700 || (WEB && typeof window !== "undefined" && !!window.matchMedia?.("(pointer: fine)").matches);
  const pill = { backgroundColor: DIM, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 99, overflow: "hidden" };
  const white = { fontSize: 14, fontWeight: "700", color: "#FFFFFF" };
  return (
    <Modal visible={visible} transparent animationType={!WEB && reducedMotion() ? "none" : "fade"} onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "#0B0D0C" }}>
        <FlatList
          key={width}
          ref={list}
          data={shown}
          keyExtractor={p => p.id}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={shown.length ? at : undefined}
          initialNumToRender={1}
          windowSize={3}
          getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
          scrollEventThrottle={16}
          onScroll={e => {
            const next = Math.round(e.nativeEvent.contentOffset.x / width);
            if (next !== index && next >= 0 && next < shown.length) setIndex(next);
          }}
          renderItem={({ item, index: i }) => <Page id={item.id} label={`${name} 사진 ${i + 1}`} width={width} height={height} canDownload={canDownload} />}
          style={{ flex: 1 }}
        />
        <View pointerEvents="box-none" style={{ position: "absolute", top: 0, left: 0, right: 0, padding: 12, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <RoundButton label="사진 닫기" icon="x" onPress={onClose} style={{ backgroundColor: DIM }} />
          <View pointerEvents="none" style={{ flex: 1, minWidth: 0, alignItems: "center" }}>
            <Text accessibilityRole="header" numberOfLines={1} style={{ ...white, ...pill, maxWidth: "100%" }}>{name}</Text>
          </View>
          <Text style={{ ...white, ...pill, fontVariant: ["tabular-nums"] }}>{shown.length ? at + 1 : 0} / {shown.length}</Text>
        </View>
        {showNavArrows && shown.length > 1 && <>
          <RoundButton label="이전 사진" icon="chevron-left" disabled={at === 0} onPress={() => go(at - 1)} style={{ position: "absolute", left: 16, top: height / 2 - 22 }} />
          <RoundButton label="다음 사진" icon="chevron-right" disabled={at === shown.length - 1} onPress={() => go(at + 1)} style={{ position: "absolute", right: 16, top: height / 2 - 22 }} />
        </>}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 560, gap: 10, alignItems: "center" }}>
            {!!photo && photo.id === coverId && <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Icon name="check-circle" size={16} color="#9CDECA" />
              <Text style={{ fontSize: 13, fontWeight: "700", color: "#9CDECA" }}>카드 사진</Text>
            </View>}
            <View style={{ flexDirection: "row", gap: 8, alignSelf: "stretch" }}>
              <TossButton small title="카드 사진 바꾸기" onPress={onPick} style={{ flex: 1, paddingHorizontal: 6 }} />
              {!!photo && photo.id !== coverId && <TossButton small solid disabled={busy} title="이 사진을 카드에 쓰기" onPress={() => onUse(photo.ref)} style={{ flex: 1.3, paddingHorizontal: 6 }} />}
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// 카드 사진을 고른다. 사진이 많아도 보이는 줄만 만들도록 줄 단위 FlatList로 그린다.
export function CoverPicker({ visible, trip, day, item, name, coverId, custom, canDownload, busy, late, error, onClose, onChoose, onGallery }) {
  const { width, height } = useWindowDimensions();
  const panelWidth = Math.min(width - 24, 520);
  const columns = panelWidth >= 420 ? 4 : 3;
  const size = Math.floor((panelWidth - 28 - GAP * (columns - 1)) / columns);
  const sections = useMemo(() => {
    const all = groupPhotos(trip).flatMap(g => g.photos.map(p => p.id));
    const here = placePhotoIds(trip, day, item), mine = new Set(here);
    return [["이 장소 사진", here], ["다른 여행 사진", all.filter(id => !mine.has(id))]].filter(([, ids]) => ids.length);
  }, [trip, day, item]);
  const rows = useMemo(() => sections.flatMap(([title, ids]) => [
    { key: title, title },
    ...Array.from({ length: Math.ceil(ids.length / columns) }, (_, i) => ({ key: title + i, title, start: i * columns, ids: ids.slice(i * columns, (i + 1) * columns) })),
  ]), [sections, columns]);
  const choose = useRef(onChoose);
  useEffect(() => { choose.current = onChoose; }, [onChoose]);
  const [pick] = useState(() => id => choose.current(id));
  const listHeight = Math.min(Math.floor(height * 0.5), rows.reduce((sum, row) => sum + (row.ids ? size + GAP : 34), 0));
  const inAlbum = sections.some(([, ids]) => ids.includes(coverId));
  const note = { fontSize: 13, lineHeight: 19, color: theme.inkSub };
  return (
    <Sheet visible={visible} onClose={onClose} onDismiss={onClose} dismissLabel="창 닫기"
      panelStyle={{ width: panelWidth, backgroundColor: theme.surface, borderRadius: 18, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text accessibilityRole="header" style={{ fontSize: 17, fontWeight: "700", color: theme.ink }}>카드 사진 고르기</Text>
          <Text numberOfLines={1} style={note}>{name}</Text>
        </View>
        <TossButton small title="닫기" onPress={onClose} />
      </View>
      {!!coverId && !inAlbum && <Text style={note}>지금은 갤러리에서 고른 사진을 쓰고 있어요.</Text>}
      {!rows.length ? <Text style={note}>사진첩에 아직 사진이 없어요.</Text> : <FlatList
        data={rows}
        keyExtractor={row => row.key}
        style={{ height: listHeight, flexGrow: 0 }}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        extraData={coverId}
        renderItem={({ item: row }) => !row.ids
          ? <Text accessibilityRole="header" style={{ height: 34, paddingTop: 8, fontSize: 13, fontWeight: "700", color: theme.greenDark }}>{row.title}</Text>
          : <View style={{ flexDirection: "row", gap: GAP, marginBottom: GAP }}>
            {row.ids.map((id, i) => <Tile key={id} id={id} label={`${row.title} ${row.start + i + 1}`} action=" 카드 사진으로 고르기" badge="" size={size}
              canDownload={canDownload} selected={id === coverId ? true : undefined} onOpen={pick} />)}
          </View>}
      />}
      {late && !busy && <Text accessibilityRole="alert" style={note}>아직 사진을 기다리고 있어요. iCloud 원본은 시간이 더 걸릴 수 있어요.</Text>}
      {!!error && <Text accessibilityRole="alert" style={{ ...note, color: theme.danger }}>{error}</Text>}
      <View style={{ flexDirection: "row", gap: 8 }}>
        {custom && <TossButton small title="자동으로 고르기" disabled={busy} onPress={() => onChoose("")} style={{ flex: 1, paddingHorizontal: 6 }} />}
        <TossButton small solid icon="camera" title={busy ? "사진을 담는 중" : "갤러리에서 고르기"} disabled={busy} onPress={onGallery} style={{ flex: 1.2, paddingHorizontal: 6 }} />
      </View>
    </Sheet>
  );
}
