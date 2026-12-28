import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Image, Platform, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";
import { Strip, display } from "./TravelArt";
import { theme as c, cardShadow, AppIcon as Icon, TossButton, TossPressable, SegmentedControl } from "./ui";
import { usePhotoUrl } from "./PhotoAlbum";
import PhotoEditorModal from "./PhotoEditorModal";
import {
  pickPhotos,
  cancelPicking,
  addPhoto,
  removePhotos,
  inspectPhotoFile,
  resolvePhotoPlace,
  createEditedPreview,
} from "./photoStore";
const {
  photoIds,
  MAX_PHOTOS,
  PHOTO_OWNERS,
  TOGETHER_OWNER,
  DAILY_OWNERS,
  ALL_PHOTOS,
  dailyKey,
  parseDailyKey,
  tripPlaceForDate,
  planDailyBatch,
} = require("./photos");

const WEB = Platform.OS === "web";
// 아이폰 Safari는 글자가 16보다 작은 입력칸을 누르면 화면을 확대한다.
const inputSize = size => (WEB ? 16 : size);
const pad = n => String(n).padStart(2, "0");
const localDay = (d = new Date()) => [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-");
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

function Picture({ id, canDownload, large }) {
  const { url, missing } = usePhotoUrl(id, large ? "full" : "thumb", canDownload);
  if (!url) return <Text style={label(12, c.gray)}>{missing && large ? "사진을 불러오지 못했어요. 연결을 확인해 주세요." : "…"}</Text>;
  return <Image source={{ uri: url }} resizeMode={large ? "contain" : "cover"}
    style={{ width: "100%", height: "100%" }} />;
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

function Album({ photos, view, canDownload, open }) {
  if (!photos.length) return <View style={{ ...center, gap: 12, paddingVertical: 16 }}>
    <EmptyAlbum/>
    <Text style={{ ...label(14, c.inkSub), textAlign: "center", lineHeight: 21 }}>
      이번 달은 아직 {view === ALL_PHOTOS ? "" : view + " "}사진이 없어요.{"\n"}달력에서 날짜를 고르면 사진을 올릴 수 있어요.
    </Text>
  </View>;
  const days = new Set(photos.map(p => p.day)).size;
  return <View style={{ gap: 12 }}>
    <View style={{ ...row, justifyContent: "space-between", paddingHorizontal: 4 }}>
      <Text style={{ ...display, fontSize: 20, paddingTop: 4 }}>이달의 앨범</Text>
      <Text style={label(13, c.greenDark)}>{days}일의 기록 · {photos.length}장</Text>
    </View>
    <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: 8 }}>
      {photos.map(({ day, owner, key, entry }, index) => {
        const ownerTag = owner === TOGETHER_OWNER ? "둘이 함께" : (owner || "주인 미정");
        const caption = Number(day.slice(-2)) + "일" + (view === ALL_PHOTOS ? " · " + ownerTag : "");
        const a11yLabel = [caption, entry.place, "사진 보기"].filter(Boolean).join(" ");
        return <TossPressable key={key} accessibilityLabel={a11yLabel}
          style={{ width: "50%", padding: 6, paddingTop: 10 }} onPress={() => open(day)}>
          <View style={{ ...printFrame, transform: [{ rotate: index % 2 ? "1deg" : "-1deg" }] }}>
            <View style={{ ...center, width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: c.surfaceTint }}>
              <Picture id={entry.id} canDownload={canDownload}/>
            </View>
            <Text style={label(13, c.greenDark)}>{caption}</Text>
            {!!entry.place && <View style={{ flexDirection: "row", alignItems: "center", gap: 3 }}>
              <PlaceIcon size={11} color={c.inkSub} />
              <Text numberOfLines={1} style={{ fontSize: 12, fontWeight: "600", color: c.inkSub, flexShrink: 1 }}>{entry.place}</Text>
            </View>}
            {!!entry.note && <Text numberOfLines={3} style={{ fontSize: 14, lineHeight: 20, color: c.ink }}>{entry.note}</Text>}
            <Tape owner={owner}/>
          </View>
        </TossPressable>;
      })}
    </View>
  </View>;
}

function ownerTitle(owner) {
  if (owner === TOGETHER_OWNER) return "둘이 함께한 한 장";
  if (owner) return owner + "의 한 장";
  return "주인 미정";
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

function DayCard({ date, owner, entry, taken, canConvertTogether, canDownload, getData, onChange, onAssigned, onConflict, onEditingChange, today }) {
  const key = dailyKey(date, owner);
  const [note, setNote] = useState(entry?.note || "");
  const [place, setPlace] = useState(entry?.place || "");
  const [pendingPhoto, setPendingPhoto] = useState(null); // { file, previewUrl, gps, edit, baseEntry }
  const [editing, setEditing] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState("");
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState("");
  const mountedRef = useRef(true);
  const pickingRef = useRef(false);
  const pendingUrlRef = useRef("");
  const savingRef = useRef(false);
  // 고를 때마다 번호를 올려, 취소한 사진의 장소가 늦게 도착해도 무시한다.
  const pickGenRef = useRef(0);
  const autoPlaceRef = useRef("");
  const placeTouchedRef = useRef(false);
  const draftRef = useRef({ note, place });
  const syncedRef = useRef({ id: entry?.id || "", note: entry?.note || "", place: entry?.place || "" });
  const [, m, d] = date.split("-").map(Number);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (pickingRef.current) cancelPicking();
      if (pendingUrlRef.current) {
        revokePreviewUrl(pendingUrlRef.current);
        pendingUrlRef.current = "";
      }
    };
  }, []);

  useEffect(() => { draftRef.current = { note, place }; }, [note, place]);

  const active = !!pendingPhoto || !!busy;
  useEffect(() => {
    if (!active) return undefined;
    onEditingChange?.(key, true);
    return () => onEditingChange?.(key, false);
  }, [active, key, onEditingChange]);

  // 외부 동기화나 배경 장소 채우기로 entry가 바뀌어도 사용자가 입력 중인 초안은 덮어쓰지 않는다.
  useEffect(() => {
    const prev = syncedRef.current;
    const nextId = entry?.id || "";
    const nextNote = entry?.note || "";
    const nextPlace = entry?.place || "";
    if (prev.id === nextId && prev.note === nextNote && prev.place === nextPlace) return;
    if (note === prev.note) setNote(nextNote);
    if (place === prev.place) setPlace(nextPlace);
    if (prev.id !== nextId) setConfirm(false);
    syncedRef.current = { id: nextId, note: nextNote, place: nextPlace };
  }, [entry?.id, entry?.note, entry?.place, note, place]);

  const buildEntry = (base, nextNote, nextPlace) => {
    const cleanNote = nextNote.trim();
    const cleanPlace = nextPlace.trim().slice(0, 60);
    return { id: base.id, note: cleanNote, ...(cleanPlace ? { place: cleanPlace } : {}) };
  };

  const sameEntry = (a, b) =>
    (a?.id || "") === (b?.id || "") &&
    (a?.note || "") === (b?.note || "") &&
    (a?.place || "") === (b?.place || "");

  const clearPending = () => {
    pickGenRef.current++;
    setLocating(false);
    // 직접 고치지 않은 자동 장소는 사진과 함께 거둔다.
    const autoPlace = autoPlaceRef.current;
    autoPlaceRef.current = "";
    if (autoPlace) setPlace(cur => (cur === autoPlace ? syncedRef.current.place : cur));
    if (pendingUrlRef.current) {
      revokePreviewUrl(pendingUrlRef.current);
      pendingUrlRef.current = "";
    }
    setPendingPhoto(null);
    setEditing(false);
  };

  const applyEdit = async edit => {
    const previewUrl = await createEditedPreview(pendingPhoto.file, edit);
    if (!previewUrl) throw Error("preview failed");
    if (!mountedRef.current) return revokePreviewUrl(previewUrl);
    revokePreviewUrl(pendingUrlRef.current);
    pendingUrlRef.current = previewUrl;
    setPendingPhoto(cur => cur && { ...cur, previewUrl, edit });
    setEditing(false);
  };

  // 모바일 사진 선택기에서 선택 취소 후 체크를 눌러 파일이 넘어오는 기기 오류에도 바로 저장되지 않도록 미리보기 확인 단계를 거친다.
  const pickForPreview = async () => {
    const baseEntry = entry;
    let released = false;
    setBusy("pick");
    pickingRef.current = true;
    setError("");
    try {
      const [file] = await pickPhotos(() => {}, false);
      pickingRef.current = false;
      if (!file || !mountedRef.current) return;
      if (!entry && photoIds(getData()).size >= MAX_PHOTOS) {
        setError("사진 보관 한도에 도달했어요. 사진을 정리해 주세요.");
        return;
      }
      clearPending();
      placeTouchedRef.current = false;
      const gen = pickGenRef.current;
      const previewUrl = makePreviewUrl(file);
      pendingUrlRef.current = previewUrl;
      const meta = await inspectPhotoFile(file, date);
      if (!mountedRef.current) {
        revokePreviewUrl(previewUrl);
        return;
      }
      setPendingPhoto({ file, previewUrl, gps: meta.gps, edit: null, baseEntry });
      // 장소를 찾는 동안에도 취소·올리기·편집과 입력을 바로 할 수 있게 한다.
      released = true;
      setBusy("");

      const hadEntry = !!entry;
      const initialPlace = place.trim();
      const shouldAutoLocate = (!hadEntry && !initialPlace) || (hadEntry && !initialPlace && !(entry?.place || "") && !!meta.gps);
      if (shouldAutoLocate) {
        setLocating(true);
        try {
          const detected = await resolvePhotoPlace({
            gps: meta.gps,
            date,
            trips: hadEntry ? [] : (getData()?.destinations || []),
          }).catch(() => "");
          if (mountedRef.current && pickGenRef.current === gen && detected && !placeTouchedRef.current) {
            const autoPlace = detected.slice(0, 60);
            autoPlaceRef.current = autoPlace;
            setPlace(cur => (cur.trim() ? cur : autoPlace));
          }
        } finally {
          if (mountedRef.current && pickGenRef.current === gen) setLocating(false);
        }
      }
    } catch {
      if (mountedRef.current) {
        setError("사진을 불러오지 못했어요. 다시 시도해 주세요.");
      }
    } finally {
      // 장소를 찾는 사이 시작한 저장이나 새로 고르기의 잠금은 건드리지 않는다.
      if (!released) {
        pickingRef.current = false;
        if (mountedRef.current) setBusy("");
      }
    }
  };

  const confirmUpload = async () => {
    if (!pendingPhoto || savingRef.current) return;
    savingRef.current = true;
    const { baseEntry } = pendingPhoto;
    setBusy("save");
    setError("");
    try {
      if (!baseEntry && photoIds(getData()).size >= MAX_PHOTOS) {
        setError("사진 보관 한도에 도달했어요. 사진을 정리해 주세요.");
        return;
      }
      const { id } = await addPhoto(pendingPhoto.file, { edit: pendingPhoto.edit });
      const latest = getData().dailyPhotos?.[key];
      // 고를 때 본 기록과 다르면 상대가 올린 사진일 수 있으므로 덮어쓰지 않는다.
      if (!mountedRef.current || !sameEntry(baseEntry, latest)) {
        await removePhotos([id]).catch(() => {});
        if (mountedRef.current) {
          clearPending();
          onConflict?.("그사이 이날의 기록이 바뀌어 새로 고른 사진을 담지 않았어요. 다시 확인해 주세요.");
        }
        return;
      }
      const savedEntry = buildEntry({ id }, draftRef.current.note, draftRef.current.place);
      onConflict?.("");
      onChange({ [key]: savedEntry });
      if (baseEntry) removePhotos([baseEntry.id]).catch(() => {});
      autoPlaceRef.current = "";
      clearPending();
    } catch {
      if (mountedRef.current) {
        setError("사진을 담지 못했어요. 저장 공간을 확인하거나 다른 사진으로 다시 시도해 주세요.");
      }
    } finally {
      savingRef.current = false;
      if (mountedRef.current) setBusy("");
    }
  };

  const assign = name => {
    const target = dailyKey(date, name), latest = getData().dailyPhotos || {};
    // 화면이 바뀌기 전에 도착한 사진·메모·장소를 덮어쓰지 않는다.
    if (latest[target] || !sameEntry(entry, latest[key])) return setError("그사이 기록이 바뀌었어요. 다시 확인해 주세요.");
    onChange({ [key]: null, [target]: buildEntry(entry, note, place) });
    onAssigned?.(name);
  };

  const locked = !!busy;
  const dirty = !!entry && !pendingPhoto && (note !== (entry.note || "") || place.trim() !== (entry.place || ""));

  return <View style={{ ...printFrame, padding: 14, paddingTop: 20, gap: 12, marginTop: 5 }}>
    <Tape owner={owner}/>
    <View style={{ ...row, flexWrap: "wrap" }}>
      <Text style={{ ...display, fontSize: 21, paddingTop: 4 }}>{m}월 {d}일</Text>
      <Text style={label(14, owner === TOGETHER_OWNER ? c.greenDark : c.inkSub)}>{ownerTitle(owner)}</Text>
      {today && <Text style={label(13, c.greenDark)}>오늘</Text>}
      <View style={{ flex: 1 }} />
      {entry && !pendingPhoto && !locked && <TossPressable accessibilityLabel={confirm ? "삭제 취소" : `${m}월 ${d}일 ${ownerTitle(owner)} 삭제`}
        onPress={() => setConfirm(!confirm)} style={tapArea}>
        <Text style={label(13, c.inkSub)}>{confirm ? "취소" : "삭제"}</Text>
      </TossPressable>}
    </View>
    {pendingPhoto ? (
      <View style={{ gap: 6 }}>
        <TossPressable accessibilityLabel="미리보기 사진 자르기·회전" disabled={busy === "save"} onPress={() => setEditing(true)} scaleTo={0.99}
          style={{ ...center, aspectRatio: 1.2, width: "100%", borderRadius: 4, overflow: "hidden", backgroundColor: c.surfaceTint, borderWidth: 1.5, borderColor: c.greenDark }}>
          {pendingPhoto.previewUrl ? (
            <Image source={{ uri: pendingPhoto.previewUrl }} resizeMode="contain" style={{ width: "100%", height: "100%" }} />
          ) : (
            <Text style={label(13, c.inkSub)}>선택한 사진</Text>
          )}
          <View style={{ position: "absolute", top: 8, left: 8, backgroundColor: c.gold, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={label(11.5, c.ink)}>올리기 전 미리보기</Text>
          </View>
          {!!pendingPhoto.edit && <View style={{ position: "absolute", top: 8, right: 8, backgroundColor: c.greenDark, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
            <Text style={label(11.5, "white")}>편집됨</Text>
          </View>}
        </TossPressable>
        <TossButton small icon="pencil" title="자르기 · 회전" disabled={busy === "save"} onPress={() => setEditing(true)} />
        {editing && <PhotoEditorModal file={pendingPhoto.file} edit={pendingPhoto.edit}
          onCancel={() => setEditing(false)} onDone={applyEdit} />}
      </View>
    ) : entry ? (
      <View style={{ ...center, aspectRatio: 1.2, width: "100%", borderRadius: 2, overflow: "hidden", backgroundColor: c.surfaceTint }}>
        <Picture id={entry.id} large canDownload={canDownload} />
      </View>
    ) : null}
    {confirm ? <TossButton danger title="이날의 사진과 메모 삭제" onPress={() => {
      onChange({ [key]: null });
      removePhotos([entry.id]).catch(() => {});
    }} /> : <>
      <View style={{ ...row, backgroundColor: "#FFFEF9", borderBottomWidth: 1, borderColor: c.line, paddingHorizontal: 8, paddingVertical: 6 }}>
        <PlaceIcon size={15} color={place.trim() ? c.greenDark : c.gray} />
        <TextInput
          accessibilityLabel={(owner ? owner + " " : "") + "장소"}
          placeholder={locating ? "장소 찾는 중…" : "장소 (자동 저장 · 직접 입력)"}
          placeholderTextColor={c.gray}
          value={place}
          editable={!busy}
          onChangeText={value => { placeTouchedRef.current = true; autoPlaceRef.current = ""; setPlace(value); }}
          maxLength={60}
          style={{ flex: 1, minWidth: 0, color: c.ink, fontSize: inputSize(14), fontWeight: "600", minHeight: 32, paddingVertical: 2 }}
        />
      </View>
      <TextInput accessibilityLabel={(owner ? owner + " " : "") + "하루 메모"} placeholder={entry || pendingPhoto ? "이날 기억에 남는 일은?" : "이날 기억에 남는 일은? (사진과 함께 저장돼요)"} placeholderTextColor={c.gray}
        value={note} editable={!busy} onChangeText={setNote} maxLength={100} multiline
        style={{ backgroundColor: "#FFFEF9", borderBottomWidth: 1, borderColor: c.line, padding: 8, minHeight: 56, color: c.ink, fontSize: inputSize(15), lineHeight: 22 }} />
      {busy === "pick" ? <TossButton title="사진 선택 취소" onPress={cancelPicking} /> :
        pendingPhoto ? (
          <View style={row}>
            <TossButton style={{ flex: 1 }} title="취소" disabled={!!busy} onPress={clearPending} />
            <TossButton style={{ flex: 1 }} solid icon="check" disabled={!!busy} onPress={confirmUpload}
              title={busy === "save" ? "올리는 중…" : "이 사진 올리기"} />
          </View>
        ) : (
          <View style={row}>
            <TossButton style={{ flex: 1 }} icon="camera" solid={!entry} disabled={locked} onPress={pickForPreview}
              title={busy ? "불러오는 중…" : entry ? "사진 바꾸기" : owner === TOGETHER_OWNER ? "둘이 함께 한 장 남기기" : today ? "오늘의 한 장 남기기" : "사진 한 장 남기기"} />
            {dirty && <TossButton style={{ flex: 1 }} solid disabled={locked}
              title="저장" onPress={() => onChange({ [key]: buildEntry(entry, note, place) })} />}
          </View>
        )}
      {!owner && !pendingPhoto && <View style={row}>
        {DAILY_OWNERS.map(name => <TossButton key={name} small style={{ flex: 1 }} title={name + " 사진으로"}
          disabled={locked || taken.includes(name)}
          onPress={() => assign(name)} />)}
      </View>}
      {canConvertTogether && entry && !pendingPhoto && !locked && (
        <TossPressable
          accessibilityLabel="둘이 함께한 사진으로 전환"
          onPress={() => assign(TOGETHER_OWNER)}
          hoverBg={c.greenSoft}
          style={{ alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, minHeight: 40, borderRadius: 8, backgroundColor: c.surfaceTint }}
        >
          <Icon name="star" size={13} color={c.greenDark} />
          <Text style={label(12, c.greenDark)}>둘이 함께한 사진으로 바꾸기</Text>
        </TossPressable>
      )}
      {!!error && <Text accessibilityRole="alert" style={label(13, c.danger)}>{error}</Text>}
    </>}
  </View>;
}

export default function DailyPhotos({ entries, canDownload, uploads, getData, onChange, onEditingChange }) {
  const [today, setToday] = useState(() => localDay());
  const [date, select] = useState(today);
  const [recap, setRecap] = useState(false);
  const [view, setView] = useState(ALL_PHOTOS);
  const [conflictMsg, setConflictMsg] = useState("");
  const [batchNotice, setBatchNotice] = useState({ ok: "", error: "" });
  const [dayModeByDate, setDayModeByDate] = useState({});

  // 날짜 자동 분류 일괄 업로드 상태
  const [batchItems, setBatchItems] = useState([]);
  const [batchOwner, setBatchOwner] = useState(TOGETHER_OWNER);
  const [batchBusy, setBatchBusy] = useState(""); // "" | "pick" | "inspect" | "save"
  const [batchProgress, setBatchProgress] = useState({ done: 0, total: 0 });
  const [editingUid, setEditingUid] = useState("");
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
    batchGenRef.current++;
    batchUrlsRef.current.forEach(revokePreviewUrl);
    batchUrlsRef.current = [];
    setBatchItems([]);
    setEditingUid("");
    setBatchProgress({ done: 0, total: 0 });
  };

  const plannedBatch = useMemo(() => planDailyBatch(batchItems, entries, today), [batchItems, entries, today]);
  const editingItem = batchItems.find(x => x.uid === editingUid);
  const batchLocating = batchItems.some(x => x.locating);
  const uploadableCount = plannedBatch.filter(x => x.willUpload).length;

  const startAutoUpload = async () => {
    if (batchBusy || committingRef.current) return;
    const gen = ++batchGenRef.current;
    const alive = () => batchMountedRef.current && batchGenRef.current === gen;
    setBatchBusy("pick");
    setBatchNotice({ ok: "", error: "" });
    batchPickingRef.current = true;
    const inspected = [];
    try {
      const files = await pickPhotos(() => {}, true);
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
          placeEdited: false,
          locating: true,
          note: "",
          overwrite: false,
          overwriteTarget: null,
          issue: "",
        });
      }
      // 촬영일 내림차순(최신 사진 위)으로 정리
      inspected.sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
      setBatchItems(inspected);
    } catch {
      if (alive()) {
        clearBatch();
        setBatchBusy("");
        setBatchNotice({ ok: "", error: "사진을 불러오지 못했어요. 다시 시도해 주세요." });
      }
      return;
    } finally {
      if (alive()) {
        batchPickingRef.current = false;
        setBatchBusy("");
      }
    }
    await locateBatch(inspected, alive);
  };

  // 각 사진의 장소를 백그라운드에서 자동 채우되, 같은 좌표/날짜는 중복 조회하지 않는다. 화면 잠금(batchBusy)은 건드리지 않는다.
  const locateBatch = async (inspected, alive) => {
    const trips = getData?.()?.destinations || [];
    const placeCache = new Map();
    for (const item of inspected) {
      const cacheKey = item.gps ? `${item.gps[0].toFixed(3)},${item.gps[1].toFixed(3)}` : `date:${item.date}`;
      if (!placeCache.has(cacheKey)) {
        const found = await resolvePhotoPlace({ gps: item.gps, date: item.date, trips }).catch(() => "");
        if (!alive()) return;
        placeCache.set(cacheKey, found);
      }
      const detected = placeCache.get(cacheKey);
      setBatchItems(prev => prev.map(x => {
        if (x.uid !== item.uid) return x;
        // GPS가 없으면 날짜로 찾은 여행 지역이므로, 그사이 날짜를 고쳤으면 쓰지 않는다.
        const usable = detected && !x.placeEdited && !x.place.trim() && (x.gps || x.date === item.date);
        return { ...x, locating: false, ...(usable ? { place: detected.slice(0, 60) } : {}) };
      }));
    }
  };

  // 날짜나 올릴 곳이 바뀌면 이전 칸에 대한 교체 동의와 실패 사유는 더 이상 맞지 않는다.
  const resetConsent = { overwrite: false, overwriteTarget: null, issue: "" };
  const applyBatchDefaultOwner = (nextOwner) => {
    setBatchOwner(nextOwner);
    setBatchItems(prev => prev.map(x => (x.customOwner ? x : { ...x, owner: nextOwner, ...resetConsent })));
  };

  const updateBatchItem = (uid, patch) => {
    setBatchItems(prev => prev.map(x => (x.uid === uid ? { ...x, ...patch } : x)));
  };

  const applyBatchEdit = async edit => {
    const { uid, file, previewUrl: oldUrl } = editingItem;
    const previewUrl = await createEditedPreview(file, edit);
    if (!previewUrl) throw Error("preview failed");
    if (!batchMountedRef.current) return revokePreviewUrl(previewUrl);
    revokePreviewUrl(oldUrl);
    batchUrlsRef.current = [...batchUrlsRef.current.filter(u => u !== oldUrl), previewUrl];
    updateBatchItem(uid, { previewUrl, edit });
    setEditingUid("");
  };

  const removeBatchItem = (uid) => {
    setBatchItems(prev => {
      const target = prev.find(x => x.uid === uid);
      if (target?.previewUrl) {
        revokePreviewUrl(target.previewUrl);
        batchUrlsRef.current = batchUrlsRef.current.filter(u => u !== target.previewUrl);
      }
      return prev.filter(x => x.uid !== uid);
    });
  };

  const commitBatchUpload = async () => {
    // 화면이 잠기기 전에 두 번 눌려도 한 번만 저장한다.
    if (committingRef.current) return;
    const targets = plannedBatch.filter(x => x.willUpload);
    if (!targets.length) return;
    const currentCount = photoIds(getData()).size;
    const netAdds = targets.filter(x => !x.hasExisting).length;
    if (currentCount + netAdds > MAX_PHOTOS) {
      setBatchNotice({ ok: "", error: "사진 보관 한도에 도달했어요. 일부 사진을 제외하거나 정리해 주세요." });
      return;
    }
    committingRef.current = true;
    setBatchBusy("save");
    setBatchProgress({ done: 0, total: targets.length });
    setBatchNotice({ ok: "", error: "" });
    const stored = []; // { item, id }
    const issues = new Map(); // uid -> 사유
    // 비어 있거나, 교체에 동의할 때 본 바로 그 사진일 때만 담는다.
    const canPlace = (item, prevEntry) => !prevEntry ||
      (item.overwrite && item.overwriteTarget?.key === item.key && item.overwriteTarget.id === prevEntry.id);
    try {
      for (let i = 0; i < targets.length; i++) {
        // 화면을 떠났으면 새로 담지 않고, 이미 담은 사진까지만 기록에 남긴다.
        if (!batchMountedRef.current) break;
        setBatchProgress({ done: i, total: targets.length });
        try {
          const { id } = await addPhoto(targets[i].file, { edit: targets[i].edit });
          stored.push({ item: targets[i], id });
        } catch {
          issues.set(targets[i].uid, "담지 못했어요 · 다시 시도해 주세요");
        }
      }
      // 여러 장을 담는 동안 다른 기기에서 먼저 올렸을 수 있어, 기록에 넣기 직전에 한꺼번에 확인한다.
      const latestMap = getData().dailyPhotos || {};
      const changes = {}, replacedIds = [], rejectedIds = [], saved = [];
      for (const { item, id } of stored) {
        const prevEntry = latestMap[item.key];
        if (!canPlace(item, prevEntry)) {
          rejectedIds.push(id);
          issues.set(item.uid, "그사이 다른 사진이 올라와 건너뛰었어요");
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
        ok = `${saved.length}장을 날짜별로 담았어요! (${previewDates}${more})`;
      }
      setBatchNotice({
        ok,
        error: remaining ? `${remaining}장은 담지 않았어요. 위 목록에서 사유를 확인해 주세요.` : "",
      });
    } catch {
      if (batchMountedRef.current) setBatchNotice({ ok: "", error: "사진을 담지 못했어요. 저장 공간을 확인하거나 다시 시도해 주세요." });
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
  // 한 날짜 안에서는 함께, 세현, 장금, 주인 미정 순서다.
  const photosOn = day => [...DAILY_OWNERS, ""]
    .map(owner => ({ day, owner, key: dailyKey(day, owner), entry: entries[dailyKey(day, owner)] }))
    .filter(p => p.entry && (view === ALL_PHOTOS || p.owner === view));
  const photos = dates.flatMap(photosOn);
  const count = owner => photos.filter(p => p.owner === owner).length;
  const summary = view === ALL_PHOTOS
    ? [
        ...DAILY_OWNERS.map(name => name + " " + count(name) + "장"),
        ...(count("") ? ["미정 " + count("") + "장"] : []),
      ].join(" · ")
    : view + " · " + photos.length + "장";
  const current = prefix === today.slice(0, 7);
  const move = delta => {
    const first = localDay(new Date(year, month - 1 + delta, 1));
    const target = first.slice(0, 7);
    const recorded = Object.keys(entries).map(parseDailyKey)
      .filter(p => p && p.date.startsWith(target) && (view === ALL_PHOTOS || p.owner === view)).map(p => p.date);
    select(target === today.slice(0, 7) ? today : recorded.sort().pop() || first);
  };
  const open = day => { select(day); setRecap(false); setConflictMsg(""); };

  const hasTogether = !!entries[dailyKey(date, TOGETHER_OWNER)];
  const soloRecorded = PHOTO_OWNERS.filter(name => !!entries[dailyKey(date, name)]);
  const hasSolo = soloRecorded.length > 0;
  const isTripDay = !!tripPlaceForDate(getData?.()?.destinations || [], date);
  const explicitMode = dayModeByDate[date];
  const dayMode = explicitMode || (hasTogether ? "together" : hasSolo ? "solo" : isTripDay ? "together" : "solo");
  const isMixed = hasTogether && hasSolo;

  const owners = (() => {
    if (view !== ALL_PHOTOS) return [view];
    const base = dayMode === "together" ? [TOGETHER_OWNER] : [...PHOTO_OWNERS];
    const extra = [];
    // 이미 올라온 다른 슬롯 사진이 숨겨지지 않도록 함께 보여 준다.
    if (entries[date]) extra.push("");
    if (hasTogether && !base.includes(TOGETHER_OWNER)) extra.unshift(TOGETHER_OWNER);
    for (const name of soloRecorded) {
      if (!base.includes(name)) extra.push(name);
    }
    return [...extra, ...base];
  })();
  const taken = DAILY_OWNERS.filter(name => entries[dailyKey(date, name)]);

  const handleAssigned = (targetOwner) => {
    if (targetOwner === TOGETHER_OWNER) {
      setDayModeByDate(prev => ({ ...prev, [date]: "together" }));
      if (PHOTO_OWNERS.includes(view)) setView(TOGETHER_OWNER);
    } else if (PHOTO_OWNERS.includes(targetOwner)) {
      setDayModeByDate(prev => ({ ...prev, [date]: "solo" }));
    }
  };

  const modeHint = isMixed
    ? "함께한 사진과 각자 사진이 함께 있어요"
    : hasTogether && dayMode === "solo"
      ? "함께한 사진이 있는 날 · 각자 사진도 올릴 수 있어요"
    : dayMode === "together"
      ? (hasSolo ? "각자 올린 사진과 함께 카드를 보고 있어요" : "둘이 함께한 날 · 1장만 올려요")
      : "따로 보낸 날 · 각자 1장씩 올려요";

  return <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 70 }}>
    <View style={{ width: "100%", maxWidth: 540, alignSelf: "center", gap: 18 }}>
      <Strip title={recap ? "이달의 사진" : "우리의 사진일기"} code={recap ? "PHOTO ALBUM" : "PHOTO DIARY"} icon="camera" color={c.coral}/>

      {/* 사진 한 번에 올리기 (촬영일·장소 자동 분류 + 미리보기 확인) */}
      <View style={{ ...card, gap: 10 }}>
        {batchItems.length === 0 ? (
          <>
            {batchBusy === "pick" ? (
              <TossButton title="사진 선택 취소" onPress={cancelPicking} />
            ) : (
              <TossButton
                solid
                icon="camera"
                disabled={!!batchBusy}
                title={batchBusy === "inspect" ? "사진 날짜 읽는 중…" : "사진 올리기 (날짜 자동 분류)"}
                onPress={startAutoUpload}
              />
            )}
            <Text style={{ fontSize: 12.5, fontWeight: "600", color: c.inkSub, lineHeight: 18 }}>
              여러 장을 한 번에 골라도 촬영 날짜와 장소에 맞춰 달력에 자동으로 넣어드려요.
            </Text>
          </>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={{ ...row, justifyContent: "space-between" }}>
              <Text style={label(15, c.ink)}>선택한 사진 {batchItems.length}장 확인</Text>
              <TossPressable accessibilityLabel="일괄 올리기 취소" disabled={batchBusy === "save"} onPress={clearBatch} style={tapArea}>
                <Text style={label(13, c.inkSub)}>전체 취소</Text>
              </TossPressable>
            </View>
            <View style={{ ...row, justifyContent: "space-between", flexWrap: "wrap" }}>
              <Text style={label(12.5, c.inkSub)}>기본 올릴 곳</Text>
              <View style={{ flexDirection: "row", backgroundColor: c.inputBg, borderRadius: 10, padding: 3, gap: 3 }}>
                {DAILY_OWNERS.map(o => {
                  const active = batchOwner === o;
                  return <TossPressable
                    key={o}
                    accessibilityLabel={"기본 올릴 곳 " + o}
                    accessibilityState={{ selected: active }}
                    disabled={batchBusy === "save"}
                    onPress={() => applyBatchDefaultOwner(o)}
                    style={{ ...tapArea, borderRadius: 8, backgroundColor: active ? c.gold : "transparent" }}
                  >
                    <Text style={label(12, active ? c.ink : c.inkSub)}>{o}</Text>
                  </TossPressable>;
                })}
              </View>
            </View>

            <View style={{ gap: 10 }}>
              {plannedBatch.map((item, index) => {
                const name = `${index + 1}번째 사진${item.validDate ? " " + item.date : ""}`;
                return <View key={item.uid} style={{ backgroundColor: c.surfaceTint, borderRadius: 12, padding: 10, gap: 8 }}>
                  <View style={{ flexDirection: "row", gap: 10, alignItems: "flex-start" }}>
                    <TossPressable accessibilityLabel={name + " 미리보기 자르기·회전"} disabled={batchBusy === "save"} onPress={() => setEditingUid(item.uid)}
                      style={{ width: 60, height: 60, flexShrink: 0, borderRadius: 8, overflow: "hidden", backgroundColor: c.line, ...center }}>
                      {item.previewUrl ? (
                        <Image source={{ uri: item.previewUrl }} resizeMode="cover" style={{ width: 60, height: 60 }} />
                      ) : (
                        <Icon name="camera" size={20} color={c.gray} />
                      )}
                      {!!item.edit && <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: c.greenDark, paddingVertical: 1 }}>
                        <Text style={{ ...label(10.5, "white"), textAlign: "center" }}>편집됨</Text>
                      </View>}
                    </TossPressable>
                    <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
                      <View style={{ ...row, gap: 6, flexWrap: "wrap" }}>
                        <TextInput
                          accessibilityLabel={`${index + 1}번째 사진 날짜`}
                          value={item.date}
                          editable={batchBusy !== "save"}
                          onChangeText={val => updateBatchItem(item.uid, { date: val.trim(), dateSource: "manual", ...resetConsent })}
                          placeholder="YYYY-MM-DD"
                          placeholderTextColor={c.gray}
                          maxLength={10}
                          style={{
                            backgroundColor: c.surface,
                            borderRadius: 7,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            minHeight: 36,
                            width: 120,
                            fontSize: inputSize(13),
                            fontWeight: "700",
                            color: item.validDate ? c.ink : c.danger,
                            fontVariant: ["tabular-nums"],
                          }}
                        />
                        <Text style={{ fontSize: 11, fontWeight: "700", color: c.greenDark }}>
                          {item.dateSource === "exif" ? "촬영일 인식" : item.dateSource === "file" ? "파일 날짜" : item.dateSource === "manual" ? "직접 입력" : "오늘"}
                        </Text>
                      </View>
                      <View style={{ ...row, gap: 4 }}>
                        <PlaceIcon size={12} color={item.place.trim() ? c.greenDark : c.gray} />
                        <TextInput
                          accessibilityLabel={name + " 장소"}
                          value={item.place}
                          editable={batchBusy !== "save"}
                          onChangeText={val => updateBatchItem(item.uid, { place: val, placeEdited: true })}
                          placeholder={item.locating ? "장소 찾는 중…" : "장소 직접 입력 (선택)"}
                          placeholderTextColor={c.gray}
                          maxLength={60}
                          style={{ flex: 1, minWidth: 0, minHeight: 36, fontSize: inputSize(12.5), fontWeight: "600", color: c.ink, paddingVertical: 2 }}
                        />
                      </View>
                      <TossPressable accessibilityLabel={name + " 자르기·회전"} disabled={batchBusy === "save"} onPress={() => setEditingUid(item.uid)}
                        hoverBg={c.greenSoftHover}
                        style={{ ...tapArea, alignSelf: "flex-start", borderRadius: 7, backgroundColor: c.greenSoft }}>
                        <Text style={label(12, c.greenDark)}>자르기·회전</Text>
                      </TossPressable>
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

                  <View style={{ ...row, justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
                    <View style={{ flexDirection: "row", gap: 4 }}>
                      {DAILY_OWNERS.map(o => {
                        const active = item.owner === o;
                        return <TossPressable
                          key={o}
                          accessibilityLabel={`${name} 올릴 곳 ${o}`}
                          accessibilityState={{ selected: active }}
                          disabled={batchBusy === "save"}
                          onPress={() => updateBatchItem(item.uid, { owner: o, customOwner: true, ...resetConsent })}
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
                    {!item.validDate ? (
                      <Text style={label(11.5, c.danger)}>날짜 형식 확인</Text>
                    ) : item.duplicate ? (
                      <Text style={label(11.5, c.danger)}>같은 날·슬롯 중복 (제외)</Text>
                    ) : item.hasExisting ? (
                      <TossPressable
                        accessibilityLabel={name + (item.overwrite ? " 기존 사진 덮어쓰기 취소" : " 이미 사진 있음, 덮어쓰기")}
                        accessibilityState={{ selected: item.overwrite }}
                        disabled={batchBusy === "save"}
                        onPress={() => updateBatchItem(item.uid, item.overwrite
                          ? resetConsent
                          : { overwrite: true, overwriteTarget: { key: item.key, id: item.existingId }, issue: "" })}
                        style={{
                          ...tapArea,
                          borderRadius: 7,
                          backgroundColor: item.overwrite ? c.warnSoft : c.surface,
                        }}
                      >
                        <Text style={label(11.5, item.overwrite ? c.warn : c.inkSub)}>
                          {item.overwrite ? "기존 사진 덮어쓰기" : "이미 사진 있음 · 건너뜀 (탭해 교체)"}
                        </Text>
                      </TossPressable>
                    ) : (
                      <Text style={label(11.5, c.greenDark)}>자동 배치 준비됨</Text>
                    )}
                  </View>
                  {!!item.issue && <Text style={label(12, c.danger)}>{item.issue}</Text>}
                </View>;
              })}
            </View>

            {batchLocating && <Text accessibilityRole="status" style={label(12.5, c.inkSub)}>
              장소를 찾는 중이에요. 지금 올리면 아직 못 찾은 장소는 비어 있어요.
            </Text>}
            <View style={row}>
              <TossButton style={{ flex: 1 }} title="취소" disabled={batchBusy === "save"} onPress={clearBatch} />
              <TossButton
                style={{ flex: 1 }}
                solid
                icon="check"
                disabled={batchBusy === "save" || uploadableCount === 0}
                title={batchBusy === "save"
                  ? `${batchProgress.total}장 중 ${batchProgress.done + 1}장 담는 중`
                  : `${uploadableCount}장 날짜별로 올리기`}
                onPress={commitBatchUpload}
              />
            </View>
          </View>
        )}
        {!!editingItem && <PhotoEditorModal key={editingUid} file={editingItem.file} edit={editingItem.edit}
          onCancel={() => setEditingUid("")} onDone={applyBatchEdit} />}
        {!!batchNotice.ok && <Text accessibilityRole="status" style={label(12.5, c.greenDark)}>{batchNotice.ok}</Text>}
        {!!batchNotice.error && <Text accessibilityRole="alert" style={label(12.5, c.danger)}>{batchNotice.error}</Text>}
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
          <TossButton small title={recap ? "달력 보기" : "월간 결산"} onPress={() => setRecap(!recap)} />
        </View>
        {!recap && <>
          <View style={{ flexDirection: "row" }}>
            {[..."일월화수목금토"].map((w, i) => <Text key={w} style={{ ...label(12, i === 0 ? c.danger : i === 6 ? "#28768A" : c.gray), flex: 1, textAlign: "center" }}>{w}</Text>)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {Array.from({ length: start }, (_, i) => <View key={i} style={{ width: "14.2857%" }} />)}
            {dates.map((day, i) => {
              const items = photosOn(day), has = items.length > 0, selected = day === date;
              const isTogetherDay = items.some(p => p.owner === TOGETHER_OWNER);
              return <TossPressable key={day} accessibilityLabel={day + (has ? " " + items.map(p => p.owner || "주인 미정").join(", ") + " 사진 있음" : "")}
                accessibilityState={{ selected }} disabled={day > today} onPress={() => open(day)} style={{ width: "14.2857%", padding: 1 }}>
                <View style={{ ...center, width: "100%", aspectRatio: 1, backgroundColor: selected ? c.gold : day === today ? c.greenSoft : c.surfaceTint,
                  borderRadius: 8, borderWidth: selected ? 2 : 0, borderColor: c.ink, overflow: "hidden" }}>
                  {has && <View style={{ flexDirection: "row", width: "100%", height: "100%" }}>
                    {items.map(p => <View key={p.key} style={{ ...center, flex: 1, height: "100%", overflow: "hidden" }}>
                      <Picture id={p.entry.id} canDownload={canDownload} />
                    </View>)}
                  </View>}
                  {isTogetherDay && <View style={{ position: "absolute", top: 2, left: 2, backgroundColor: c.gold, borderRadius: 99, paddingHorizontal: 4, paddingVertical: 1 }}>
                    <Text style={{ fontSize: 9, fontWeight: "800", color: c.ink }}>함께</Text>
                  </View>}
                  <Text style={has ? { ...label(11, "white"), position: "absolute", bottom: 1, right: 2, backgroundColor: "#0008", paddingHorizontal: 4, borderRadius: 6 }
                    : label(14, day > today ? "#B5A78B" : selected || day === today ? c.greenDark : c.inkSub)}>{i + 1}</Text>
                </View>
              </TossPressable>;
            })}
          </View>
        </>}
      </View>
      {recap && <Album {...{ photos, view, canDownload, open }}/>}
      {!recap && view === ALL_PHOTOS && (
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 2 }}>
          <Text style={{ ...label(13, c.inkSub), flex: 1 }}>{modeHint}</Text>
          <View style={{ flexDirection: "row", backgroundColor: c.inputBg, borderRadius: 10, padding: 3, gap: 3 }}>
            {[
              { id: "together", text: "함께 (1장)" },
              { id: "solo", text: "각자 (2장)" },
            ].map(opt => {
              const active = dayMode === opt.id;
              return <TossPressable
                key={opt.id}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => setDayModeByDate(prev => ({ ...prev, [date]: opt.id }))}
                style={{
                  ...tapArea,
                  borderRadius: 8,
                  backgroundColor: active ? c.gold : "transparent",
                }}
              >
                <Text style={label(12, active ? c.ink : c.inkSub)}>{opt.text}</Text>
              </TossPressable>;
            })}
          </View>
        </View>
      )}
      {!!conflictMsg && <Text accessibilityRole="alert" style={label(13, c.danger)}>{conflictMsg}</Text>}
      {!recap && owners.map(owner => {
        const entry = entries[dailyKey(date, owner)];
        const canConvertTogether = PHOTO_OWNERS.includes(owner) && !hasTogether && soloRecorded.length === 1;
        return <DayCard
          key={`${date}:${owner}`}
          {...{ date, owner, entry, taken, canConvertTogether, canDownload, getData, onChange }}
          onAssigned={handleAssigned}
          onConflict={setConflictMsg}
          onEditingChange={handleCardEditing}
          today={today === date}
        />;
      })}
      {!!(uploads.error || uploads.pending) && <Text style={label(13, c.inkSub)}>{uploads.error || "사진 동기화 중…"}</Text>}
    </View>
  </ScrollView>;
}
