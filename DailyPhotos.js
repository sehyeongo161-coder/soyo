import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Keyboard, Modal, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { Strip, display } from "./TravelArt";
import { theme as c, cardShadow, CategoryStrip, AppIcon as Icon, TossButton, TossPressable, SegmentedControl, Field } from "./ui";
import { RoundButton } from "./PhotoAlbum";
import { KeepWhileClosing, PageIn, Sheet, TIME, reducedMotion, webTransition } from "./motion";
import { usePhotoUrl } from "./usePhotoUrl";
import PhotoEditorModal from "./PhotoEditorModal";
import {
  pickPhotos,
  cancelPicking,
  loadPhoto,
  savePhoto,
  addPhoto,
  removePhotos,
  inspectPhotoFile,
  resolvePhotoPlace,
  createEditedPreview,
} from "./photoStore";
const { dated } = require("./model");
const { makeId } = require("./seed");
const {
  photoIds,
  MAX_PHOTOS,
  PHOTO_OWNERS,
  TOGETHER_OWNER,
  DAILY_OWNERS,
  ALL_PHOTOS,
  dailyKey,
  parseDailyKey,
  groupDaily,
  tripPlaceForDate,
  planDailyBatch,
  MAX_COMMENTS,
  dailyPhotoIds,
  commentsOf,
  replyId,
  rootOf,
  groupComments,
  previewThreads,
  dailyTakenAt,
} = require("./photos");

const WEB = Platform.OS === "web";
const authorKey = "soyo.comment-author.v1";
// 아이폰 Safari는 글자가 16보다 작은 입력칸을 누르면 화면을 확대한다.
const inputSize = size => (WEB ? 16 : size);
const pad = n => String(n).padStart(2, "0");
const localDay = (d = new Date()) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
function parseYmd(str) {
  if (!dated(str)) return null;
  const [y, m, d] = str.split("-").map(Number);
  return { y, m: m - 1, d };
}
const toYmd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
function formatDateLabel(str) {
  const p = parseYmd(str);
  if (!p) return str || "날짜 선택";
  const dow = WEEKDAYS[new Date(Date.UTC(p.y, p.m, p.d)).getUTCDay()];
  return `${p.y}.${pad(p.m + 1)}.${pad(p.d)} (${dow})`;
}
const row = { flexDirection: "row", alignItems: "center", gap: 8 };
const card = { backgroundColor: c.surface, borderRadius: 14, padding: 14, gap: 14, ...cardShadow };
const label = (fontSize, color = c.ink) => ({ fontSize, color, fontWeight: "700" });
const center = { alignItems: "center", justifyContent: "center" };
// 웹은 hitSlop을 무시하므로 누르는 영역을 실제 크기로 확보한다.
const tapArea = { ...center, minHeight: 40, minWidth: 44, paddingHorizontal: 10 };

// 좁은 화면에서 입력칸에 밀려 아이콘이 사라지지 않게 자리를 고정한다.
function PlaceIcon({ size, color }) {
  return <View style={{ width: size, height: size, flexShrink: 0 }}>
    <Icon name="map-pin" size={size} color={color} style={{ flexShrink: 0 }} />
  </View>;
}

// dark는 검은 사진 보기 화면에서 안내가 읽히게 한다.
function Picture({ id, canDownload, large, dark }) {
  const { url, missing } = usePhotoUrl(id, large ? "full" : "thumb", canDownload);
  if (!url) {
    const tone = dark ? "#FFFFFF" : c.gray;
    if (!missing) return <ActivityIndicator size="small" color={tone} />;
    if (large) {
      return <View style={{ ...center, gap: 6, paddingHorizontal: 12 }}>
        <Icon name="cloud-offline-outline" size={24} color={tone} />
        <Text style={{ ...label(12, tone), textAlign: "center" }}>
          사진을 불러오지 못했어요. 연결을 확인해 주세요.
        </Text>
      </View>;
    }
    return <Icon name="cloud-offline-outline" size={16} color={c.gray} />;
  }
  const image = <Image source={{ uri: url }} resizeMode={large ? "contain" : "cover"}
    style={{ width: "100%", height: "100%" }} />;
  // 달력과 앨범은 사진이 많아 큰 사진만 부드럽게 나타낸다.
  return large ? <PageIn trigger={url} style={{ width: "100%", height: "100%" }}>{image}</PageIn> : image;
}

const printFrame = {
  backgroundColor: "#FFFEF9", borderWidth: 1, borderColor: "#BDA885",
  borderRadius: 3, padding: 7, paddingBottom: 12, gap: 7,
  ...(Platform.OS === "web" ? { boxShadow: "1px 2px 0 #D6C5A6" } : { elevation: 2 }),
};

function Tape({ owner }) {
  const together = owner === TOGETHER_OWNER;
  const second = owner === PHOTO_OWNERS[1];
  const rotate = together ? "-1.5deg" : second ? "4deg" : "-4deg";
  const fill = together || !owner ? c.gold : second ? "#FFAB97" : c.mint;
  return <View pointerEvents="none" style={{
    position: "absolute", top: -9, alignSelf: "center", transform: [{ rotate }],
  }}>
    <Svg width={62} height={18} viewBox="0 0 62 18" aria-hidden>
      <G opacity={0.92}>
        <Path d="M1 1H61L59 5L61 9L59 13L61 17H1L3 13L1 9L3 5Z"
          fill={fill} stroke="#685237" strokeWidth={0.8}/>
        <Path d="M5 16L14 2M16 16L25 2M27 16L36 2M38 16L47 2M49 16L58 2"
          fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={3}/>
      </G>
    </Svg>
  </View>;
}

function EmptyAlbum() {
  return <View style={center}>
    <Svg width={116} height={89} viewBox="0 0 116 89" aria-hidden>
      <G stroke={c.ink} strokeWidth={2} strokeLinejoin="round">
        <G transform="rotate(11 74 39)">
          <Rect x={51} y={9} width={50} height={63} rx={2} fill="white"/>
          <Rect x={56} y={14} width={40} height={41} fill={c.mint}/>
          <Path d="M69 30C69 21 80 22 80 29C83 22 92 24 92 30Q92 35 80 44Q69 35 69 30Z" fill={c.coral}/>
        </G>
        <G transform="rotate(-9 44 51)">
          <Rect x={14} y={14} width={55} height={65} rx={2} fill="white"/>
          <Rect x={19} y={19} width={45} height={43} fill={c.blue}/>
          <Circle cx={49} cy={33} r={7} fill={c.gold}/>
          <Path d="M19 56L34 36L46 49L54 43L64 52V62H19Z" fill={c.mint}/>
          <Rect x={28} y={8} width={26} height={10} fill={c.gold} strokeWidth={1}/>
        </G>
      </G>
    </Svg>
  </View>;
}

function AlbumComments({ list }) {
  const [expanded, setExpanded] = useState(false);
  const threads = expanded ? groupComments(list) : previewThreads(list);
  const line = (comment, reply) => <Text key={comment.id}
    style={{ fontSize: 13, lineHeight: 19, color: c.ink, ...(WEB ? { overflowWrap: "anywhere" } : {}) }}>
    <Text style={label(13, c.greenDark)}>{reply ? "↳ " : ""}{comment.by}</Text>{"  "}{comment.text}
  </Text>;
  return <View style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 7, gap: 5 }}>
    {threads.map(({ id, root, replies, hiddenBy }) => <View key={id} style={{ gap: 4 }}>
      {root ? line(root, false) : <Text style={label(12, c.inkSub)}>{hiddenBy ? hiddenBy + "에게 답글" : "삭제된 댓글"}</Text>}
      {replies.map(reply => line(reply, true))}
    </View>)}
    {list.length > 2 && <TossPressable accessibilityState={{ expanded }}
      accessibilityLabel={expanded ? "앨범 댓글 접기" : `댓글 ${list.length}개 모두 보기`}
      onPress={() => setExpanded(value => !value)}
      style={{ ...row, gap: 3, minHeight: 40, marginBottom: -6 }}>
      <Text style={{ ...label(12, c.greenDark), flexShrink: 1 }}>{expanded ? "댓글 접기" : `댓글 ${list.length}개 모두 보기`}</Text>
      <Icon name={expanded ? "chevron-up" : "chevron-down"} size={14} color={c.greenDark} />
    </TossPressable>}
  </View>;
}

function AlbumTrail({ from, to }) {
  const xOf = pos => (pos === "left" ? 88 : pos === "right" ? 232 : 160);
  const x1 = xOf(from), x2 = xOf(to);
  return <View pointerEvents="none" style={{ height: 28, width: "100%", marginVertical: -2 }}>
    <Svg width="100%" height={28} viewBox="0 0 320 28" preserveAspectRatio="none" aria-hidden>
      <Path d={`M ${x1} 2 C ${x1} 18, ${x2} 10, ${x2} 26`}
        stroke="#C7B494" strokeWidth={1.6} strokeDasharray="4 5" strokeLinecap="round" fill="none" />
    </Svg>
  </View>;
}

function AlbumPolaroid({ dayText, owner, entry, view, canDownload, comments, tilt, onOpen }) {
  const ownerTag = owner === TOGETHER_OWNER ? "둘이 함께" : (owner || "미분류");
  const id = photoId(entry);
  const list = commentsOf({ photoComments: comments }, id);
  const a11yLabel = [dayText, view === ALL_PHOTOS ? ownerTag : "", entry.place, list.length && `댓글 ${list.length}개`, entry.note, "사진 보기"].filter(Boolean).join(" ");
  return <View style={{ ...printFrame, transform: [{ rotate: tilt }] }}>
    <TossPressable accessibilityLabel={a11yLabel} style={{ gap: 7 }} onPress={() => onOpen(id)}>
      <View style={{ ...center, width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: c.surfaceTint }}>
        <Picture id={entry.id} canDownload={canDownload} />
      </View>
      {view === ALL_PHOTOS && <Text style={label(13, c.greenDark)}>{ownerTag}</Text>}
      {!!entry.place && <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
        <PlaceIcon size={11} color={c.inkSub} />
        <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: c.inkSub, flexShrink: 1 }}>{entry.place}</Text>
      </View>}
      {!!entry.note && <Text numberOfLines={3} style={{ fontSize: 14, lineHeight: 20, color: c.ink }}>{entry.note}</Text>}
    </TossPressable>
    {list.length > 0 && <AlbumComments key={id} list={list} />}
    <Tape owner={owner} />
  </View>;
}

function Album({ groups, photos, view, canDownload, open, comments, tools, getLatest, onChange }) {
  const { width } = useWindowDimensions();
  const [selected, setSelected] = useState("");
  const index = photos.findIndex(p => photoId(p.entry) === selected);
  if (selected && index < 0) setSelected("");
  if (!photos.length) {
    const emptyLine = view === ALL_PHOTOS
      ? "이번 달은 아직 사진이 없어요."
      : view === TOGETHER_OWNER
        ? "이번 달은 아직 둘이 함께한 사진이 없어요."
        : `이번 달은 아직 ${view} 사진이 없어요.`;
    return <View style={{ ...center, gap: 12, paddingVertical: 16 }}>
      <EmptyAlbum/>
      <Text style={{ ...label(14, c.inkSub), textAlign: "center", lineHeight: 21 }}>
        {emptyLine}{"\n"}달력에서 날짜를 고르면 사진을 올릴 수 있어요.
      </Text>
    </View>;
  }
  const singleWidth = width < 360 ? "84%" : width < 520 ? "78%" : "68%";
  const layout = groups.reduce((acc, group) => {
    const bundled = group.items.length > 1;
    const rightSide = bundled ? acc.bundle % 2 === 1 : acc.single % 2 === 1;
    acc.rows.push({ group, bundled, rightSide, anchor: bundled ? "center" : rightSide ? "right" : "left" });
    if (bundled) acc.bundle++; else acc.single++;
    return acc;
  }, { rows: [], single: 0, bundle: 0 }).rows;
  return <View style={{ gap: 6 }}>
    <Text style={{ ...label(13, c.greenDark), paddingHorizontal: 4, marginBottom: 4 }}>{groups.length}일간 남긴 사진 {photos.length}장</Text>
    {layout.map(({ group, bundled, rightSide, anchor }, groupIdx) => {
      const { day, items } = group;
      const [, month, date] = day.split("-").map(Number);
      const weekday = WEEKDAYS[new Date(day + "T12:00:00").getDay()];
      const dayText = `${month}월 ${date}일 ${weekday}요일`;
      const next = layout[groupIdx + 1];
      return <View key={day}>
        {bundled ? (
          <View style={{ gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: rightSide ? "flex-end" : "flex-start", paddingHorizontal: 6 }}>
              <View style={{ ...row, gap: 5, backgroundColor: c.surface, borderWidth: 1, borderColor: "#D8C6A7", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Icon name="calendar" size={12.5} color={c.greenDark} />
                <Text accessibilityRole="header" style={label(13, c.greenDark)}>{dayText}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "center" }}>
              {items.map(({ owner, key, entry }, i) => {
                const isLastAlone = items.length % 2 === 1 && i === items.length - 1;
                const drop = !isLastAlone && (rightSide ? i % 2 === 0 : i % 2 === 1);
                const tilt = (rightSide ? i % 2 === 0 : i % 2 === 1) ? "1.4deg" : "-1.4deg";
                return <View key={key} style={{
                  width: isLastAlone ? singleWidth : "50%",
                  maxWidth: 320,
                  padding: 4,
                  paddingTop: 10,
                  marginTop: drop ? 16 : isLastAlone ? 6 : 0,
                }}>
                  <AlbumPolaroid {...{ dayText, owner, entry, view, canDownload, comments, tilt }} onOpen={setSelected} />
                </View>;
              })}
            </View>
          </View>
        ) : (
          <View style={{ width: singleWidth, maxWidth: 330, alignSelf: rightSide ? "flex-end" : "flex-start", gap: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: rightSide ? "flex-end" : "flex-start", paddingHorizontal: 6 }}>
              <View style={{ ...row, gap: 5, backgroundColor: c.surface, borderWidth: 1, borderColor: "#D8C6A7", borderRadius: 99, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Icon name="calendar" size={12.5} color={c.greenDark} />
                <Text accessibilityRole="header" style={label(13, c.greenDark)}>{dayText}</Text>
              </View>
            </View>
            <View style={{ padding: 5, paddingTop: 10 }}>
              <AlbumPolaroid
                dayText={dayText}
                owner={items[0].owner}
                entry={items[0].entry}
                view={view}
                canDownload={canDownload}
                comments={comments}
                tilt={rightSide ? "1.5deg" : "-1.5deg"}
                onOpen={setSelected}
              />
            </View>
          </View>
        )}
        {next && <AlbumTrail from={anchor} to={next.anchor} />}
      </View>;
    })}
    {index >= 0 && <Modal visible transparent accessibilityLabel="하루 한 장 사진과 댓글" animationType={reducedMotion() ? "none" : "fade"} onRequestClose={() => setSelected("")}>
      <AlbumDetail {...{ photos, index, canDownload, comments, tools, open, setSelected, getLatest, onChange }} />
    </Modal>}
  </View>;
}

function AlbumDetail({ photos, index, canDownload, comments, tools, open, setSelected, getLatest, onChange }) {
  const { day, owner, entry, key: slotKey } = photos[index];
  const id = photoId(entry);
  const [viewing, setViewing] = useState("");
  if (viewing && viewing !== entry.id) setViewing("");
  const viewerOpen = viewing === entry.id;
  const swipedAt = useRef(0);
  const { setFocused, scrollProps } = useReplyScroll();
  const { height, width } = useWindowDimensions();
  const start = useRef(null);
  const go = useCallback(delta => {
    const next = photos[index + delta];
    if (next) setSelected(photoId(next.entry));
  }, [photos, index, setSelected]);
  useEffect(() => {
    if (!WEB || viewerOpen) return;
    const onKey = event => {
      if (event.defaultPrevented || event.altKey || event.metaKey || event.ctrlKey ||
          event.target.closest?.("input,textarea,[contenteditable=true]")) return;
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        go(event.key === "ArrowLeft" ? -1 : 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, viewerOpen]);
  const arrow = step => {
    const prev = step < 0, disabled = !photos[index + step];
    const name = prev ? "이전 사진" : "다음 사진";
    const style = { ...center, width: 44, height: 44, opacity: disabled ? 0.24 : 1 };
    const icon = <Icon name={prev ? "chevron-left" : "chevron-right"} size={20} color={c.greenDark} />;
    // 마지막 사진에서도 키보드 포커스를 유지한다. 범위 밖 이동은 go가 무시한다.
    if (WEB) return <button type="button" aria-label={name} aria-disabled={disabled} onClick={() => go(step)}
      style={{ ...style, display: "flex", padding: 0, border: 0, borderRadius: 22, background: "transparent",
        cursor: disabled ? "default" : "pointer" }}>{icon}</button>;
    return <TossPressable accessibilityLabel={name} disabled={disabled} onPress={() => go(step)} style={style}>{icon}</TossPressable>;
  };
  const [year, month, date] = day.split("-").map(Number);
  return <SafeAreaView style={{ flex: 1, backgroundColor: c.surface }}>
    <View style={{ ...row, alignSelf: "center", width: "100%", maxWidth: 600, paddingHorizontal: 8, minHeight: 54 }}>
      <TossPressable accessibilityLabel="앨범으로 돌아가기" onPress={() => setSelected("")} style={tapArea}>
        <Icon name="close" size={22} />
      </TossPressable>
      <View style={{ ...row, flex: 1, justifyContent: "center", gap: 0 }}>
        {arrow(-1)}
        <Text accessibilityLiveRegion="polite" accessibilityLabel={`사진 ${photos.length}장 중 ${index + 1}번째`}
          style={{ ...label(14), fontVariant: ["tabular-nums"] }}>{index + 1} / {photos.length}</Text>
        {arrow(1)}
      </View>
      <TossPressable accessibilityLabel="이날 기록 열기" onPress={() => open(day)} style={tapArea}>
        <Icon name="calendar" size={21} color={c.greenDark} />
      </TossPressable>
    </View>
    <ScrollView key={id} {...scrollProps} keyboardShouldPersistTaps="handled" style={{ flex: 1 }}>
      <View style={{ width: "100%", maxWidth: 560, alignSelf: "center", gap: 14 }}>
        <View style={{ ...center, height: Math.min(560, width - 32, Math.max(180, height * 0.58)),
          overflow: "hidden", borderRadius: 14, backgroundColor: c.surfaceTint, ...(WEB ? { touchAction: "pan-y pinch-zoom" } : {}) }}
          onTouchStart={({ nativeEvent: e }) => {
            const touch = e.touches[0];
            const zoomed = WEB && window.visualViewport?.scale > 1;
            start.current = !zoomed && e.touches.length === 1 ? { x: touch.pageX, y: touch.pageY } : null;
          }}
          // 네이티브는 밀어도 누름이 함께 올 수 있어, 움직인 직후의 누름은 무시한다.
          onTouchMove={({ nativeEvent: e }) => {
            const from = start.current, touch = e.touches[0];
            if (e.touches.length > 1 || (from && touch && Math.hypot(touch.pageX - from.x, touch.pageY - from.y) > 10)) swipedAt.current = Date.now();
          }}
          onTouchCancel={() => { start.current = null; }}
          onTouchEnd={({ nativeEvent: e }) => {
            const from = start.current;
            start.current = null;
            const touch = e.changedTouches[0];
            if (!from || !touch || e.touches.length) return;
            const dx = touch.pageX - from.x, dy = touch.pageY - from.y;
            if (Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.5)) go(dx < 0 ? 1 : -1);
          }}>
          <TossPressable accessibilityLabel="사진 크게 보기" scaleTo={1} style={{ ...center, width: "100%", height: "100%" }}
            onPress={() => { if (Date.now() - swipedAt.current > 500) setViewing(entry.id); }}>
            <Picture id={entry.id} large canDownload={canDownload} />
          </TossPressable>
        </View>
        <View style={{ gap: 7 }}>
          <View style={{ ...row, flexWrap: "wrap" }}>
            <Text style={label(18)}>{year}년 {month}월 {date}일</Text>
            <Text style={label(13, c.greenDark)}>{ownerTitle(owner)}</Text>
          </View>
          {!!entry.place && <View style={{ ...row, gap: 5 }}>
            <PlaceIcon size={14} color={c.inkSub} />
            <Text style={{ ...label(14, c.inkSub), flex: 1 }}>{entry.place}</Text>
          </View>}
          {!!entry.note && <Text style={{ fontSize: 16, lineHeight: 24, color: c.ink }}>{entry.note}</Text>}
        </View>
        <Comments photo={id} who={owner || "미분류"} list={commentsOf({ photoComments: comments }, id)}
          tools={{ ...tools, setFocused }} preview />
      </View>
    </ScrollView>
    {(WEB || viewerOpen) && <KeepWhileClosing visible={viewerOpen}>{viewerOpen ? <PhotoViewer visible key={entry.id} {...{ owner, slotKey, entry, canDownload, getLatest, onChange }} date={day} onClose={() => setViewing("")} /> : null}</KeepWhileClosing>}
  </SafeAreaView>;
}

function ownerTitle(owner) {
  if (owner === TOGETHER_OWNER) return "둘이 함께한 한 장";
  if (owner) return owner + "의 한 장";
  return "미분류";
}

function makePreviewUrl(file) {
  if (Platform.OS === "web" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
    try { return URL.createObjectURL(file); } catch {}
  }
  return "";
}
function revokePreviewUrl(url) {
  if (url && typeof URL !== "undefined" && typeof URL.revokeObjectURL === "function") {
    try { URL.revokeObjectURL(url); } catch {}
  }
}

// 편집본은 editOf로 처음 붙인 사진과 같은 사진임을 안다.
const photoId = entry => entry?.editOf || entry?.id || "";

// 장소 조회가 늦으면 기다리지 않고 장소 없이 저장한다.
async function placeWithin(promise, ms) {
  let timer;
  try {
    return await Promise.race([promise, new Promise(resolve => { timer = setTimeout(() => resolve(""), ms); })]);
  } finally {
    clearTimeout(timer);
  }
}

const commentTime = at => {
  const d = new Date(at);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const NEED_AUTHOR = "누가 쓰는지 세현이나 장금 중에 먼저 골라 주세요.";

// 이미 보이는 입력칸은 그대로 두고, 키보드에 가려진 만큼만 이동한다.
function useReplyScroll() {
  const scroll = useRef(null), offset = useRef(0);
  const [request, setFocused] = useState(null);
  const { height } = useWindowDimensions();
  const extra = request?.extra || 0;
  const clearance = 14;
  useLayoutEffect(() => {
    const focused = request?.ref;
    if (!focused) return;
    const input = focused.current, list = scroll.current;
    if (!input || !list) return;
    let frame, timer, disposed = false;
    const viewport = WEB ? window.visualViewport : null;
    const reveal = () => {
      if (frame != null) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const move = (top, bottom, fieldTop, fieldBottom, y) => {
          if (disposed || focused.current !== input || bottom <= top) return;
          const delta = fieldBottom > bottom - clearance ? fieldBottom - bottom + clearance
            : fieldTop < top + 10 ? fieldTop - top - 10 : 0;
          if (Math.abs(delta) > 2) list.scrollTo({ y: Math.max(0, y + delta), animated: !reducedMotion() });
        };
        if (WEB) {
          if (document.activeElement !== input) return;
          const box = list.getBoundingClientRect(), field = input.getBoundingClientRect();
          const top = viewport?.offsetTop || 0;
          const bottom = Math.min(box.bottom, top + (viewport?.height || window.innerHeight));
          const needed = Math.max(0, Math.ceil(box.bottom - bottom + clearance - 70));
          if (needed !== extra) {
            setFocused(current => current === request ? { ...current, extra: needed } : current);
            return;
          }
          move(Math.max(box.top, top), bottom, field.top, field.bottom, list.scrollTop);
        } else {
          if (!input.isFocused()) return;
          list.getNativeScrollRef()?.measureInWindow((x, top, w, h) => {
            if (disposed) return;
            const bottom = Math.min(top + h, Keyboard.metrics()?.screenY ?? height);
            const needed = Math.max(0, Math.ceil(top + h - bottom + clearance - 70));
            if (needed !== extra) {
              setFocused(current => current === request ? { ...current, extra: needed } : current);
              return;
            }
            input.measureInWindow((left, y, width, size) =>
              move(top, bottom, y, y + size, offset.current));
          });
        }
      });
    };
    // 키보드가 움직이는 동안 연속으로 오는 크기 변경은 마지막에 한 번만 반영한다.
    const settle = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      timer = setTimeout(reveal, 90);
    };
    reveal();
    viewport?.addEventListener("resize", settle);
    const keyboard = !WEB && Keyboard.addListener("keyboardDidShow", reveal);
    const hidden = !WEB && Keyboard.addListener("keyboardDidHide", reveal);
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      viewport?.removeEventListener("resize", settle);
      if (keyboard) keyboard.remove();
      if (hidden) hidden.remove();
    };
  }, [request, height, extra]);
  return {
    setFocused,
    scrollProps: {
      ref: scroll,
      ...(!WEB && { onScroll: e => { offset.current = e.nativeEvent.contentOffset.y; }, scrollEventThrottle: 16 }),
      // 키보드를 닫을 때만 남은 여백을 짧게 줄여 목록 끝이 갑자기 당겨지지 않게 한다.
      contentContainerStyle: { padding: 16, paddingBottom: 70 + extra,
        ...(!extra && !reducedMotion() && webTransition("padding-bottom", TIME.press)) },
    },
  };
}

// 댓글과 답글이 함께 쓰는 입력칸. target이 있으면 그 댓글의 답글이다.
function CommentInput({ photo, who, target, focusReply, onClose, tools: { author, chooseAuthor, drafts, getLatest, onAdd, setFocused } }) {
  const kind = target ? "답글" : "댓글", draftKey = target ? photo + "/reply" : photo;
  // 동기화로 사진이 다른 카드로 옮겨져도 쓰던 글이 남도록 화면 전체의 보관함에도 적어 둔다.
  const [text, setText] = useState(() => drafts.get(draftKey)?.text || "");
  const ready = !!text.trim();
  const [error, setError] = useState("");
  const inputRef = useRef(null);
  const blurTimer = useRef(null);
  // 이름은 다른 입력칸에서도 고를 수 있다.
  const alert = author && error === NEED_AUTHOR ? "" : error;
  // 아이폰은 누른 순간에 바로 옮겨야 키보드가 열린다.
  useLayoutEffect(() => {
    if (target && focusReply) {
      if (WEB) inputRef.current?.focus({ preventScroll: true });
      else inputRef.current?.focus();
      clearTimeout(blurTimer.current);
      setFocused(current => ({ ref: inputRef, extra: current?.extra }));
    }
  }, [target, focusReply, setFocused]);
  // 새 답글칸이 먼저 여백을 이어받도록 이전 칸은 레이아웃 반영 후 정리한다.
  useEffect(() => () => {
    clearTimeout(blurTimer.current);
    setFocused(current => current?.ref === inputRef ? null : current);
  }, [setFocused]);

  const focus = () => {
    clearTimeout(blurTimer.current);
    setFocused(current => current?.ref === inputRef ? current : { ref: inputRef, extra: current?.extra });
  };
  const blur = () => {
    // 바로 여백을 없애면 전송 버튼이 손가락에서 벗어날 수 있다.
    blurTimer.current = setTimeout(() => {
      setFocused(current => current?.ref === inputRef ? null : current);
    }, 350);
  };

  const type = value => {
    drafts.set(draftKey, { text: value, target });
    setText(value);
    setError("");
  };
  const submit = () => {
    if (!text.trim()) return;
    if (!author) return setError(NEED_AUTHOR);
    const latest = getLatest();
    if (!dailyPhotoIds(latest.dailyPhotos).has(photo)) return setError(`그사이 사진이 바뀌어 ${kind}을 남기지 못했어요.`);
    if (commentsOf(latest, photo).length >= MAX_COMMENTS) return setError(`댓글은 사진마다 ${MAX_COMMENTS}개까지 남길 수 있어요.`);
    onAdd(photo, { id: target ? replyId(target.id, makeId()) : makeId(), by: author, text: text.trim(), at: Date.now() });
    drafts.delete(draftKey);
    setText("");
    setError("");
    onClose?.();
  };

  return <View style={target ? { gap: 2, marginLeft: 12, paddingLeft: 10, borderLeftWidth: 2, borderColor: c.line } : { gap: 5 }}>
    <View style={{ ...row, gap: 4, minHeight: target ? 38 : 44 }}>
      <View style={{ ...row, gap: 0, backgroundColor: c.surfaceTint, borderRadius: 20, padding: 3 }}>
        {PHOTO_OWNERS.map(name => {
          const active = author === name;
          return <TossPressable key={name} accessibilityLabel={`${who} ${kind} 작성자 ${name}`} accessibilityState={{ selected: active }}
            hitSlop={{ top: 6, bottom: 6 }} onPress={() => { chooseAuthor(name); setError(""); }}
            style={{ ...center, minWidth: target ? 40 : 46, minHeight: target ? 28 : 32, paddingHorizontal: 6, borderRadius: 16, backgroundColor: active ? c.gold : "transparent" }}>
            <Text style={label(13, active ? c.ink : c.inkSub)}>{name}</Text>
          </TossPressable>;
        })}
      </View>
      <View style={{ ...row, gap: 4, flex: 1, minWidth: 0, paddingLeft: 5 }}>
        {!!target && <Icon name="return-down-forward" size={15} color={c.greenDark} />}
        <Text numberOfLines={1} style={{ ...label(target ? 12 : 13, target ? c.greenDark : c.inkSub), flexShrink: 1 }}>{target ? target.by + "에게 답글" : author === "" ? "누가 쓰나요?" : ""}</Text>
      </View>
      {!!target && <TossPressable accessibilityLabel={who + " 답글 취소"} onPress={onClose} style={{ ...tapArea, borderRadius: 22, marginRight: -6 }} pressBg={c.surfaceTint}>
        <Icon name="close" size={18} color={c.inkSub} />
      </TossPressable>}
    </View>
    <Field ref={inputRef} small={!!target} accessibilityLabel={`${who} ${kind}`} placeholder={kind + " 남기기"}
      onFocus={focus} onBlur={blur} returnKeyType="send"
      value={text} onChangeText={type} onSubmitEditing={submit} maxLength={200}
      style={{ fontSize: inputSize(target ? 14 : 15) }}
      right={<TossPressable accessibilityLabel={kind + " 남기기"} disabled={!ready} onPress={submit} scaleTo={0.98}
        style={{ ...center, width: target ? 40 : 44, height: target ? 40 : 44, borderRadius: 22 }}>
        <View style={{ ...center, width: target ? 30 : 36, height: target ? 30 : 36, borderRadius: 18, backgroundColor: ready ? c.greenDark : c.inputBg,
          ...webTransition("background-color", TIME.press) }}>
          <Icon name="arrow-up" size={target ? 17 : 21} color={ready ? c.surface : c.gray} />
        </View>
      </TossPressable>} />
    {!!alert && <PageIn trigger={alert}><Text accessibilityRole="alert" style={label(13, c.danger)}>{alert}</Text></PageIn>}
  </View>;
}

function Comments({ photo, who, list, tools, preview = false }) {
  const { drafts, onRemove } = tools, replyKey = photo + "/reply";
  // 사진을 다시 열 때 작성 중인 글은 복원하되, 직접 누른 경우에만 키보드를 연다.
  const [target, setTarget] = useState(() => drafts.get(replyKey)?.text ? drafts.get(replyKey).target : null);
  const [focusReply, setFocusReply] = useState(false);
  const [confirmId, setConfirmId] = useState("");
  const [expanded, setExpanded] = useState(!preview || list.length <= 2 || !!target);
  // 처음부터 있던 댓글은 그대로 두고, 보는 동안 새로 달린 댓글만 움직인다.
  const [firstIds] = useState(() => new Set(list.map(comment => comment.id)));
  const replyTo = comment => {
    setFocusReply(!!comment);
    if (comment) setExpanded(true);
    // 다른 댓글로 옮겨도 쓰던 답글은 이어서 쓴다. 취소하면 버린다.
    if (comment) drafts.set(replyKey, { text: drafts.get(replyKey)?.text || "", target: comment }); else drafts.delete(replyKey);
    // 같은 댓글을 다시 눌러도 입력칸으로 돌아가도록 새 값으로 넣는다.
    setTarget(comment && { ...comment });
  };

  const compact = !expanded && !target && list.length > 2;
  const threads = compact ? previewThreads(list) : groupComments(list);
  const openRoot = target && rootOf(target.id);
  // 답글을 쓰는 사이 상대가 그 댓글을 지워도 쓰던 글을 남긴다.
  if (openRoot && !threads.some(t => t.id === openRoot)) threads.push({ id: openRoot, root: null, replies: [] });
  const order = threads.flatMap(t => [...(t.root ? [t.root] : []), ...t.replies]);

  const line = comment => {
    const name = `${who} 댓글 ${order.indexOf(comment) + 1}`, selected = target?.id === comment.id, confirming = confirmId === comment.id;
    return <PageIn key={comment.id} trigger={comment.id} fadeOnly skipFirst={firstIds.has(comment.id)} style={{ gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-start" }}>
        {/* 댓글을 누르면 바로 답글을 쓴다. 삭제는 잘못 눌리지 않게 밖에 둔다. */}
        <TossPressable accessibilityLabel={`${name}에 답글: ${comment.by}, ${comment.text}`} accessibilityState={{ selected }} disabled={confirming}
          onPress={() => replyTo(comment)} pressBg={c.greenSoft}
          style={{ flex: 1, minWidth: 0, minHeight: 44, gap: 4, padding: 6, marginLeft: -6, borderRadius: 8, ...(selected ? { backgroundColor: c.surfaceTint } : {}) }}>
          <View style={row}>
            <Text style={label(13)}>{comment.by}</Text>
            <Text style={{ fontSize: 12, fontWeight: "600", color: c.gray, flex: 1 }}>{commentTime(comment.at)}</Text>
          </View>
          <Text style={{ fontSize: 14, lineHeight: 20, color: c.ink, ...(WEB ? { overflowWrap: "anywhere" } : {}) }}>{comment.text}</Text>
        </TossPressable>
        {!confirming && <TossPressable accessibilityLabel={name + " 삭제"} onPress={() => setConfirmId(comment.id)} style={tapArea}>
          <Text style={label(12, c.inkSub)}>삭제</Text>
        </TossPressable>}
      </View>
      {confirming && <PageIn trigger={comment.id} style={{ ...row, justifyContent: "flex-end" }}>
        <Text style={{ ...label(13), flex: 1 }}>지울까요?</Text>
        <TossButton small title="취소" onPress={() => setConfirmId("")} />
        <TossButton small danger title="삭제" onPress={() => onRemove(photo, comment.id)} />
      </PageIn>}
    </PageIn>;
  };

  return <View role="group" aria-label={who + " 댓글"} style={{ borderTopWidth: 1, borderColor: c.line, paddingTop: 10, gap: 8 }}>
    <View style={{ ...row, flexWrap: "wrap", minHeight: preview && list.length > 2 ? 44 : 0 }}>
      <Text style={label(13, c.greenDark)}>{list.length ? `댓글 ${list.length}` : "댓글"}</Text>
      {preview && list.length > 2 && !target ? <TossPressable accessibilityLabel={compact ? "댓글 모두 보기" : "댓글 접기"}
        accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}
        style={{ ...row, gap: 3, marginLeft: "auto", minHeight: 44 }}>
        <Text style={label(13, c.greenDark)}>{compact ? "댓글 모두 보기" : "댓글 접기"}</Text>
        <Icon name={compact ? "chevron-down" : "chevron-up"} size={14} color={c.greenDark} />
      </TossPressable> : !!list.length && !target && <Text style={{ fontSize: 12, color: c.inkSub }}>댓글을 누르면 답글을 쓸 수 있어요</Text>}
    </View>
    {threads.map(({ id, root, replies, hiddenBy }) => <View key={id} style={{ gap: 6 }}>
      {root ? line(root) : <Text style={{ fontSize: 13, color: c.inkSub }}>{hiddenBy ? hiddenBy + "에게 답글" : "지운 댓글이에요."}</Text>}
      {!!replies.length && <View style={{ gap: 6, marginLeft: 10, paddingLeft: 10, borderLeftWidth: 2, borderColor: c.line }}>{replies.map(line)}</View>}
      {openRoot === id && <PageIn trigger={id} fadeOnly>
        <CommentInput key={id} {...{ photo, who, target, focusReply, tools }} onClose={() => replyTo(null)} />
      </PageIn>}
    </View>)}
    <CommentInput key="comment-input" {...{ photo, who, tools }} />
  </View>;
}

const sameEntry = (a, b) =>
  (a?.id || "") === (b?.id || "") &&
  (a?.note || "") === (b?.note || "") &&
  (a?.place || "") === (b?.place || "");

// 보고 있던 기록이 그대로일 때만 지운다. 그사이 바뀌었으면 false.
function deleteDaily(key, entry, getLatest, onChange) {
  if (!sameEntry(getLatest().dailyPhotos?.[key], entry)) return false;
  onChange({ [key]: null }, (cur) => sameEntry(cur?.[key], entry));
  removePhotos([entry.id]).catch(() => {});
  return true;
}

function PhotoViewer({ visible, date, owner, slotKey, entry, canDownload, getLatest, onChange, onClose }) {
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const saveToDevice = async () => {
    setSaving(true);
    setMessage("");
    try {
      await savePhoto(entry.id, `하루한장-${date}${owner ? "-" + owner : ""}.jpg`, canDownload, dailyTakenAt(date, entry));
    } catch (failure) {
      if (mountedRef.current) setMessage(failure?.message === "tap-again" ? "사진을 불러왔어요. 사진 저장을 한 번 더 눌러 주세요." : "사진을 저장하지 못했어요. 인터넷 연결을 확인해 주세요.");
    } finally {
      if (mountedRef.current) setSaving(false);
    }
  };
  const remove = () => {
    if (deleteDaily(slotKey, entry, getLatest, onChange)) return onClose();
    setConfirm(false);
    setMessage("그사이 기록이 바뀌었어요. 다시 확인해 주세요.");
  };

  return <Modal visible={visible} transparent accessibilityLabel="사진 크게 보기" animationType={!WEB && reducedMotion() ? "none" : "fade"}
    onRequestClose={confirm ? () => setConfirm(false) : onClose}>
    <SafeAreaView style={{ flex: 1, backgroundColor: "#0B0D0C" }}>
      <View style={{ flex: 1 }}>
        <View style={{ ...center, position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}>
          <Picture id={entry.id} large dark canDownload={canDownload} />
        </View>
        <RoundButton label="사진 닫기" icon="x" onPress={onClose} style={{ position: "absolute", top: 12, left: 12, backgroundColor: "rgba(0,0,0,0.45)" }} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.6)", paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, alignItems: "center" }}>
          <View style={{ width: "100%", maxWidth: 560, gap: 12 }}>
            {!!message && <PageIn trigger={message}><Text accessibilityRole="alert" style={{ ...label(13, "#FFFFFF"), textAlign: "center" }}>{message}</Text></PageIn>}
            {confirm ? <PageIn trigger="delete" style={{ gap: 12 }}>
              <Text style={{ ...label(14, "#FFFFFF"), lineHeight: 21 }}>이 사진과 메모를 지울까요?</Text>
              <View style={row}>
                <TossButton style={{ flex: 1 }} title="취소" onPress={() => setConfirm(false)} />
                <TossButton style={{ flex: 1 }} danger title="삭제" onPress={remove} />
              </View>
            </PageIn> : <View style={{ ...row, justifyContent: "center", gap: 20 }}>
              <RoundButton label={saving ? "저장하는 중…" : "사진 저장"} icon="download-outline" disabled={saving} onPress={saveToDevice} />
              <RoundButton label="사진 삭제" icon="trash-outline" onPress={() => { setMessage(""); setConfirm(true); }} />
            </View>}
          </View>
        </View>
      </View>
    </SafeAreaView>
  </Modal>;
}

function DayCard({ date, owner, slotKey: key, entry, taken, canConvertTogether, canDownload, getData, getLatest, onChange, onAssigned, onConflict, onEditingChange, today, drafts, comments, commentTools }) {
  // 사진을 선택하기 전에는 날짜와 작성자가 포함된 칸에만 초안을 연결한다.
  const slotDraft = "slot:" + key;
  const draftKey = photoId(entry) || slotDraft;
  const [note, setNote] = useState(() => drafts.get(draftKey)?.note ?? (entry?.note || ""));
  const [place, setPlace] = useState(() => drafts.get(draftKey)?.place ?? (entry?.place || ""));
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [expanded, setExpanded] = useState(() => !entry && drafts.has(slotDraft));
  if (entry && expanded) setExpanded(false);
  const [viewing, setViewing] = useState("");
  // 동기화로 사진이 바뀌거나 사라지면 보기 화면을 닫아 다른 사진을 건드리지 않게 한다.
  if (viewing && viewing !== entry?.id) setViewing("");
  const viewerOpen = !!entry && viewing === entry.id;
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const mountedRef = useRef(true);
  const pickingRef = useRef(false);
  const pickGenRef = useRef(0);
  const assigningRef = useRef(false);
  const syncedRef = useRef({ id: entry?.id || "", photo: photoId(entry), note: entry?.note || "", place: entry?.place || "" });
  const [, m, d] = date.split("-").map(Number);

  useEffect(() => {
    assigningRef.current = false;
  });

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pickingRef.current) cancelPicking();
    };
  }, []);

  const active = !!pendingPhoto || !!busy;
  useEffect(() => {
    if (!active) return undefined;
    onEditingChange?.(key, true);
    return () => onEditingChange?.(key, false);
  }, [active, key, onEditingChange]);

  // 동기화로 사진이 같은 칸의 다른 카드로 옮겨져도 쓰던 글이 따라가게 사진별로 적어 둔다. 아래 동기화보다 먼저 실행해야 한다.
  useEffect(() => {
    const prev = syncedRef.current, photo = photoId(entry);
    if (photo) drafts.delete(slotDraft);
    if (prev.photo !== photo) return;
    if (!photo) {
      if (note || place) drafts.set(slotDraft, { note, place }); else drafts.delete(slotDraft);
      return;
    }
    const draft = {
      ...(note !== prev.note && note.trim() !== (entry.note || "") ? { note } : {}),
      ...(place !== prev.place && place.trim() !== (entry.place || "") ? { place } : {}),
    };
    if (Object.keys(draft).length) drafts.set(photo, draft); else drafts.delete(photo);
  });

  // 다른 사진으로 교체·이동·삭제되면 무조건 동기화하고, 빈 칸이었거나 같은 사진(편집본 포함)이면 입력 중인 초안을 보호한다.
  useEffect(() => {
    const prev = syncedRef.current;
    const nextId = entry?.id || "";
    const nextNote = entry?.note || "";
    const nextPlace = entry?.place || "";
    const nextPhoto = entry?.editOf || nextId;
    if (prev.id === nextId && prev.photo === nextPhoto && prev.note === nextNote && prev.place === nextPlace) return;
    const draft = drafts.get(nextPhoto);
    if (!prev.id || prev.id === nextId || (nextId && prev.photo === nextPhoto)) {
      if (note === prev.note) setNote(draft?.note ?? nextNote);
      if (place === prev.place) setPlace(draft?.place ?? nextPlace);
      const kept = (note !== prev.note && note.trim() !== nextNote) || (place !== prev.place && place.trim() !== nextPlace);
      if (prev.id !== nextId && kept) setError("그사이 이 칸의 사진이 바뀌었어요. 쓰던 글은 저장을 눌러야 남아요.");
    } else {
      setNote(draft?.note ?? nextNote);
      setPlace(draft?.place ?? nextPlace);
    }
    syncedRef.current = { id: nextId, photo: nextPhoto, note: nextNote, place: nextPlace };
  }, [entry?.id, entry?.editOf, entry?.note, entry?.place, note, place, drafts]);

  const buildEntry = (base, nextNote, nextPlace) => {
    const cleanNote = nextNote.trim().slice(0, 100);
    const cleanPlace = nextPlace.trim().slice(0, 60);
    return { id: base.id, note: cleanNote, ...(cleanPlace ? { place: cleanPlace } : {}), ...(base.editOf ? { editOf: base.editOf } : {}) };
  };

  const pickForEdit = async () => {
    if (pendingPhoto || busy === "load") return;
    const gen = ++pickGenRef.current;
    const baseEntry = entry;
    pickingRef.current = true;
    setError("");
    try {
      const [file] = await pickPhotos(() => {}, false);
      if (pickGenRef.current !== gen) return;
      pickingRef.current = false;
      if (!file || !mountedRef.current) return;
      if (!entry && photoIds(getData()).size >= MAX_PHOTOS) {
        setError("사진은 최대 2,000장까지 남길 수 있어요. 오래된 사진을 정리해 주세요.");
        return;
      }
      // 편집 중 장소를 찾아 두고, 체크한 뒤에만 기록에 반영한다.
      const detectedPlace = place.trim() || entry?.place ? "" :
        inspectPhotoFile(file, date).then(({ gps }) => resolvePhotoPlace({
          gps, date, trips: entry ? [] : (getData()?.destinations || []),
        })).then(found => found.place).catch(() => "");
      setPendingPhoto({ file, baseEntry, detectedPlace });
    } catch {
      if (mountedRef.current && pickGenRef.current === gen) {
        setError("사진을 불러오지 못했어요. 다시 시도해 주세요.");
      }
    } finally {
      if (pickGenRef.current === gen) pickingRef.current = false;
    }
  };

  const editSavedPhoto = async () => {
    if (!entry || busy || pendingPhoto) return;
    setBusy("load");
    setError("");
    try {
      const file = await loadPhoto(entry.id, "full", canDownload);
      if (!mountedRef.current) return;
      if (!sameEntry(entry, getLatest().dailyPhotos?.[key])) {
        onConflict?.("사진을 불러오는 동안 기록이 바뀌었어요. 다시 확인해 주세요.");
        return;
      }
      if (!file) {
        setError("아직 사진을 불러올 수 없어요. 동기화가 끝나면 다시 시도해 주세요.");
        return;
      }
      setPendingPhoto({ file, baseEntry: entry, editingSaved: true });
    } catch {
      if (mountedRef.current) setError("사진을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      if (mountedRef.current) setBusy("");
    }
  };

  const attachPhoto = async edit => {
    const { file, baseEntry, detectedPlace, editingSaved } = pendingPhoto;
    // 변경 없이 닫을 때는 기존 JPEG를 다시 압축하지 않는다.
    if (editingSaved && !edit) {
      setPendingPhoto(null);
      return;
    }
    const nextPlace = editingSaved ? place : place.trim() || await placeWithin(detectedPlace, 1500);
    if (!mountedRef.current) return;
    if (!baseEntry && photoIds(getLatest()).size >= MAX_PHOTOS) {
      setPendingPhoto(null);
      setError("사진은 최대 2,000장까지 남길 수 있어요. 오래된 사진을 정리해 주세요.");
      return;
    }
    const { id } = await addPhoto(file, { edit });
    const latest = getLatest().dailyPhotos?.[key];
    if (!mountedRef.current || !sameEntry(baseEntry, latest)) {
      await removePhotos([id]).catch(() => {});
      if (mountedRef.current) {
        setPendingPhoto(null);
        onConflict?.("그사이 이날의 기록이 바뀌어 사진을 저장하지 않았어요. 다시 확인해 주세요.");
      }
      return;
    }
    const next = buildEntry({ id, editOf: editingSaved ? photoId(baseEntry) : "" }, note, nextPlace);
    setNote(next.note);
    setPlace(next.place || "");
    onConflict?.("");
    onChange({ [key]: next }, (cur) => sameEntry(cur?.[key], baseEntry));
    if (baseEntry) removePhotos([baseEntry.id]).catch(() => {});
    setPendingPhoto(null);
  };

  const saveEntry = () => {
    if (!entry || locked || pendingPhoto) return;
    if (!sameEntry(getLatest().dailyPhotos?.[key], entry)) {
      setError("그사이 기록이 바뀌었어요. 다시 확인해 주세요.");
      return;
    }
    setError("");
    const next = buildEntry(entry, note, place);
    setNote(next.note);
    setPlace(next.place || "");
    onChange({ [key]: next }, (cur) => sameEntry(cur?.[key], entry));
  };

  const assign = name => {
    if (assigningRef.current || locked || pendingPhoto || !entry) return;
    const target = dailyKey(date, name), latest = getLatest().dailyPhotos || {};
    // 화면이 바뀌기 전에 도착한 사진·메모·장소를 덮어쓰지 않는다.
    if (groupDaily(latest).has(target) || !sameEntry(entry, latest[key])) return setError("그사이 기록이 바뀌었어요. 다시 확인해 주세요.");
    assigningRef.current = true;
    const next = buildEntry(entry, note, place);
    onChange({ [key]: null, [target]: next }, (cur) => sameEntry(cur?.[key], entry) && !groupDaily(cur).has(target));
    onAssigned?.(name);
  };

  const locked = !!busy;
  const dirty = !!entry && !pendingPhoto && (note.trim() !== (entry.note || "") || place.trim() !== (entry.place || ""));

  const collapsed = !entry && !expanded && !active && !error;
  if (collapsed) {
    return <PageIn trigger={collapsed} skipFirst><TossPressable onPress={() => setExpanded(true)} accessibilityState={{ expanded: false }}
      accessibilityLabel={`${ownerTitle(owner)} 추가`}
      style={{ ...printFrame, ...row, minHeight: 48, paddingHorizontal: 14 }}>
      <Icon name="plus" size={18} color={c.greenDark} />
      <Text style={{ ...label(14, c.greenDark), flex: 1 }}>{ownerTitle(owner)} 추가</Text>
      <Icon name="chevron-down" size={16} color={c.inkSub} />
    </TossPressable></PageIn>;
  }

  return <PageIn trigger={collapsed} skipFirst style={{ ...printFrame, padding: 14, paddingTop: 20, gap: 12, marginTop: 5 }}>
    <Tape owner={owner}/>
    <View style={{ ...row, flexWrap: "wrap" }}>
      <Text style={{ ...display, fontSize: 21, paddingTop: 4 }}>{m}월 {d}일</Text>
      <Text style={label(14, owner === TOGETHER_OWNER ? c.greenDark : c.inkSub)}>{ownerTitle(owner)}</Text>
      {today && <Text style={label(13, c.greenDark)}>오늘</Text>}
      <View style={{ flex: 1 }} />
      {!entry && !active && <TossPressable accessibilityLabel={`${ownerTitle(owner)} 접기`}
        accessibilityState={{ expanded: true }} style={tapArea} onPress={() => { setError(""); setExpanded(false); }}>
        <Icon name="chevron-up" size={18} color={c.inkSub} />
      </TossPressable>}
    </View>
    {(WEB || pendingPhoto) && <KeepWhileClosing visible={!!pendingPhoto}><PhotoEditorModal visible={!!pendingPhoto} file={pendingPhoto?.file}
      action={pendingPhoto?.editingSaved ? "저장" : pendingPhoto?.baseEntry ? "교체" : "첨부"}
      onCancel={() => setPendingPhoto(null)} onDone={attachPhoto} /></KeepWhileClosing>}
    {entry ? (
      <TossPressable accessibilityLabel="사진 크게 보기" scaleTo={1} disabled={locked || !!pendingPhoto} onPress={() => setViewing(entry.id)}
        style={{ ...center, aspectRatio: 1.2, width: "100%", borderRadius: 2, overflow: "hidden", backgroundColor: c.surfaceTint }}>
        <Picture id={entry.id} large canDownload={canDownload} />
      </TossPressable>
    ) : null}
    {(WEB || viewerOpen) && <KeepWhileClosing visible={viewerOpen}>{viewerOpen ? <PhotoViewer visible key={entry.id} {...{ date, owner, slotKey: key, entry, canDownload, getLatest, onChange }} onClose={() => setViewing("")} /> : null}</KeepWhileClosing>}
    <Field
      left={<PlaceIcon size={15} color={place.trim() ? c.greenDark : c.gray} />}
      accessibilityLabel={(owner ? owner + " " : "") + "장소"}
      placeholder="장소"
      value={place}
      editable={!busy}
      onChangeText={setPlace}
      maxLength={60}
    />
    <Field accessibilityLabel={(owner ? owner + " " : "") + "하루 메모"} placeholder={entry || pendingPhoto ? "이날 기억에 남는 일은?" : "이날 기억에 남는 일은? (사진과 함께 저장돼요)"}
      value={note} editable={!busy} onChangeText={setNote} maxLength={100} multiline style={{ minHeight: 56 }} />
    {dirty && <PageIn trigger="save"><TossButton solid disabled={locked} title="저장" onPress={saveEntry} /></PageIn>}
    {entry ? (
      <View style={row}>
        <TossButton style={{ flex: 1 }} small icon="edit-2" disabled={locked || !!pendingPhoto} onPress={editSavedPhoto}
          title={busy === "load" ? "불러오는 중…" : "사진 편집"} />
        <TossButton style={{ flex: 1 }} small icon="camera" disabled={locked} onPress={pickForEdit}
          title="사진 바꾸기" />
      </View>
    ) : (
      <TossButton icon="camera" solid disabled={locked} onPress={pickForEdit}
        title={owner === TOGETHER_OWNER ? "둘이 함께 한 장 남기기" : today ? "오늘의 한 장 남기기" : "사진 한 장 남기기"} />
    )}
    {entry && (!owner || owner === TOGETHER_OWNER) && !pendingPhoto && <View style={row}>
      {(owner ? PHOTO_OWNERS : DAILY_OWNERS).map(name => {
        const occupied = taken.includes(name);
        const buttonTitle = occupied
          ? `${name} 있음`
          : name === TOGETHER_OWNER
            ? "둘이 함께로"
            : `${name} 사진으로`;
        return <TossButton key={name} small style={{ flex: 1 }}
          title={buttonTitle}
          disabled={locked || occupied}
          onPress={() => assign(name)} />;
      })}
    </View>}
    {canConvertTogether && entry && !pendingPhoto && !locked && (
      <TossPressable
        accessibilityLabel="둘이 함께로 바꾸기"
        onPress={() => assign(TOGETHER_OWNER)}
        hoverBg={c.greenSoft}
        style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", paddingHorizontal: 10, minHeight: 40, borderRadius: 8, backgroundColor: c.surfaceTint }}
      >
        <Text style={label(12, c.greenDark)}>둘이 함께로 바꾸기</Text>
      </TossPressable>
    )}
    {!!error && <PageIn trigger={error}><Text accessibilityRole="alert" style={label(13, c.danger)}>{error}</Text></PageIn>}
    {entry && !pendingPhoto && <Comments key={photoId(entry)} photo={photoId(entry)} who={owner || "미분류"}
      list={commentsOf({ photoComments: comments }, photoId(entry))} tools={commentTools} />}
  </PageIn>;
}

function DailyDateSheet({ visible, value, today, owner, slots, onPick, onClose }) {
  const { width } = useWindowDimensions();
  const mobile = width < 620;
  const todayParsed = parseYmd(today) || { y: 2026, m: 0, d: 1 };
  const [cursor, setCursor] = useState(() => {
    const p = parseYmd(value);
    return p && value <= today ? { y: p.y, m: p.m } : { y: todayParsed.y, m: todayParsed.m };
  });
  const isCurrentMonth = cursor.y > todayParsed.y || (cursor.y === todayParsed.y && cursor.m >= todayParsed.m);
  const yearChoices = useMemo(() => {
    const list = Array.from({ length: 6 }, (_, i) => todayParsed.y - i);
    const p = parseYmd(value);
    if (p && p.y <= todayParsed.y && !list.includes(p.y)) list.push(p.y);
    return list.sort((a, b) => b - a);
  }, [todayParsed.y, value]);
  const cells = useMemo(() => {
    const firstDow = new Date(Date.UTC(cursor.y, cursor.m, 1)).getUTCDay();
    const totalDays = new Date(Date.UTC(cursor.y, cursor.m + 1, 0)).getUTCDate();
    const arr = [];
    for (let i = 0; i < firstDow; i++) arr.push(null);
    for (let d = 1; d <= totalDays; d++) arr.push(toYmd(cursor.y, cursor.m, d));
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [cursor.y, cursor.m]);
  const shiftMonth = (delta) => {
    setCursor((prev) => {
      const dt = new Date(Date.UTC(prev.y, prev.m + delta, 1));
      const y = dt.getUTCFullYear(), m = dt.getUTCMonth();
      if (y > todayParsed.y || (y === todayParsed.y && m > todayParsed.m)) return prev;
      return { y, m };
    });
  };
  return (
    <Sheet
      visible={visible}
      bottom={mobile}
      onClose={onClose}
      onDismiss={onClose}
      dismissLabel="날짜 선택 닫기"
      containerStyle={{ padding: mobile ? 0 : 16 }}
      panelStyle={{
        width: "100%",
        maxWidth: 400,
        backgroundColor: c.surface,
        borderRadius: mobile ? 20 : 18,
        borderBottomLeftRadius: mobile ? 0 : 18,
        borderBottomRightRadius: mobile ? 0 : 18,
        borderWidth: 2,
        borderColor: c.ink,
        padding: 16,
        paddingTop: mobile ? 20 : 16,
        paddingBottom: 22,
        gap: 12,
      }}
    >
      <View style={{ ...row, justifyContent: "space-between" }}>
        <Text style={{ fontSize: 18, fontWeight: "800", color: c.ink }}>사진 날짜 선택</Text>
        <TossPressable accessibilityLabel="날짜 선택 닫기" onPress={onClose} hoverBg={c.bg}
          style={{ width: 44, height: 44, borderRadius: 22, ...center }}>
          <Icon name="x" size={20} color={c.inkSub} />
        </TossPressable>
      </View>

      <CategoryStrip gap={6} prevLabel="이전 연도" nextLabel="다음 연도">
        {yearChoices.map((yr) => {
          const active = cursor.y === yr;
          return (
            <TossPressable
              key={yr}
              accessibilityLabel={`${yr}년으로 이동`}
              accessibilityState={{ selected: active }}
              onPress={() => setCursor((prev) => ({
                y: yr,
                m: yr === todayParsed.y && prev.m > todayParsed.m ? todayParsed.m : prev.m,
              }))}
              style={{
                minHeight: 36,
                paddingHorizontal: 11,
                borderRadius: 10,
                ...center,
                backgroundColor: active ? c.gold : c.inputBg,
                borderWidth: active ? 1.5 : 0,
                borderColor: c.ink,
              }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: "700", color: active ? c.ink : c.inkSub, fontVariant: ["tabular-nums"] }}>
                {yr}년
              </Text>
            </TossPressable>
          );
        })}
      </CategoryStrip>

      <View style={{ ...row, justifyContent: "space-between" }}>
        <TossPressable accessibilityLabel="이전 달" onPress={() => shiftMonth(-1)} hoverBg={c.inputBg}
          style={{ width: 44, height: 44, borderRadius: 12, ...center, backgroundColor: c.surfaceTint }}>
          <Icon name="chevron-left" size={18} color={c.ink} />
        </TossPressable>
        <View style={{ ...row, gap: 6 }}>
          <Text style={{ fontSize: 16, fontWeight: "800", color: c.ink, fontVariant: ["tabular-nums"] }}>
            {cursor.y}년 {cursor.m + 1}월
          </Text>
          {!isCurrentMonth && (
            <TossPressable accessibilityLabel="이번 달로 이동" onPress={() => setCursor({ y: todayParsed.y, m: todayParsed.m })}
              style={{ paddingHorizontal: 9, minHeight: 30, borderRadius: 99, ...center, backgroundColor: c.greenSoft }}>
              <Text style={label(11.5, c.greenDark)}>오늘</Text>
            </TossPressable>
          )}
        </View>
        <TossPressable accessibilityLabel="다음 달" disabled={isCurrentMonth} onPress={() => shiftMonth(1)} hoverBg={c.inputBg}
          style={{ width: 44, height: 44, borderRadius: 12, ...center, backgroundColor: c.surfaceTint, opacity: isCurrentMonth ? 0.3 : 1 }}>
          <Icon name="chevron-right" size={18} color={c.ink} />
        </TossPressable>
      </View>

      <View style={{ flexDirection: "row" }}>
        {WEEKDAYS.map((w, idx) => (
          <View key={w} style={{ flex: 1, alignItems: "center", paddingVertical: 2 }}>
            <Text style={{ fontSize: 12, fontWeight: "700", color: idx === 0 ? c.danger : idx === 6 ? "#28768A" : c.gray }}>
              {w}
            </Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 2 }}>
        {Array.from({ length: cells.length / 7 }, (_, wi) => (
          <View key={wi} style={{ flexDirection: "row" }}>
            {cells.slice(wi * 7, wi * 7 + 7).map((ymd, di) => {
              if (!ymd) return <View key={di} style={{ flex: 1, height: 42 }} />;
              const dayNum = Number(ymd.slice(8, 10));
              const selected = ymd === value;
              const isToday = ymd === today;
              const isFuture = ymd > today;
              const occupied = (slots.get(dailyKey(ymd, owner)) || []).length > 0;
              return (
                <TossPressable
                  key={ymd}
                  disabled={isFuture}
                  accessibilityLabel={isFuture ? `${ymd} (오늘 이후 선택 불가)` : `${ymd}${occupied ? " 이미 사진 있음" : ""}`}
                  accessibilityState={{ disabled: isFuture, selected }}
                  onPress={() => onPick(ymd)}
                  hoverBg={selected ? c.gold : c.surfaceTint}
                  style={{ flex: 1, height: 42, ...center, opacity: isFuture ? 0.28 : 1 }}
                >
                  <View style={{
                    width: 36,
                    height: 36,
                    borderRadius: 18,
                    ...center,
                    backgroundColor: selected ? c.gold : isToday ? c.greenSoft : "transparent",
                    borderWidth: selected ? 2 : 0,
                    borderColor: c.ink,
                  }}>
                    <Text style={{
                      fontSize: 13.5,
                      fontWeight: selected || isToday ? "800" : "600",
                      color: selected ? c.ink : di === 0 ? c.danger : di === 6 ? "#28768A" : c.ink,
                      fontVariant: ["tabular-nums"],
                    }}>
                      {dayNum}
                    </Text>
                    {occupied && (
                      <View pointerEvents="none" style={{
                        position: "absolute", bottom: 3, width: 5, height: 5, borderRadius: 2.5,
                        backgroundColor: selected ? c.ink : c.greenDark,
                      }} />
                    )}
                  </View>
                </TossPressable>
              );
            })}
          </View>
        ))}
      </View>

      <View style={{ ...row, justifyContent: "space-between", paddingTop: 4, borderTopWidth: 1, borderColor: c.line }}>
        <View style={{ ...row, gap: 5 }}>
          <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: c.greenDark }} />
          <Text style={{ fontSize: 12, fontWeight: "600", color: c.inkSub }}>이미 사진이 있는 날</Text>
        </View>
        {value !== today && (
          <TossPressable accessibilityLabel="오늘 날짜로 선택" onPress={() => onPick(today)} hoverBg={c.greenSoft}
            style={{ minHeight: 36, paddingHorizontal: 10, borderRadius: 9, ...center, backgroundColor: c.surfaceTint }}>
            <Text style={label(12.5, c.greenDark)}>오늘로 선택</Text>
          </TossPressable>
        )}
      </View>
    </Sheet>
  );
}

export default function DailyPhotos({ entries, canDownload, uploads, getData, getLatest, onChange, onEditingChange, comments, onAddComment, onRemoveComment }) {
  const [today, setToday] = useState(() => localDay());
  const [date, select] = useState(today);
  // null은 아직 앨범을 연 적이 없다는 뜻이다. 화면이 처음 열릴 때 달력이 겹쳐 움직이지 않게 구분한다.
  const [recap, setRecap] = useState(null);
  const [drafts] = useState(() => new Map());
  const [commentDrafts] = useState(() => new Map());
  // 장소·메모와 댓글은 사진별로 보관한다. 날짜나 앨범을 바꿔도 이 화면을 나갈 때까지 유지한다.
  // 댓글 작성자는 이 기기에서 마지막으로 고른 사람이다. 저장소를 못 써도 화면은 그대로 쓴다.
  // null은 아직 읽는 중이다. 읽기 전에는 고르라는 안내를 띄우지 않고, 그사이 고른 값이 우선한다.
  const [author, setAuthor] = useState(null);
  useEffect(() => {
    AsyncStorage.getItem(authorKey)
      .then(saved => setAuthor(chosen => chosen || (PHOTO_OWNERS.includes(saved) ? saved : "")))
      .catch(() => setAuthor(chosen => chosen || ""));
  }, []);
  const chooseAuthor = name => {
    setAuthor(name);
    AsyncStorage.setItem(authorKey, name).catch(() => {});
  };
  const [view, setView] = useState(ALL_PHOTOS);
  const [conflictMsg, setConflictMsg] = useState("");
  const [batchNotice, setBatchNotice] = useState({ ok: "", error: "" });

  // 날짜 자동 분류 일괄 업로드 상태
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [batchItems, setBatchItems] = useState([]);
  const [batchOwner, setBatchOwner] = useState(TOGETHER_OWNER);
  const [batchBusy, setBatchBusy] = useState(""); // "" | "pick" | "inspect" | "save"
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [editingUid, setEditingUid] = useState("");
  const [datePickingUid, setDatePickingUid] = useState("");
  const batchUrlsRef = useRef([]);
  const batchMountedRef = useRef(true);
  const batchPickingRef = useRef(false);
  const committingRef = useRef(false);
  // 새로 고르거나 비울 때마다 올려, 이전 묶음의 작업이 새 묶음이나 저장 상태를 건드리지 못하게 한다.
  const batchGenRef = useRef(0);
  const [editingCards, setEditingCards] = useState({});
  const handleCardEditing = useCallback((cardKey, editing) => {
    setEditingCards(prev => ({ ...prev, [cardKey]: editing }));
  }, []);
  const photoEditing = batchItems.length > 0 || !!batchBusy || Object.values(editingCards).some(Boolean);
  useEffect(() => {
    if (!photoEditing) return undefined;
    onEditingChange?.(true);
    return () => onEditingChange?.(false);
  }, [photoEditing, onEditingChange]);

  useEffect(() => {
    batchMountedRef.current = true;
    const timer = setInterval(() => setToday(localDay()), 30000);
    return () => {
      batchMountedRef.current = false;
      clearInterval(timer);
      if (batchPickingRef.current) cancelPicking();
      batchUrlsRef.current.forEach(revokePreviewUrl);
      batchUrlsRef.current = [];
    };
  }, []);

  const clearBatch = () => {
    setConfirmCancel(false);
    batchGenRef.current++;
    batchUrlsRef.current.forEach(revokePreviewUrl);
    batchUrlsRef.current = [];
    setBatchItems([]);
    setEditingUid("");
    setDatePickingUid("");
    setBatchProgress({ done: 0, total: 0 });
  };

  // 사용자가 목록을 버리면 지난 실패 안내도 지운다. 담기에 성공했다는 안내는 남긴다.
  const cancelBatch = () => {
    clearBatch();
    setBatchNotice(notice => ({ ...notice, error: "" }));
  };

  const plannedBatch = useMemo(() => planDailyBatch(batchItems, entries, today), [batchItems, entries, today]);
  const editingItem = batchItems.find(x => x.uid === editingUid);
  const datePickingItem = batchItems.find(x => x.uid === datePickingUid);
  const batchLocating = batchItems.some(x => x.locating);
  const uploadableCount = plannedBatch.filter(x => x.willUpload).length;

  const startAutoUpload = async () => {
    if (batchBusy === "inspect" || batchBusy === "save" || committingRef.current) return;
    const gen = ++batchGenRef.current;
    const alive = () => batchMountedRef.current && batchGenRef.current === gen;
    setBatchNotice({ ok: "", error: "" });
    batchPickingRef.current = true;
    const inspected = [];
    try {
      const files = await pickPhotos(() => {}, true);
      if (batchGenRef.current !== gen) return;
      batchPickingRef.current = false;
      if (!files.length || !alive()) return;
      setBatchBusy("inspect");
      const defaultOwner = view === ALL_PHOTOS ? batchOwner : view;
      setBatchOwner(defaultOwner);
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const meta = await inspectPhotoFile(file, today);
        if (!alive()) return;
        const previewUrl = makePreviewUrl(file);
        if (previewUrl) batchUrlsRef.current.push(previewUrl);
        inspected.push({
          uid: `b-${gen}-${i}`,
          file,
          previewUrl,
          date: meta.date || today,
          dateSource: meta.source,
          gps: meta.gps,
          edit: null,
          owner: defaultOwner,
          customOwner: false,
          place: "",
          placeSource: "",
          placeEdited: false,
          locating: true,
          note: "",
          overwrite: false,
          overwriteTarget: null,
          issue: "",
        });
      }
      inspected.sort((a, b) => b.date.localeCompare(a.date));
      setBatchItems(inspected);
      void locateBatch(inspected, alive);
    } catch {
      if (alive()) {
        clearBatch();
        setBatchBusy("");
        setBatchNotice({ ok: "", error: "사진을 불러오지 못했어요. 다시 시도해 주세요." });
      }
      return;
    } finally {
      if (batchGenRef.current === gen) {
        batchPickingRef.current = false;
        if (batchMountedRef.current) {
          setBatchBusy("");
        }
      }
    }
  };

  // 각 사진의 장소를 백그라운드에서 자동 채우되, 같은 좌표/날짜는 중복 조회하지 않는다. 화면 잠금(batchBusy)은 건드리지 않는다.
  const locateBatch = async (inspected, alive) => {
    const trips = getData?.()?.destinations || [];
    const placeCache = new Map();
    for (const item of inspected) {
      const cacheKey = item.gps ? `${item.gps[0].toFixed(3)},${item.gps[1].toFixed(3)}` : `date:${item.date}`;
      if (!placeCache.has(cacheKey)) {
        const found = await resolvePhotoPlace({ gps: item.gps, date: item.date, trips }).catch(() => ({ place: "", source: "" }));
        if (!alive()) return;
        placeCache.set(cacheKey, found);
      }
      const detected = placeCache.get(cacheKey);
      setBatchItems(prev => prev.map(x => {
        if (x.uid !== item.uid) return x;
        if (x.placeEdited || x.place.trim()) return { ...x, locating: false };
        // 여행 지역은 날짜에 따라 다르므로, 캐시나 옛 날짜의 값 대신 지금 날짜로 다시 구한다.
        const byGps = detected.source === "gps";
        const found = byGps ? detected.place : tripPlaceForDate(trips, x.date) || "";
        return { ...x, locating: false, place: found.slice(0, 60), placeSource: byGps ? "gps" : "trip" };
      }));
    }
  };

  // 날짜나 올릴 곳이 바뀌면 이전 칸에 대한 교체 동의와 실패 사유는 더 이상 맞지 않는다.
  const resetConsent = { overwrite: false, overwriteTarget: null, issue: "" };
  const applyBatchDefaultOwner = (nextOwner) => {
    if (batchOwner === nextOwner) return;
    setBatchOwner(nextOwner);
    setBatchItems(prev => prev.map(x => (
      x.customOwner || x.owner === nextOwner
        ? x
        : { ...x, owner: nextOwner, ...resetConsent }
    )));
  };

  const updateBatchItem = (uid, patch) => {
    setBatchItems(prev => prev.map(x => (x.uid === uid ? { ...x, ...patch } : x)));
  };

  const pickBatchDate = (item, nextDate) => {
    const placePatch = (!item.gps || item.placeSource === "trip") && !item.placeEdited
      ? { place: dated(nextDate) ? tripPlaceForDate(getData?.()?.destinations || [], nextDate) : "" }
      : {};
    updateBatchItem(item.uid, { date: nextDate, dateSource: "manual", ...placePatch, ...resetConsent });
    setDatePickingUid("");
  };

  const applyBatchEdit = async edit => {
    const { uid, file, previewUrl: oldUrl } = editingItem;
    const gen = batchGenRef.current;
    const previewUrl = await createEditedPreview(file, edit);
    if (!previewUrl) throw Error("preview failed");
    if (!batchMountedRef.current || batchGenRef.current !== gen) return revokePreviewUrl(previewUrl);
    revokePreviewUrl(oldUrl);
    batchUrlsRef.current = [...batchUrlsRef.current.filter(u => u !== oldUrl), previewUrl];
    updateBatchItem(uid, { previewUrl, edit });
    setEditingUid("");
  };

  const removeBatchItem = (uid) => {
    const remaining = batchItems.filter(x => x.uid !== uid);
    if (remaining.length === 0) {
      cancelBatch();
      return;
    }
    if (editingUid === uid) setEditingUid("");
    if (datePickingUid === uid) setDatePickingUid("");
    const target = batchItems.find(x => x.uid === uid);
    if (target?.previewUrl) {
      revokePreviewUrl(target.previewUrl);
      batchUrlsRef.current = batchUrlsRef.current.filter(u => u !== target.previewUrl);
    }
    setBatchItems(prev => prev.filter(x => x.uid !== uid));
  };

  const commitBatchUpload = async () => {
    // 화면이 잠기기 전에 두 번 눌려도 한 번만 저장한다.
    if (committingRef.current) return;
    const targets = plannedBatch.filter(x => x.willUpload);
    if (!targets.length) return;
    const currentCount = photoIds(getLatest()).size;
    const netAdds = targets.filter(x => !x.hasExisting).length;
    if (currentCount + netAdds > MAX_PHOTOS) {
      setBatchNotice({ ok: "", error: "사진은 최대 2,000장까지 남길 수 있어요. 오래된 사진을 정리해 주세요." });
      return;
    }
    committingRef.current = true;
    setDatePickingUid("");
    setBatchBusy("save");
    setBatchProgress({ done: 0, total: targets.length });
    setBatchNotice({ ok: "", error: "" });
    const stored = []; // { item, id }
    const issues = new Map(); // uid -> 사유
    let quotaExceeded = false;
    const quotaMsg = "기기 저장 공간이 부족해요. 오래된 사진이나 브라우저 데이터를 정리해 주세요.";
    // 비어 있거나, 교체에 동의할 때 본 바로 그 사진과 메모·장소일 때만 담는다.
    const unchanged = (item, prevEntry) => {
      const seen = entries[item.key];
      return seen?.id === prevEntry.id && (seen.note || "") === (prevEntry.note || "") && (seen.place || "") === (prevEntry.place || "");
    };
    const canPlace = (item, prevEntry) => !prevEntry ||
      (item.overwrite && item.overwriteTarget?.key === item.key && item.overwriteTarget.id === prevEntry.id && unchanged(item, prevEntry));
    try {
      for (let i = 0; i < targets.length; i++) {
        // 화면을 떠났으면 새로 담지 않고, 이미 담은 사진까지만 기록에 남긴다.
        if (!batchMountedRef.current) break;
        setBatchProgress({ done: i, total: targets.length });
        try {
          const { id } = await addPhoto(targets[i].file, { edit: targets[i].edit });
          stored.push({ item: targets[i], id });
        } catch (error) {
          if (error?.name === "QuotaExceededError") {
            quotaExceeded = true;
            for (let j = i; j < targets.length; j++) {
              issues.set(targets[j].uid, "저장 공간이 부족해 담지 못했어요.");
            }
            break;
          }
          issues.set(targets[i].uid, "담지 못했어요. 다시 시도해 주세요.");
        }
      }
      // 여러 장을 담는 동안 다른 기기에서 먼저 올렸을 수 있어, 기록에 넣기 직전에 한꺼번에 확인한다.
      const latestMap = getLatest().dailyPhotos || {}, latestSlots = groupDaily(latestMap);
      const changes = {}, replacedIds = [], rejectedIds = [], saved = [];
      for (const { item, id } of stored) {
        const prevEntry = latestMap[item.key] || latestSlots.get(item.slot)?.[0]?.entry;
        if (!canPlace(item, prevEntry)) {
          rejectedIds.push(id);
          issues.set(item.uid, "그사이 이 칸의 기록이 바뀌어 건너뛰었어요");
          continue;
        }
        if (prevEntry?.id) replacedIds.push(prevEntry.id);
        const cleanPlace = item.place.trim().slice(0, 60);
        changes[item.key] = {
          id,
          note: item.note.trim().slice(0, 100),
          ...(cleanPlace ? { place: cleanPlace } : {}),
        };
        saved.push(item);
      }
      if (saved.length) onChange(changes);
      const unused = [...replacedIds, ...rejectedIds];
      if (unused.length) removePhotos(unused).catch(() => {});
      if (!batchMountedRef.current) return;

      const remaining = batchItems.length - saved.length;
      if (!remaining) {
        clearBatch();
      } else {
        // 담은 사진만 목록에서 빼고, 나머지는 사유와 함께 남겨 바로 고치거나 다시 올릴 수 있게 한다.
        const savedUids = new Set(saved.map(x => x.uid));
        const savedUrls = new Set(saved.map(x => x.previewUrl));
        savedUrls.forEach(revokePreviewUrl);
        batchUrlsRef.current = batchUrlsRef.current.filter(u => !savedUrls.has(u));
        setBatchItems(prev => prev.filter(x => !savedUids.has(x.uid))
          .map(x => ({ ...x, issue: issues.get(x.uid) || "" })));
      }
      let ok = "";
      if (saved.length) {
        const uniqueDates = [...new Set(saved.map(x => x.date))].sort().reverse();
        select(uniqueDates[0]);
        const previewDates = uniqueDates.slice(0, 3).map(d => `${Number(d.slice(5, 7))}월 ${Number(d.slice(8, 10))}일`).join(", ");
        const more = uniqueDates.length > 3 ? ` 외 ${uniqueDates.length - 3}일` : "";
        ok = `${saved.length}장을 담았어요 (${previewDates}${more})`;
      }
      setBatchNotice({
        ok,
        error: quotaExceeded
          ? quotaMsg
          : remaining
            ? `${remaining}장은 올리지 못했어요. 위에서 확인해 주세요.`
            : "",
      });
    } catch (error) {
      if (batchMountedRef.current) {
        setBatchNotice({
          ok: "",
          error: error?.name === "QuotaExceededError"
            ? quotaMsg
            : "사진을 담지 못했어요. 저장 공간을 확인하거나 다시 시도해 주세요.",
        });
      }
    } finally {
      committingRef.current = false;
      if (batchMountedRef.current) setBatchBusy("");
    }
  };

  const [year, month] = date.split("-").map(Number);
  const prefix = date.slice(0, 7);
  const start = new Date(year, month - 1, 1).getDay();
  const length = new Date(year, month, 0).getDate();
  const dates = Array.from({ length }, (_, i) => prefix + "-" + pad(i + 1));
  const slots = useMemo(() => groupDaily(entries), [entries]);
  const inSlot = (day, owner) => slots.get(dailyKey(day, owner)) || [];
  // 한 날짜 안에서는 함께, 세현, 장금, 미분류 순서다.
  const photosOn = day => [...DAILY_OWNERS, ""]
    .filter(owner => view === ALL_PHOTOS || owner === view)
    .flatMap(owner => inSlot(day, owner).map(p => ({ day, owner, ...p })));
  const days = dates.map(day => ({ day, items: photosOn(day) }));
  const groups = days.filter(({ items }) => items.length);
  const photos = groups.flatMap(({ items }) => items);
  const count = owner => photos.filter(p => p.owner === owner).length;
  const summary = !photos.length
    ? "이번 달 첫 사진을 남겨보세요"
    : view === ALL_PHOTOS
      ? [
          ...DAILY_OWNERS.filter(name => count(name) > 0).map(name => `${name} ${count(name)}장`),
          ...(count("") > 0 ? [`미분류 ${count("")}장`] : []),
        ].join(", ")
      : `${view} ${photos.length}장`;
  const current = prefix >= today.slice(0, 7);
  const move = delta => {
    const first = localDay(new Date(year, month - 1 + delta, 1));
    const target = first.slice(0, 7);
    const recorded = Object.keys(entries).map(parseDailyKey)
      .filter(p => p && p.date.startsWith(target) && (view === ALL_PHOTOS || p.owner === view)).map(p => p.date);
    select(target === today.slice(0, 7) ? today : recorded.sort().pop() || first);
    setConflictMsg("");
  };
  const open = day => { select(day); setRecap(prev => prev && false); setConflictMsg(""); };

  const hasTogether = inSlot(date, TOGETHER_OWNER).length > 0;
  const soloRecorded = PHOTO_OWNERS.filter(name => inSlot(date, name).length > 0);
  // 칸이 늘 같은 자리에 있어야 쓰던 글이 사라지지 않는다. 미분류는 사진이 있을 때만 보여 준다.
  const owners = view !== ALL_PHOTOS ? [view] : [...(inSlot(date, "").length ? [""] : []), ...DAILY_OWNERS];
  const taken = DAILY_OWNERS.filter(name => inSlot(date, name).length > 0);

  const handleAssigned = (targetOwner) => {
    if (targetOwner === TOGETHER_OWNER) {
      if (PHOTO_OWNERS.includes(view)) setView(TOGETHER_OWNER);
    } else if (PHOTO_OWNERS.includes(targetOwner)) {
      if (view === TOGETHER_OWNER) setView(targetOwner);
    }
  };

  const { setFocused, scrollProps } = useReplyScroll();
  const commentTools = { author, chooseAuthor, drafts: commentDrafts, getLatest, onAdd: onAddComment, onRemove: onRemoveComment, setFocused };

  return <ScrollView {...scrollProps} style={{ flex: 1, backgroundColor: c.bg }} keyboardShouldPersistTaps="handled">
    <View style={{ width: "100%", maxWidth: 540, alignSelf: "center", gap: 18 }}>
      <Strip title={recap ? "이달의 앨범" : "우리의 사진일기"} code={recap ? "PHOTO ALBUM" : "PHOTO DIARY"} icon="camera" color={c.coral}/>

      {/* 사진 한 번에 올리기 (촬영일·장소 자동 분류 + 미리보기 확인) */}
      <View style={{ ...card, gap: 10 }}>
        {batchItems.length === 0 ? (
          <>
            <TossButton
              solid
              icon="camera"
              disabled={!!batchBusy}
              title={batchBusy === "inspect" ? "사진 불러오는 중…" : "사진 올리기"}
              onPress={startAutoUpload}
            />
            <Text style={{ fontSize: 12.5, fontWeight: "600", color: c.inkSub, lineHeight: 18 }}>
              촬영한 날짜에 맞춰 달력에 정리해요.
            </Text>
          </>
        ) : (
          <PageIn trigger="batch" style={{ gap: 12 }}>
            <Text style={label(15, c.ink)}>선택한 사진 {batchItems.length}장 확인</Text>
            {batchItems.length > 1 && <View style={{ ...row, justifyContent: "space-between", flexWrap: "wrap" }}>
              <Text style={label(12.5, c.inkSub)}>누구의 사진</Text>
              <View style={{ flexDirection: "row", backgroundColor: c.inputBg, borderRadius: 10, padding: 3, gap: 3 }}>
                {DAILY_OWNERS.map(o => {
                  const active = batchOwner === o;
                  return <TossPressable
                    key={o}
                    accessibilityLabel={"누구의 사진 " + o}
                    accessibilityState={{ selected: active }}
                    disabled={batchBusy === "save"}
                    onPress={() => applyBatchDefaultOwner(o)}
                    style={{ ...tapArea, borderRadius: 8, backgroundColor: active ? c.gold : "transparent" }}
                  >
                    <Text style={label(12, active ? c.ink : c.inkSub)}>{o}</Text>
                  </TossPressable>;
                })}
              </View>
            </View>}

            <View style={{ gap: 10 }}>
              {plannedBatch.map((item, index) => {
                const name = `${index + 1}번째 사진${item.validDate ? " " + item.date : ""}`;
                const isFuture = !!(item.isFuture || (dated(item.date) && item.date > today));
                return <View key={item.uid} style={{ backgroundColor: c.surfaceTint, borderRadius: 12, padding: 10, gap: 8 }}>
                  <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                    <TossPressable accessibilityLabel={name + " 사진 편집"} disabled={batchBusy === "save"} onPress={() => setEditingUid(item.uid)}
                      style={{ width: 60, height: 60, flexShrink: 0, borderRadius: 8, overflow: "hidden", backgroundColor: c.line, ...center }}>
                      {item.previewUrl ? (
                        <Image source={{ uri: item.previewUrl }} resizeMode="cover" style={{ width: 60, height: 60 }} />
                      ) : (
                        <Icon name="camera" size={20} color={c.gray} />
                      )}
                      {!!item.edit && <View style={{ position: "absolute", left: 0, right: 0, top: 0, backgroundColor: c.greenDark, paddingVertical: 1 }}>
                        <Text style={{ ...label(9.5, "white"), textAlign: "center" }}>편집됨</Text>
                      </View>}
                      <View pointerEvents="none" style={{
                        position: "absolute", right: 3, bottom: 3, width: 22, height: 22, borderRadius: 11,
                        backgroundColor: "rgba(57,47,38,0.78)", ...center,
                      }}>
                        <Icon name="edit-2" size={12} color="#FFFFFF" />
                      </View>
                    </TossPressable>
                    <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                      <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                        <TossPressable
                          accessibilityLabel={`${index + 1}번째 사진 날짜 선택 (${formatDateLabel(item.date)})`}
                          disabled={batchBusy === "save"}
                          onPress={() => setDatePickingUid(item.uid)}
                          hoverBg="#F5EBD6"
                          style={{
                            ...row,
                            gap: 6,
                            backgroundColor: c.surface,
                            borderRadius: 9,
                            borderWidth: 1.2,
                            borderColor: item.validDate && !isFuture ? c.line : c.danger,
                            paddingHorizontal: 10,
                            minHeight: 40,
                          }}
                        >
                          <Icon name="calendar" size={14} color={item.validDate && !isFuture ? c.greenDark : c.danger} />
                          <Text style={{
                            fontSize: 13.5,
                            fontWeight: "700",
                            color: item.validDate && !isFuture ? c.ink : c.danger,
                            fontVariant: ["tabular-nums"],
                          }}>
                            {formatDateLabel(item.date)}
                          </Text>
                          <Icon name="chevron-down" size={13} color={c.inkSub} />
                        </TossPressable>
                        <Text style={{ fontSize: 11, fontWeight: "700", color: c.greenDark }}>
                          {item.dateSource === "exif" ? "촬영일" : item.dateSource === "file" ? "파일 날짜" : item.dateSource === "manual" ? "직접 선택" : "오늘"}
                        </Text>
                      </View>
                      <Field
                        small
                        left={<PlaceIcon size={12} color={item.place.trim() ? c.greenDark : c.gray} />}
                        accessibilityLabel={name + " 장소"}
                        value={item.place}
                        editable={batchBusy !== "save"}
                        onChangeText={val => updateBatchItem(item.uid, { place: val, placeEdited: true })}
                        placeholder={item.locating ? "장소 찾는 중…" : "장소"}
                        maxLength={60}
                      />
                    </View>
                    <TossPressable
                      accessibilityLabel={name + " 제외"}
                      disabled={batchBusy === "save"}
                      onPress={() => removeBatchItem(item.uid)}
                      hoverBg={c.dangerSoft}
                      style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 8, ...center }}
                    >
                      <Icon name="x" size={15} color={c.inkSub} />
                    </TossPressable>
                  </View>

                  <Field
                    accessibilityLabel={name + " 설명"}
                    value={item.note}
                    editable={batchBusy !== "save"}
                    onChangeText={note => updateBatchItem(item.uid, { note })}
                    placeholder="이날 기억에 남는 일은?"
                    multiline
                    maxLength={100}
                    style={{ minHeight: 64 }}
                  />
                  <View style={{ ...row, justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      {DAILY_OWNERS.map(o => {
                        const active = item.owner === o;
                        return <TossPressable
                          key={o}
                          accessibilityLabel={`${name} 누구의 사진 ${o}`}
                          accessibilityState={{ selected: active }}
                          disabled={batchBusy === "save"}
                          onPress={() => {
                            if (item.owner === o) return;
                            updateBatchItem(item.uid, { owner: o, customOwner: true, ...resetConsent });
                          }}
                          style={{
                            ...tapArea,
                            borderRadius: 7,
                            backgroundColor: active ? c.gold : c.surface,
                          }}
                        >
                          <Text style={label(11.5, active ? c.ink : c.inkSub)}>{o}</Text>
                        </TossPressable>;
                      })}
                    </View>
                    {isFuture ? (
                      <Text style={label(11.5, c.danger)}>오늘 이후 날짜는 올릴 수 없어요</Text>
                    ) : !item.validDate ? (
                      <Text style={label(11.5, c.danger)}>날짜를 확인해 주세요</Text>
                    ) : item.duplicate ? (
                      <Text style={label(11.5, c.danger)}>날짜가 겹쳐 건너뛰어요</Text>
                    ) : item.hasExisting ? (
                      <TossPressable
                        accessibilityLabel={name + (item.overwrite ? " 기존 사진 유지로 바꾸기" : " 새 사진으로 교체")}
                        accessibilityState={{ selected: item.overwrite }}
                        disabled={batchBusy === "save"}
                        onPress={() => updateBatchItem(item.uid, item.overwrite
                          ? resetConsent
                          : { overwrite: true, overwriteTarget: { key: item.key, id: item.existingId }, issue: "" })}
                        style={{
                          ...tapArea,
                          flexDirection: "row",
                          gap: 5,
                          borderRadius: 8,
                          borderWidth: 1,
                          borderColor: item.overwrite ? c.warn : c.line,
                          backgroundColor: item.overwrite ? c.warnSoft : c.surface,
                        }}
                      >
                        <Icon name={item.overwrite ? "refresh" : "check-circle"} size={13} color={item.overwrite ? c.warn : c.inkSub} />
                        <Text style={label(11.5, item.overwrite ? c.warn : c.inkSub)}>
                          {item.overwrite ? "새 사진으로 교체" : "기존 사진 유지"}
                        </Text>
                      </TossPressable>
                    ) : null}
                  </View>
                  {!!item.issue && <Text style={label(12, c.danger)}>{item.issue}</Text>}
                </View>;
              })}
            </View>

            {batchLocating && <Text accessibilityRole="status" style={label(12.5, c.inkSub)}>
              장소를 찾고 있어요. 기다리지 않고 바로 올려도 돼요.
            </Text>}
            {confirmCancel ? <View style={{ gap: 10 }}>
              <Text accessibilityRole="alert" style={label(14, c.ink)}>선택한 사진 {batchItems.length}장과 입력한 내용을 목록에서 지울까요?</Text>
              <View style={row}>
                <TossButton style={{ flex: 1 }} title="계속 편집" onPress={() => setConfirmCancel(false)} />
                <TossButton style={{ flex: 1 }} danger title="목록 비우기" onPress={cancelBatch} />
              </View>
            </View> : <View style={row}>
              <TossButton style={{ flex: 1 }} title="취소" disabled={batchBusy === "save"} onPress={() => setConfirmCancel(true)} />
              <TossButton
                style={{ flex: 1 }}
                solid
                icon="check"
                disabled={batchBusy === "save" || uploadableCount === 0}
                title={batchBusy === "save"
                  ? `${batchProgress.total}장 중 ${batchProgress.done + 1}장 담는 중`
                  : `${uploadableCount}장 올리기`}
                onPress={commitBatchUpload}
              />
            </View>}
          </PageIn>
        )}
        {(WEB || editingItem) && <KeepWhileClosing visible={!!editingItem}><PhotoEditorModal key={editingUid} visible={!!editingItem} file={editingItem?.file} edit={editingItem?.edit}
          onCancel={() => setEditingUid("")} onSkip={() => removeBatchItem(editingItem.uid)} onDone={applyBatchEdit} /></KeepWhileClosing>}
        {(WEB || datePickingItem) && <KeepWhileClosing visible={!!datePickingItem}><DailyDateSheet key={datePickingUid} visible={!!datePickingItem}
          value={datePickingItem?.date || today} today={today} owner={datePickingItem?.owner || batchOwner} slots={slots}
          onPick={nextDate => datePickingItem && pickBatchDate(datePickingItem, nextDate)}
          onClose={() => setDatePickingUid("")} /></KeepWhileClosing>}
        {!!batchNotice.ok && <PageIn trigger={batchNotice.ok}><Text accessibilityRole="status" style={label(12.5, c.greenDark)}>{batchNotice.ok}</Text></PageIn>}
        {!!batchNotice.error && <PageIn trigger={batchNotice.error}><Text accessibilityRole="alert" style={label(12.5, c.danger)}>{batchNotice.error}</Text></PageIn>}
      </View>

      <View style={card}>
        <View style={row}>
          <TossPressable accessibilityLabel="이전 달" onPress={() => move(-1)} style={{ ...center, width: 38, height: 44 }}>
            <Icon name="chevron-left" size={19} color={c.ink} />
          </TossPressable>
          <Text style={{ ...display, fontSize: 21, paddingTop: 4 }}>{year}년 {month}월</Text>
          <TossPressable accessibilityLabel="다음 달" disabled={current} onPress={() => move(1)} style={{ ...center, width: 38, height: 44 }}>
            <Icon name="chevron-right" size={19} color={current ? c.line : c.ink} />
          </TossPressable>
          <View style={{ flex: 1 }} />
          <TossPressable onPress={() => open(today)} style={{ ...tapArea, minHeight: 44 }}><Text style={label(14, c.greenDark)}>오늘</Text></TossPressable>
        </View>
        <SegmentedControl options={[ALL_PHOTOS, ...DAILY_OWNERS]} value={view} onChange={setView} />
        <View style={{ ...row, justifyContent: "space-between" }}>
          <Text style={{ ...label(14, c.inkSub), flex: 1 }}>{summary}</Text>
          <TossButton small title={recap ? "달력 보기" : "앨범 보기"} onPress={() => setRecap(!recap)} />
        </View>
        {!recap && <PageIn trigger={prefix} skipFirst={recap === null} style={{ gap: 14 }}>
          <View style={{ flexDirection: "row" }}>
            {[..."일월화수목금토"].map((w, i) => <Text key={w} style={{ ...label(12, i === 0 ? c.danger : i === 6 ? "#28768A" : c.gray), flex: 1, textAlign: "center" }}>{w}</Text>)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {Array.from({ length: start }, (_, i) => <View key={i} style={{ width: "14.2857%" }} />)}
            {days.map(({ day, items }, i) => {
              const has = items.length > 0, selected = day === date;
              const isTogetherDay = items.some(p => p.owner === TOGETHER_OWNER);
              return <TossPressable key={day} accessibilityLabel={day + (has ? " " + items.map(p => p.owner || "미분류").join(", ") + " 사진 있음" : "")}
                accessibilityState={{ selected }} disabled={day > today && !has} onPress={() => open(day)} style={{ width: "14.2857%", padding: 1 }}>
                <View style={{ ...center, width: "100%", aspectRatio: 1, backgroundColor: selected ? c.gold : day === today ? c.greenSoft : c.surfaceTint,
                  borderRadius: 8, borderWidth: selected ? 2 : 0, borderColor: c.ink, overflow: "hidden", ...webTransition("background-color", TIME.press) }}>
                  {has && <View style={{ flexDirection: "row", width: "100%", height: "100%" }}>
                    {items.map(p => <View key={p.key} style={{ ...center, flex: 1, height: "100%", overflow: "hidden" }}>
                      <Picture id={p.entry.id} canDownload={canDownload} />
                    </View>)}
                  </View>}
                  {isTogetherDay && <View pointerEvents="none" style={{
                    position: "absolute", top: 3, left: 3, width: 7, height: 7, borderRadius: 3.5,
                    backgroundColor: c.gold, borderWidth: 1, borderColor: c.ink,
                  }} />}
                  <Text style={has ? { ...label(11, "white"), position: "absolute", bottom: 1, right: 2, backgroundColor: "#0008", paddingHorizontal: 4, borderRadius: 6 }
                    : label(14, day > today ? "#B5A78B" : selected || day === today ? c.greenDark : c.inkSub)}>{i + 1}</Text>
                </View>
              </TossPressable>;
            })}
          </View>
        </PageIn>}
      </View>
      {recap && <PageIn trigger={prefix + view}><Album {...{ groups, photos, view, canDownload, open, comments, getLatest, onChange }} tools={commentTools}/></PageIn>}
      {!!conflictMsg && <PageIn trigger={conflictMsg}><Text accessibilityRole="alert" style={label(13, c.danger)}>{conflictMsg}</Text></PageIn>}
      {!recap && <PageIn trigger={date} skipFirst={recap === null} style={{ gap: 18 }}>{owners.flatMap(owner => {
        // 두 기기가 동시에 올려 한 칸에 두 장이면 카드를 이어서 보여 준다. 비었으면 새로 올릴 카드 하나를 둔다.
        const slotKey = dailyKey(date, owner), found = inSlot(date, owner);
        return (found.length ? found : [{ key: slotKey }]).map(p => ({ owner, slotKey: p.key, entry: p.entry }));
      }).sort((a, b) => Number(!!b.entry) - Number(!!a.entry)).map(({ owner, slotKey, entry }) => {
        const canConvertTogether = PHOTO_OWNERS.includes(owner) && !hasTogether && soloRecorded.length === 1;
        return <DayCard
          key={slotKey}
          {...{ date, owner, slotKey, entry, taken, canConvertTogether, canDownload, getData, getLatest, onChange, drafts, comments, commentTools }}
          onAssigned={handleAssigned}
          onConflict={setConflictMsg}
          onEditingChange={handleCardEditing}
          today={today === date}
        />;
      })}</PageIn>}
      {!!(uploads.error || uploads.pending) && <Text style={label(13, c.inkSub)}>{uploads.error || "사진 동기화 중…"}</Text>}
    </View>
  </ScrollView>;
}
