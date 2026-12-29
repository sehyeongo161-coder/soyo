import React, { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, FlatList, Image, Modal, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { theme, outline, cardShadow, CategoryStrip, TossPressable, TossButton, useWebKeyboardInsets, AppIcon as Icon } from "./ui";
import { KeepWhileClosing, PageIn, Sheet, reducedMotion } from "./motion";
import { savePhoto } from "./photoStore";
import { usePhotoUrl } from "./usePhotoUrl";
import PhotoRoute, { PhotoPlacePicker } from "./PhotoRoute";
const { assignedPhotoPlace } = require("./routeStops");
const { PHOTO_OWNERS, ALL_PHOTOS, tripPhotos, photoOwner, albumStart, photoSelection, periodLabel, albumGroups, ownerSections, photoDay, dayLabel } = require("./photos");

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

const Tile = React.memo(function Tile({ id, label, badge, size, canDownload, onOpen, selected }) {
  const { url, missing } = usePhotoUrl(id, "thumb", canDownload);
  const Frame = onOpen ? TossPressable : View;
  return (
    <Frame
      {...(onOpen ? {
        accessibilityLabel: label + (selected === undefined ? " 크게 보기" : " 선택"),
        accessibilityState: selected === undefined ? undefined : { selected },
        onPress: () => onOpen(id), scaleTo: 0.97,
      } : { accessible: true, accessibilityRole: "image", accessibilityLabel: label })}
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
    </Frame>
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

function ViewerBody({ visible, trip, photos, startId, canDownload, onClose, onChange, onRemove }) {
  const { width, height } = useWindowDimensions();
  const list = useRef(null);
  const [index, setIndex] = useState(() => Math.max(0, photos.findIndex((p) => p.id === startId)));
  const [panel, setPanel] = useState("");
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const at = Math.min(index, photos.length - 1);
  const photo = photos[at];
  const go = (next) => {
    if (next >= 0 && next < photos.length) list.current?.scrollToOffset({ offset: next * width, animated: !reducedMotion() });
  };
  useEffect(() => {
    if (!WEB || !visible || panel === "place") return;
    const onKey = (event) => {
      const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (!step) return;
      event.preventDefault();
      if (at + step >= 0 && at + step < photos.length) list.current?.scrollToOffset({ offset: (at + step) * width, animated: !reducedMotion() });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, at, photos.length, width, panel]);
  const startDate = useMemo(() => albumStart(trip), [trip]);
  const day = photoDay(trip, photo, startDate), owner = photoOwner(photo);
  const selectedPlace = panel === "info" && assignedPhotoPlace(trip, day, photo.stop);
  const change = (values) => { setPanel(""); onChange(photo.id, values); };
  const time = String(photo.takenAt || "").slice(11, 16);
  const white = (size, weight = "600") => ({ fontSize: size, fontWeight: weight, color: "#FFFFFF" });
  const showNavArrows = width >= 700 || (WEB && typeof window !== "undefined" && !!window.matchMedia?.("(pointer: fine)").matches);
  const save = async () => {
    setMessage("");
    setSaving(true);
    try { await savePhoto(photo.id, `${trip.name}-${at + 1}.jpg`, canDownload, photo.takenAt || photo.savedAt); }
    catch (error) { setMessage(error?.message === "tap-again" ? "사진을 불러왔어요. 저장을 한 번 더 눌러 주세요." : "사진을 저장하지 못했어요. 인터넷 연결을 확인해 주세요."); }
    setSaving(false);
  };
  return (
    <Modal visible={visible} transparent animationType={!WEB && reducedMotion() ? "none" : "fade"} onRequestClose={panel === "place" ? () => setPanel("info") : onClose}>
      <View style={{ flex: 1, backgroundColor: "#0B0D0C" }}>
        <FlatList
          key={width}
          ref={list}
          data={photos}
          keyExtractor={(p) => p.id}
          horizontal
          pagingEnabled
          scrollEnabled={panel !== "place"}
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
        {panel !== "place" && showNavArrows && photos.length > 1 && <>
          <RoundButton label="이전 사진" icon="chevron-left" disabled={at === 0} onPress={() => go(at - 1)} style={{ position: "absolute", left: 16, top: height / 2 - 22 }} />
          <RoundButton label="다음 사진" icon="chevron-right" disabled={at === photos.length - 1} onPress={() => go(at + 1)} style={{ position: "absolute", right: 16, top: height / 2 - 22 }} />
        </>}
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 560, gap: 12 }}>
            {!!message && <PageIn trigger={message}><Text accessibilityRole="alert" style={white(13)}>{message}</Text></PageIn>}
            {panel === "place" ? <PhotoPlacePicker bottom key={photo.id} trip={trip} photo={photo} day={day}
              onCancel={() => setPanel("info")} onPick={stop => change({ stop })} /> :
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
                {!!selectedPlace && <Text numberOfLines={1} style={white(14)}>{selectedPlace.name}</Text>}
                <TossButton small title="장소 변경" icon="map-pin" onPress={() => setPanel("place")} />
              </PageIn>}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <TossPressable accessibilityLabel="사진 주인·날짜·장소 바꾸기" accessibilityState={{ expanded: panel === "info" }} onPress={() => setPanel(panel === "info" ? "" : "info")} hoverBg="rgba(255,255,255,0.1)"
                  style={{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 12, paddingHorizontal: 6 }}>
                  <Icon name="calendar" size={16} color="#FFFFFF" />
                  <Text numberOfLines={1} style={{ ...white(14, "700"), flexShrink: 1 }}>{[owner, dayLabel(trip, day, startDate), time].filter(Boolean).join(" · ")}</Text>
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

function PhotoSelection({ trip, groups, owner, canDownload, onAssign, onDay, onRemove, onClose }) {
  const { width, height } = useWindowDimensions();
  const [ids, setIds] = useState(() => new Set());
  const [action, setAction] = useState("");
  const deleting = action === "delete";
  const panelWidth = Math.min(width - 24, 540), columns = panelWidth >= 440 ? 5 : 3;
  const size = Math.floor((panelWidth - 28 - GAP * (columns - 1)) / columns);
  const reviewIds = deleting ? ids : null;
  const rows = useMemo(() => groups.flatMap(group => {
    const photos = reviewIds ? group.photos.filter(p => reviewIds.has(p.id)) : group.photos;
    if (!photos.length) return [];
    const result = [{ key: group.key, group }];
    for (const period of group.periods) {
      const subset = reviewIds ? period.photos.filter(p => reviewIds.has(p.id)) : period.photos;
      if (!subset.length) continue;
      const section = reviewIds ? { ...period, label: periodLabel(subset), photos: subset } : period;
      result.push({ key: period.key, group: section, parent: group.label, single: group.periods.length === 1 });
      const splits = owner === ALL_PHOTOS ? ownerSections(subset) : [{ owner, label: "", photos: subset }];
      for (const split of splits) {
        if (owner === ALL_PHOTOS) {
          result.push({
            key: period.key + "/owner:" + (split.owner || "none"),
            group: { label: split.label, photos: split.photos },
            ownerKey: split.owner,
            parent: group.label + " " + section.label,
            ownerRow: true,
            single: splits.length === 1,
          });
        }
        for (let i = 0; i < split.photos.length; i += columns) {
          result.push({
            key: period.key + "/" + (split.owner || "all") + ":" + i,
            group: section,
            ownerLabel: owner === ALL_PHOTOS ? split.label : "",
            parent: group.label,
            start: i,
            photos: split.photos.slice(i, i + columns),
          });
        }
      }
    }
    return result;
  }), [groups, columns, reviewIds, owner]);
  const { chosen, day, assigned } = useMemo(() => photoSelection(groups, ids), [groups, ids]);
  const startDate = useMemo(() => albumStart(trip), [trip]);
  const toggle = React.useCallback((id) => setIds(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  }), []);
  const showPlaces = action === "place" && chosen.length > 0;
  const showDays = action === "day" && chosen.length > 0;
  const insets = useWebKeyboardInsets(showPlaces);
  if (action && !chosen.length) setAction("");
  const back = action ? () => setAction("") : onClose;
  return <Sheet visible onClose={back} onDismiss={back} dismissLabel="이전 화면으로"
    containerStyle={showPlaces && (insets.top || insets.bottom) ? { paddingTop: insets.top, paddingBottom: insets.bottom } : undefined}
    panelStyle={{ width: panelWidth, backgroundColor: theme.surface, borderRadius: 18, padding: 14 }}>
    <View style={{ display: showPlaces || showDays ? "none" : "flex", height: Math.min(660, height * 0.78), gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: theme.ink }}>{deleting ? `사진 ${chosen.length}장을 삭제할까요?` : chosen.length ? `${chosen.length}장 선택` : "사진 선택"}</Text>
        <TossButton small title="취소" onPress={back} />
      </View>
      {deleting && <Text style={{ color: theme.inkSub, fontSize: 14, lineHeight: 21 }}>두 사람의 여행 사진첩에서 삭제돼요. 휴대폰 원본은 그대로 남아요.</Text>}
      <FlatList key={deleting ? "review" : "select"} data={rows} extraData={ids} style={{ flex: 1 }} renderItem={({ item, index }) => {
        const { group, photos, start, parent, single, ownerRow, ownerKey, ownerLabel } = item;
        if (!photos) {
          if (ownerRow) {
            const all = group.photos.every(p => ids.has(p.id));
            const label = group.photos.length + "장" + (all ? " 해제" : " 선택");
            return <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: single || deleting ? 5 : 0 }}>
              <OwnerHeader owner={ownerKey} label={group.label} count={group.photos.length} />
              {!deleting && !single && <TossPressable accessibilityLabel={`${parent} ${group.label} ${label}`} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}
                onPress={() => setIds(prev => {
                  const next = new Set(prev);
                  for (const p of group.photos) { if (all) next.delete(p.id); else next.add(p.id); }
                  return next;
                })}>
                <Text style={{ color: theme.greenDark, fontSize: 12.5, fontWeight: "700" }}>{label}</Text>
              </TossPressable>}
            </View>;
          }
          const marginTop = !parent && index > 0 ? 20 : 0;
          const heading = { color: parent ? theme.greenDark : theme.ink, fontSize: parent ? 13 : 15, fontWeight: "700" };
          if (deleting || single) return <Text accessibilityRole="header" style={{ ...heading, marginTop, paddingVertical: 7 }}>{group.label}</Text>;
          const all = group.photos.every(p => ids.has(p.id));
          const action = (parent ? group.photos.length + "장" : "전체") + (all ? " 해제" : " 선택");
          return <View style={{ marginTop, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Text accessibilityRole="header" style={{ ...heading, flex: 1 }}>{group.label}</Text>
            <TossPressable accessibilityLabel={(parent ? parent + " " : "") + group.label + " " + action} style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}
              onPress={() => setIds(prev => {
                const next = new Set(prev);
                for (const p of group.photos) { if (all) next.delete(p.id); else next.add(p.id); }
                return next;
              })}>
              <Text style={{ color: theme.greenDark, fontSize: 13, fontWeight: "700" }}>{action}</Text>
            </TossPressable>
          </View>;
        }
        return <View style={{ flexDirection: "row", gap: GAP, marginBottom: GAP }}>
          {photos.map((p, i) => <Tile key={p.id} id={p.id} label={[parent, group.label, ownerLabel, `사진 ${start + i + 1}`].filter(Boolean).join(" ")} size={size}
            badge="" canDownload={canDownload}
            selected={deleting ? undefined : ids.has(p.id)} onOpen={deleting ? undefined : toggle} />)}
        </View>;
      }} />
      {deleting ? <View key="confirm" style={{ flexDirection: "row", gap: 8 }}>
        <TossButton small title="다시 선택" onPress={back} style={{ flex: 1 }} />
        <TossButton small danger title={`${chosen.length}장 삭제하기`} style={{ flex: 1.3 }}
          onPress={() => { onRemove(chosen.map(p => p.id)); onClose(); }} />
      </View> : <View key="actions" style={{ flexDirection: "row", gap: 8 }}>
        <TossButton small danger disabled={!chosen.length} title="삭제" style={{ flex: 1, paddingHorizontal: 4 }} onPress={() => setAction("delete")} />
        <TossButton small disabled={!chosen.length} title="날짜 변경" style={{ flex: 1.4, paddingHorizontal: 4 }} onPress={() => setAction("day")} />
        <TossButton small solid disabled={!chosen.length} title="장소 지정" style={{ flex: 1.4, paddingHorizontal: 4 }} onPress={() => setAction("place")} />
      </View>}
    </View>
    {showDays && <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ flex: 1, fontSize: 17, fontWeight: "700", color: theme.ink }}>사진 {chosen.length}장 날짜 변경</Text>
        <TossButton small title="취소" onPress={back} />
      </View>
      <ScrollView style={{ maxHeight: height * 0.56 }}>
        {[...trip.days.map((_, i) => i + 1), 0, undefined].map(value => {
          const title = value === undefined ? "자동으로 분류" : dayLabel(trip, value, startDate);
          const active = assigned === value;
          return <TossPressable key={value ?? "auto"} accessibilityLabel={title} accessibilityState={{ selected: active }}
            onPress={() => { if (!active) onDay(chosen.map(p => p.id), value, title); onClose(); }}
            style={{ flexDirection: "row", alignItems: "center", minHeight: 50, paddingHorizontal: 12, borderRadius: 10,
              backgroundColor: active ? theme.greenSoft : theme.surface }}>
            <Text style={{ flex: 1, fontSize: 15, fontWeight: "600", color: theme.ink }}>{title}</Text>
            {active && <Icon name="check-circle" size={20} color={theme.greenDark} />}
          </TossPressable>;
        })}
      </ScrollView>
    </View>}
    {showPlaces && <PhotoPlacePicker trip={trip} photo={chosen[0]} batch={chosen}
      day={day}
      onCancel={back} onPick={(stop, name) => { onAssign(chosen.map(p => p.id), stop, name); onClose(); }} />}
  </Sheet>;
}

export default function PhotoAlbum({ trip, owner, view, canDownload, onChange, onRemove, onAssign, onDay }) {
  const [width, setWidth] = useState(0);
  // 보는 도중 날짜를 옮겨도 넘기던 순서가 바뀌지 않게, 열 때의 순서를 기억한다.
  const [viewing, setViewing] = useState(null);
  const [mode, setMode] = useState("모아보기");
  const [batch, setBatch] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3000);
    return () => clearTimeout(timer);
  }, [notice]);
  const groups = useMemo(() => albumGroups(trip, owner, view), [trip, owner, view]);
  if (batch && !groups.length) setBatch(false);
  // 보는 도중 주인을 바꿔 지금 목록에서 빠져도 보던 사진은 그대로 둔다.
  const byId = useMemo(() => new Map(tripPhotos(trip).map((p) => [p.id, p])), [trip]);
  const shown = viewing ? viewing.order.map((id) => byId.get(id)).filter(Boolean) : [];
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

  const empty = (
    <View style={{ ...cardShadow, backgroundColor: theme.surface, borderRadius: 15, alignItems: "center", paddingVertical: 42, paddingHorizontal: 18, gap: 10 }}>
      <Icon name="images-outline" size={30} color={theme.gray} />
      <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>{view !== "all" ? `${view}일차 사진이 아직 없어요` : owner === ALL_PHOTOS ? "아직 여행 사진이 없어요" : `아직 ${owner} 사진이 없어요`}</Text>
      <Text style={{ fontSize: 13, fontWeight: "500", color: theme.gray, textAlign: "center", lineHeight: 20 }}>{view !== "all" ? `지금 추가하면 ${view}일차에 바로 담겨요.` : "여러 장을 고르면 촬영 날짜에 따라 일차별로 나뉘어요."}</Text>
    </View>
  );
  // 웹의 onLayout은 처음 붙을 때만 연결되므로, 빈 화면일 때도 같은 바깥 틀에서 폭을 잰다.
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ gap: 20 }}>
      {(groups.length > 0 || mode === "경로") && (
        mode === "경로" ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            <TossPressable
              accessibilityLabel="모아보기로 돌아가기"
              onPress={() => setMode("모아보기")}
              hoverBg={theme.greenSoftHover}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 6,
                minHeight: 44,
                paddingHorizontal: 13,
                borderRadius: 12,
                backgroundColor: theme.greenSoft,
                ...outline,
              }}
            >
              <Icon name="arrow-left" size={17} color={theme.greenDark} />
              <Text style={{ fontSize: 13.5, fontWeight: "700", color: theme.greenDark }}>모아보기로</Text>
            </TossPressable>
          </View>
        ) : (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
            <TossPressable
              accessibilityLabel="여행 경로 결산 보기"
              onPress={() => { setBatch(false); setMode("경로"); }}
              hoverBg="#F5CE5E"
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 7,
                minHeight: 44,
                paddingHorizontal: 14,
                borderRadius: 12,
                backgroundColor: theme.gold,
                ...cardShadow,
              }}
            >
              <Icon name="compass" size={19} color={theme.ink} />
              <Text style={{ fontSize: 14, fontWeight: "800", color: theme.ink }}>경로로 보기</Text>
              <View style={{ backgroundColor: "rgba(57,47,38,0.11)", borderRadius: 99, paddingHorizontal: 7, paddingVertical: 2 }}>
                <Text style={{ fontSize: 11, fontWeight: "700", color: theme.ink }}>결산</Text>
              </View>
              <Icon name="chevron-right" size={15} color={theme.ink} />
            </TossPressable>
            <TossButton small title="선택" onPress={() => { setNotice(""); setBatch(true); }} />
          </View>
        )
      )}
      {!groups.length && empty}
      {!!notice && <Text accessibilityRole="alert" style={{ color: theme.greenDark, fontWeight: "700" }}>{notice}</Text>}
      {batch && mode === "모아보기" && groups.length > 0 && <PhotoSelection {...{ trip, groups, owner, canDownload }} onClose={() => setBatch(false)}
        onDay={(ids, day, title) => { onDay(ids, day, ids.length === groups.reduce((n, g) => n + g.photos.length, 0)); setNotice(`사진 ${ids.length}장 · ${title}`); }}
        onRemove={ids => { onRemove(ids); setNotice(`사진 ${ids.length}장을 삭제했어요.`); }}
        onAssign={(ids, stop, name) => {
          onAssign(ids, stop);
          setNotice(`사진 ${ids.length}장 · ${name}`);
        }} />}
      {width > 0 && groups.length > 0 && <PageIn trigger={mode + owner + view} skipFirst style={{ gap: 24 }}>
      {mode === "경로" && <PhotoRoute {...{ trip, owner, view, width, canDownload, onChange }} onExpand={(id, order) => setViewing({ id, order })} />}
      {mode === "모아보기" && groups.map((group) => (
        <View key={group.key} style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", paddingHorizontal: 2 }}>
            <Text accessibilityRole="header" style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>{group.label}</Text>
            <Text style={{ fontSize: 12.5, fontWeight: "600", color: theme.gray, fontVariant: ["tabular-nums"] }}>{group.photos.length}장</Text>
          </View>
          {group.periods.map(period => <View key={period.key} style={{ gap: 8 }}>
            <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: "600", color: theme.greenDark, fontVariant: ["tabular-nums"] }}>{period.label}</Text>
            {owner === ALL_PHOTOS ? ownerSections(period.photos).map(section => (
              <View key={section.owner || "none"} style={{ gap: 6 }}>
                <OwnerHeader owner={section.owner} label={section.label} count={section.photos.length} />
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
                  {section.photos.map((photo, i) => <Tile key={photo.id} id={photo.id} label={`${group.label} ${period.label} ${section.label} 사진 ${i + 1}`} badge="" size={size} canDownload={canDownload} onOpen={open} />)}
                </View>
              </View>
            )) : (
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: GAP }}>
                {period.photos.map((photo, i) => <Tile key={photo.id} id={photo.id} label={`${group.label} ${period.label} 사진 ${i + 1}`} badge="" size={size} canDownload={canDownload} onOpen={open} />)}
              </View>
            )}
          </View>)}
        </View>
      ))}
      </PageIn>}
      {(WEB || shown.length > 0) && <KeepWhileClosing visible={shown.length > 0}><Viewer visible={shown.length > 0} trip={trip} photos={shown} startId={viewing?.id} canDownload={canDownload} onClose={() => setViewing(null)} onChange={onChange} onRemove={onRemove} /></KeepWhileClosing>}
    </View>
  );
}
