import { useFonts } from "expo-font";
import { Plane, display, Barcode } from "./TravelArt";
import RegionIcon from "./RegionIcon";
import { router, usePathname } from "expo-router";
import { TripList, ExpensePanel, PlacePicker, TripForm } from "./PhaseScreens";
import ItineraryRow from "./ItineraryRow";
import NextStopCard, { WithNow } from "./NextStopCard";
import PlaceInfoPopup from "./PlaceInfoPopup";
import { countPhoto } from "./GooglePhoto";
import RecoveryScreen from "./RecoveryScreen";
import ErrorBoundary from "./PlannerRecovery";
import PasswordScreen from "./PasswordScreen";
import {useCloudSync, META_KEY} from "./CloudSync";
import SettingsScreen from "./SettingsScreen";
import DailyPhotos from "./DailyPhotos";
import PhotoAlbum from "./PhotoAlbum";
import { CoverViewer, CoverPicker } from "./CoverViewer";
import { assignPhotoPlace, assignPhotoDay, unplacedGroups } from "./routeStops";
import { PHOTOS_SUPPORTED, NO_UPLOADS, pickPhotos, addPhoto, markProgress, interruptedPhotos, removePhotos, restorePhotos, runUploads } from "./photoStore";
import { CategoryBadge } from "./CategoryIcon";
import SortableItinerary from "./SortableItinerary";
import { ClockField, CategoryPicker, TransferRow, transportModes } from "./ScheduleControls";
import React, { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import { View, Text, Pressable, ScrollView, Platform, ActivityIndicator, AppState, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import TripDetail, { locationOf } from "./MapHome";
import { theme, floatShadow, injectWebStyles, TossPressable, TossButton, CategoryStrip, SegmentedControl, ProgressBar, cardShadow, outline, useWebKeyboardInsets, Field, AppIcon as Icon } from "./ui";
import { KeepWhileClosing, MotionPop, PageIn, Sheet, TabIndicator, reducedMotion, useSheetSwap, useTabSpots } from "./motion";
const {syncPayload,packLocal,packExtras,unpackLocal}=require("./syncLogic");
const { validateState, repairState } = require("./backup");
const { mergeStates } = require("./mergeState");
const {
  createInitialState,
  makeId,
  REGIONS
} = require("./seed");
const {
  dated,
  offset,
  total,
  create,
  createVisitTrip,
  createPlannedTrip,
  findVisitTrip,
  reorderDay,
  resolveTripMunicipality,
  resolveDomesticTransport,
  tripFormPatch,
  isOverseasTrip,
  tripCurrency,
  krwToForeign,
  foreignToKrw,
  formatForeignMoney,
  formatRateLabel,
  placeSearchProvider, expenseWithPlace, checklistLines, manualPlaceValues,
  placeCategoryOrder, savedPlaces, setPlaceCover, applyPhotoRecord, googlePlaceKey, googlePlaceId, candidateFields, placeChanges, savedPlaceDays, sortItemsByTime, appendItineraryItem, updateItineraryItem, syncStatePlaces, duplicatePlace,
  removeSelectedPlaces, removeSelectedItems,
  tripTodayIndex, pastItems, removedEntries, restoreEntries
} = require("./model");
const {
  tint, valid, estimateTransfer, transferMinutes
} = require("./route");
const { itineraryCovers, placePhotoIds } = require("./routeStops");
const { MAX_PHOTOS, PHOTO_OWNERS, ALL_PHOTOS, tripPhotos, photosOf, photoIds, revivedPhotoIds, addedMessage, dayViews, albumGroups, photoSelection, addComment, removeComment, pruneComments, coverOf, fileCoverId, coverFileIds, resolveCover } = require("./photos");
const { importTripPhotos } = require("./photos");
const failedRestores = new Set();
// 다른 탭의 변경과 합친다. 상대가 지운 사진이 되살아나면 파일도 다시 올리도록 남긴다.
function mergeTab(base, current, external) {
  const { state } = mergeStates(base, current, external);
  const ids = revivedPhotoIds(base, external, state);
  // 예약하지 못한 사진은 다음 사진 작업 때 다시 예약한다.
  restorePhotos(ids).catch(() => ids.forEach(id => failedRestores.add(id)));
  return state;
}
async function retryRestores() {
  const ids = [...failedRestores];
  if (!ids.length) return;
  try { await restorePhotos(ids); ids.forEach(id => failedRestores.delete(id)); } catch {}
}
const key = "soyo.local.v2";
const legacyKey = "soyo.local.v1";
const previousKey = "soyo.local.before-import.v1";
const extrasKey = "soyo.local.extra-photos.v1";
// 구버전 앱이 extrasKey를 덮어쓰므로 댓글은 따로 적어 둔다.
const commentsKey = "soyo.local.photo-comments.v1";
async function saveLocal(state) {
  await AsyncStorage.setItem(extrasKey, packExtras(state));
  await AsyncStorage.setItem(commentsKey, JSON.stringify(state.photoComments || {}));
  await AsyncStorage.setItem(key, packLocal(state));
}
const footprintsBackupKey = "soyo.footprints.backup.v1";
const areas = REGIONS.map(x => x.name);
const kinds = ["집", "숙소", "교통", "관광", "산책", "카페", "간식", "식사", "술집", "편의점", "쇼핑", "기타"];
const row = {
  flexDirection: "row",
  alignItems: "center",
  gap: 10
};
const space = {
  ...row,
  justifyContent: "space-between"
};
const txt = (fontSize = 15, fontWeight = "500", color = theme.ink) => ({
  fontSize,
  fontWeight,
  color
});
const muted = txt(13, "500", theme.gray);
const bold = txt(16, "700", theme.ink);
const duration = t => t.days.length === 1 ? "당일치기" : t.days.length - 1 + "박 " + t.days.length + "일";
function TripTabs({ mode, gap, select }) {
  const [spots, measure] = useTabSpots();
  const spot = spots[mode];
  return <View style={{flexDirection:"row",gap}}>
    {["일정","장소","준비물","경비",...(PHOTOS_SUPPORTED ? ["사진"] : [])].map(tab =>
      <Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:mode===tab}}
        aria-selected={mode===tab} onPress={()=>select(tab)}
        {...measure(tab)}
        style={{minHeight:44,justifyContent:"center",paddingBottom:3,paddingHorizontal:2}}>
        <Text style={txt(15,mode===tab?"900":"600",mode===tab?theme.ink:theme.inkSub)}>{tab}</Text>
      </Pressable>)}
    {spot && <TabIndicator {...spot} style={{left:0,bottom:0,height:3,borderRadius:2,backgroundColor:theme.danger}}/>}
  </View>;
}

function ListRow({
  title,
  sub,
  onPress,
  right,
  check,
  toggle,
  editing,
  onMoveUp,
  onMoveDown,
  onRemove,
  canMoveUp,
  canMoveDown,
  last = false
}) {
  return <View style={{
    ...row,
    borderBottomWidth: last ? 0 : 1,
    borderColor: theme.line,
    paddingVertical: 6
  }}>
      {editing ? <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
          <TossPressable accessibilityLabel={title + " 위로 이동"} disabled={!canMoveUp} onPress={onMoveUp}
            style={{width:44,height:44,borderRadius:11,backgroundColor:theme.bg,alignItems:"center",justifyContent:"center",opacity:canMoveUp?1:0.35}}>
            <Icon name="chevron-up" size={16} color={theme.inkSub} />
          </TossPressable>
          <TossPressable accessibilityLabel={title + " 아래로 이동"} disabled={!canMoveDown} onPress={onMoveDown}
            style={{width:44,height:44,borderRadius:11,backgroundColor:theme.bg,alignItems:"center",justifyContent:"center",opacity:canMoveDown?1:0.35}}>
            <Icon name="chevron-down" size={16} color={theme.inkSub} />
          </TossPressable>
        </View> : toggle && <TossPressable accessibilityRole="checkbox" accessibilityLabel={title + " 챙김"} accessibilityState={{ checked: !!check }} onPress={toggle}
          style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center", marginLeft: -10, marginVertical: -10 }}>
          <MotionPop trigger={check} enabled={!!check}>
            <Icon name={check ? "check-circle" : "circle"} size={22} color={check ? theme.green : "#978263"} />
          </MotionPop>
        </TossPressable>}
      <TossPressable onPress={onPress} accessibilityLabel={title + " 수정"} scaleTo={0.98} style={{
      minHeight: 44, justifyContent: "center",
      flex: 1,
      gap: 4
    }}>
        <Text style={[bold, !editing && check && {
        textDecorationLine: "line-through",
        color: theme.gray
      }]}>
          {title}
        </Text>
        {!!sub && <Text style={{
        ...muted,
        color: theme.inkSub,
        lineHeight: 19
      }}>
            {sub}
          </Text>}
      </TossPressable>
      {editing ? <TossPressable accessibilityLabel={title + " 삭제"} hitSlop={6} onPress={onRemove} hoverBg={theme.dangerSoft}
          style={{width:44,height:44,borderRadius:11,backgroundColor:theme.dangerSoft,alignItems:"center",justifyContent:"center"}}>
          <Icon name="x" size={16} color={theme.danger} />
        </TossPressable> : right || <Icon name="chevron-right" size={18} color="#998167" />}
    </View>;
}
function AnimatedFormModal({
  visible,
  swap,
  isDesktop,
  onClose,
  children
}) {
  const { top: keyboardTop, bottom: keyboardBottom } = useWebKeyboardInsets(visible && !isDesktop);
  return <Sheet handleTripBack visible={visible} swap={swap} onClose={onClose} onDismiss={onClose} dismissLabel="편집 창 닫기" bottom={!isDesktop}
    keyboard={Platform.OS === "ios" ? "padding" : "height"}
    containerStyle={{ padding: isDesktop ? 24 : 0, paddingTop: isDesktop ? 24 : keyboardTop, paddingBottom: isDesktop ? 24 : keyboardBottom }}
    panelStyle={{
      width: "100%",
      maxWidth: isDesktop ? 540 : 560,
      maxHeight: isDesktop ? "86%" : "88%",
      backgroundColor: theme.surface,
      borderRadius: isDesktop ? 26 : 0,
      borderTopLeftRadius: 26,
      borderTopRightRadius: 26,
      padding: 24,
      paddingBottom: isDesktop ? 24 : 34,
      ...floatShadow
    }}>{children}</Sheet>;
}
// 일정을 넣을 일차. 날이 많으면 고른 날만 보여 주고 누르면 펼친다.
function DayField({ dates, value, onChange }) {
  const many = dates.length > 8;
  const [expanded, expand] = useState(!many);
  const name = i => (i + 1) + "일차";
  const spoken = i => dates[i] ? `${name(i)} ${dates[i].m}월 ${dates[i].d}일 ${dates[i].dow}요일` : name(i);
  const short = i => dates[i] ? `${dates[i].m}.${dates[i].d}(${dates[i].dow})` : "";
  return <View style={{ gap: 8 }}>
    {many && <TossPressable accessibilityLabel={`방문할 날짜 ${spoken(value)}, 변경`} accessibilityState={{ expanded }} onPress={() => expand(v => !v)}
      hoverBg="#EDDEBD" style={{ ...space, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: theme.line, backgroundColor: theme.inputBg }}>
      <Text style={txt(15,"700",theme.ink)}>{[name(value), short(value)].filter(Boolean).join(" ")}</Text>
      <Icon name={expanded ? "chevron-up" : "chevron-down"} size={17} color={theme.inkSub} />
    </TossPressable>}
    {expanded && <View accessibilityRole="radiogroup" accessibilityLabel="방문할 날짜" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {dates.map((date, i) => {
        const active = i === value;
        return <TossPressable key={i} accessibilityRole="radio" accessibilityState={{ checked: active }} accessibilityLabel={spoken(i)}
          onPress={() => { onChange(i); if (many) expand(false); }} hoverBg={active ? theme.greenSoftHover : "#F7E6BF"}
          style={{ minWidth: 62, minHeight: 46, paddingHorizontal: 6, paddingVertical: 5, borderRadius: 12, alignItems: "center", justifyContent: "center", gap: 1,
            borderWidth: 1.5, borderColor: active ? theme.ink : theme.line, backgroundColor: active ? theme.gold : theme.surfaceTint }}>
          <Text style={txt(13,"700",active ? theme.ink : theme.inkSub)}>{name(i)}</Text>
          {!!date && <Text style={{ fontSize: 11, fontWeight: "600", color: active ? theme.greenDark : theme.gray, fontVariant: ["tabular-nums"] }}>{short(i)}</Text>}
        </TossPressable>;
      })}
    </View>}
  </View>;
}
// 방금 넣거나 옮긴 일정이 긴 목록에서 화면 밖에 있으면 보이는 곳까지 넘긴다.
function RevealRow({ target, scroll, scrollInfo, children }) {
  const node = useRef(null);
  useEffect(() => {
    if (!target) return;
    // 일차가 바뀌면 목록이 맨 위로 돌아간 뒤에 위치를 잰다.
    const timer = setTimeout(() => node.current?.measureInWindow((x, y, w, h) => {
      const { top, height, offset } = scrollInfo.current;
      if (!h || !height || (y >= top && y + h <= top + height)) return;
      scroll.current?.scrollTo({ y: Math.max(0, offset + y - top - Math.max(0, (height - h) / 2)), animated: !reducedMotion() });
    }), 300);
    return () => clearTimeout(timer);
  }, [target, scroll, scrollInfo]);
  return <View ref={node} collapsable={false}>{children}</View>;
}
function SelectForRemoval({ trip, day, category, records, onRemove }) {
  const [selected, select] = useState(null);
  const [review, setReview] = useState(false);
  const { width, height } = useWindowDimensions();
  const places = day === undefined;
  const unit = places ? "곳" : "개";
  const title = places ? (category === "전체" ? "저장한 장소" : category + " 장소") : (day + 1) + "일차 일정";
  const close = () => { select(null); setReview(false); };
  const back = review ? () => setReview(false) : close;
  const rows = selected ? records.map((x, index) => {
    const days = places ? savedPlaceDays(trip, x) : [];
    return {
      key: places ? x.savedPlaceKey : x.id,
      name: places ? x.name : x.place,
      type: x.type,
      detail: places ? [x.type, x.address || x.memo].filter(Boolean).join(" / ")
        : [index + 1 + "번째", x.time || "시간 미정", x.memo].filter(Boolean).join(" / "),
      locked: days.length ? days.map(n => n + "일차").join(", ") + " 일정에 포함" : "",
    };
  }) : [];
  const available = rows.filter(r => !r.locked);
  const chosen = available.filter(r => selected.has(r.key));
  const all = chosen.length > 0 && chosen.length === available.length;
  const confirm = review && chosen.length > 0;
  if (review && !chosen.length) setReview(false);
  if (selected && !records.length) select(null);
  const count = chosen.length + unit;
  const toggle = key => select(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
  if (!records.length) return null;
  return <>
    <TossPressable accessibilityLabel={places ? "장소 여러 개 선택" : "일정 여러 개 선택"} onPress={() => select(new Set())}
      hoverBg="#EDDEBD" style={{ ...row, gap: 5, minHeight: 34, paddingHorizontal: 10, borderRadius: 10, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.line }}>
      <Icon name="square-outline" size={14} color={theme.inkSub} />
      <Text style={txt(12,"700",theme.inkSub)}>선택</Text>
    </TossPressable>
    <Sheet visible={!!selected} onClose={back} onDismiss={back} dismissLabel="선택 화면 돌아가기"
      panelStyle={{ width: Math.min(480, width - 24), maxHeight: height * 0.88, padding: 16, gap: 12, backgroundColor: theme.surface, borderRadius: 18 }}>
      <View style={space}>
        <Text style={{ ...bold, flex: 1 }}>{confirm ? `${title} ${count}${places ? "을" : "를"} 삭제할까요?` : title + " 선택"}</Text>
        {!confirm && !!available.length && <TossPressable accessibilityLabel={all ? "전체 해제" : "전체 선택"}
          style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 6 }}
          onPress={() => select(new Set(all ? [] : available.map(r => r.key)))}>
          <Text style={txt(14,"700",theme.greenDark)}>{all ? "전체 해제" : "전체 선택"}</Text>
        </TossPressable>}
      </View>
      {confirm ? <Text style={muted}>{places ? "연결된 사진은 남고, 사진의 장소는 자동으로 다시 찾아요." : "저장한 장소는 그대로 남아요."}</Text>
        : rows.length > available.length && <Text style={muted}>일정에 있는 장소는 일정에서 먼저 빼 주세요.</Text>}
      <ScrollView key={confirm ? "review" : "pick"} style={{ flexShrink: 1 }} nestedScrollEnabled>
        {(confirm ? chosen : rows).map(r => {
          const checked = !r.locked && selected.has(r.key);
          const content = <>
            <CategoryBadge type={r.type} size={30} radius={10} />
            <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
              <Text numberOfLines={2} style={txt(15,"700",r.locked ? theme.gray : theme.ink)}>{r.name}</Text>
              <Text numberOfLines={2} style={muted}>{r.locked || r.detail}</Text>
            </View>
          </>;
          const style = { ...row, gap: 10, padding: 10, minHeight: 60, marginBottom: 4, borderRadius: 12 };
          return confirm || r.locked ? <View key={r.key} style={style}>{content}</View> :
            <TossPressable key={r.key} accessibilityRole="checkbox" accessibilityState={{ checked }}
              accessibilityLabel={[r.name, r.detail].filter(Boolean).join(", ")} onPress={() => toggle(r.key)}
              style={{ ...style, backgroundColor: checked ? theme.greenSoft : theme.surface }}>
              {content}
              <Icon name={checked ? "check-circle" : "circle"} size={22} color={checked ? theme.greenDark : theme.gray} />
            </TossPressable>;
        })}
      </ScrollView>
      <View style={{ ...row, gap: 8 }}>
        <TossButton small title={confirm ? "다시 선택" : "취소"} onPress={back} style={{ flex: 1 }} />
        {!confirm ? <TossButton key="review" small danger disabled={!chosen.length} title={chosen.length ? count + " 삭제" : "선택 삭제"}
          style={{ flex: 1.3 }} onPress={() => setReview(true)} /> :
          <TossButton key="remove" small danger title="삭제하기" style={{ flex: 1.3 }}
            onPress={() => { onRemove(chosen.map(r => r.key)); close(); }} />}
      </View>
    </Sheet>
  </>;
}

// 목록을 밀지 않도록 아래에 띄워, X를 이어서 누를 때 잘못 눌리지 않게 한다.
function UndoBar({ undo, onUndo, onClose }) {
  return <View pointerEvents="box-none" accessibilityLiveRegion="polite" style={{ alignItems: "center", paddingHorizontal: 12, paddingBottom: undo ? 8 : 0 }}>
    {!!undo && <View style={{ ...row, gap: 6, width: "100%", maxWidth: 520, paddingLeft: 14, paddingRight: 4, paddingVertical: 6, borderRadius: 14, backgroundColor: theme.surface, ...floatShadow }}>
      <Text numberOfLines={2} style={{ ...txt(13, "600"), flex: 1, minWidth: 0 }}>{undo.message}</Text>
      <TossPressable accessibilityLabel="삭제 되돌리기" onPress={onUndo} hoverBg={theme.greenSoftHover}
        style={{ minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 10, backgroundColor: theme.greenSoft }}>
        <Text style={txt(13, "800", theme.greenDark)}>되돌리기</Text>
      </TossPressable>
      <TossPressable accessibilityLabel="삭제 알림 닫기" onPress={onClose} hoverBg={theme.bg}
        style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }}>
        <Icon name="x" size={17} color={theme.inkSub} />
      </TossPressable>
    </View>}
  </View>;
}
const shortName = name => {
  const text = String(name || "").trim();
  return text.length > 20 ? text.slice(0, 20) + "…" : text;
};
// 번호가 없거나 겹치는 옛 기록이 있어도 고른 한 건만 지운다.
const without = (list, target) => {
  const entries = list || [];
  const exact = entries.indexOf(target);
  const at = exact >= 0 ? exact : entries.findIndex(y => target.id ? y.id === target.id : JSON.stringify(y) === JSON.stringify(target));
  return at < 0 ? entries : entries.filter((_, i) => i !== at);
};

// 장소 선택, 편집, 장소 정보 창은 서로 맞바뀐다. Planner의 이른 반환과 상관없이 훅을 부르려고 따로 둔다.
function SheetSwap({ kind, children }) {
  return children(useSheetSwap(kind));
}

function Planner({ waitingFonts }) {
  const {
    width
  } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [data, setData] = useState(null);
  const latestData=useRef(data);
  useEffect(() => { latestData.current = data; }, [data]);
  const set = update => setData(current => {const next=syncStatePlaces(typeof update === "function" ? update(current) : update);latestData.current=next;return next;});
  // usePathname은 이동 뒤에 늦게 바뀌어, 가려는 주소를 데이터 변경과 함께 먼저 반영한다.
  const routePath = usePathname();
  const [pending, setPending] = useState(null);
  const path = pending?.from === routePath ? pending.to : routePath;
  if (pending && pending.from !== routePath) setPending(null);
  // 이동이 실패해도 화면이 남지 않게 실제 주소로 되돌린다.
  useEffect(() => {
    if (!pending) return;
    const timer = setTimeout(() => setPending(null), 1500);
    return () => clearTimeout(timer);
  }, [pending]);
  const go = (to, replace) => {
    setPending(to === routePath ? null : { from: routePath, to });
    if (replace) router.replace(to);
    else router.navigate(to);
  };
  const page = PHOTOS_SUPPORTED && path === "/daily" ? 3 : path === "/trip" ? 0 : path === "/settings" ? 4 : 2;
  const P = n => go(n === 0 ? "/trip" : n === 4 ? "/settings" : "/");
  const [day, D] = useState(0);
  const [mode, M] = useState("일정");
  const [editingChecklist, setEditingChecklist] = useState(false);
  const [placeCategory, setPlaceCategory] = useState("전체");
  const [expenseScope, setExpenseScope] = useState("day");
  const [mapVisible, setMapVisible] = useState(true);
  const [mobileMap, setMobileMap] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [placePicker, showPlaces] = useState(null);
  const lastViewport = useRef(null);
  const [form, F] = useState(null);
  const dirtyForm = !!form && JSON.stringify(form.values) !== JSON.stringify(form.initial);
  useEffect(() => {
    if (!dirtyForm || Platform.OS !== "web" || typeof window === "undefined") return;
    const warn = event => {
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirtyForm]);
  const formRef = useRef(null);
  useEffect(() => { formRef.current = form; }, [form]);
  const [visitEditing, setVisitEditing] = useState(false);
  const visitEditingRef = useRef(false);
  const handleVisitEditingChange = useCallback((editing) => {
    const flag = !!editing;
    visitEditingRef.current = flag;
    setVisitEditing(flag);
  }, []);
  // 하루 한 장에서 사진을 고르거나 미리 보는 동안에도 다른 기기·탭의 변경은 닫힌 뒤에 합친다.
  const [dailyEditing, setDailyEditing] = useState(false);
  const dailyEditingRef = useRef(false);
  const handleDailyEditingChange = useCallback((editing) => {
    const flag = !!editing;
    dailyEditingRef.current = flag;
    setDailyEditing(flag);
  }, []);
  function isEditing() { return !!formRef.current || visitEditingRef.current || dailyEditingRef.current; }
  // 편집 창은 열 때의 내용으로 저장하므로, 받은 구글 사진 기록은 편집이 끝난 뒤에 반영한다.
  const photoRecords = useRef([]);
  function flushPhotoRecords() {
    if (isEditing() || !photoRecords.current.length) return;
    const records = photoRecords.current.splice(0);
    set(current => records.reduce(applyPhotoRecord, current));
  }
  const [homeTab, setHomeTab] = useState("trips");
  const [footprint, setFootprint] = useState({ view: "스티커북", province: null, cityId: null, group: "전국", seq: 0 });
  const externalRef = useRef(null);
  const pendingExternal = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, N] = useState("");
  const [err, E] = useState("");
  const [focus, focusOn] = useState(null);
  const [placeInfo, setPlaceInfo] = useState(null);
  // 일정 카드 사진의 크게 보기와 고르기 창. 둘 중 하나라도 열려 있으면 값이 있다.
  const [coverUi, setCoverUi] = useState(null);
  const coverUiRef = useRef(null);
  useEffect(() => { coverUiRef.current = coverUi; }, [coverUi]);
  const [placed, setPlaced] = useState(null);
  useEffect(() => {
    if (!placed) return;
    const timer = setTimeout(() => {
      setPlaced(null);
      N(current => current === placed.message ? "" : current);
    }, 6000);
    return () => clearTimeout(timer);
  }, [placed]);
  const [undo, setUndo] = useState(null);
  const undoRef = useRef(null);
  useEffect(() => {
    undoRef.current = undo;
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8000);
    return () => {
      clearTimeout(timer);
      // 되돌릴 수 있는 동안에는 카드 사진 파일을 남기고, 끝났을 때 아무도 안 쓰는 것만 지운다.
      const used = photoIds(latestData.current);
      removePhotos(undo.covers.filter(id => !used.has(id))).catch(() => {});
    };
  }, [undo]);
  const scroll = useRef();
  const scrollInfo = useRef({ top: 0, height: 0, offset: 0, contentHeight: 0 });
  const queue = useRef(Promise.resolve());
  const commonStored = useRef(null);
  const [photoJob, setPhotoJob] = useState(null);
  // 삭제가 먼저 공유되면 되돌린 옛 내용이 상대 기기의 수정과 부딪히므로, 되돌릴 수 있는 동안 자동 동기화를 쉰다.
  const cloud = useCloudSync(data,restoreCloud,() => isEditing() || !!undoRef.current,!!form || visitEditing || dailyEditing || !!undo,!!photoJob);
  const [retryBatch, setRetryBatch] = useState(null);
  const importing = useRef(false);
  const busyPhotos = !!photoJob;
  const [photoView, setPhotoView] = useState(ALL_PHOTOS);
  const all = data?.destinations || [];
  const t = all.find(x => x.id === data?.selectedId) || all[0];
  const [photoDayView, setPhotoDayView] = useState("all");
  const [photoAlbumMode, setPhotoAlbumMode] = useState("모아보기");
  const [photoBatch, setPhotoBatch] = useState(false);
  const [photoSelectedIds, setPhotoSelectedIds] = useState(() => new Set());
  const [photoBatchAction, setPhotoBatchAction] = useState("");
  const exitPhotoBatch = () => {
    setPhotoBatch(false);
    setPhotoBatchAction("");
    setPhotoSelectedIds(new Set());
  };
  const startPhotoBatch = () => {
    setPhotoSelectedIds(new Set());
    setPhotoBatchAction("");
    setPhotoBatch(true);
  };
  const togglePhotoId = (id) => {
    setPhotoSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const togglePhotoList = (ids, allSelected) => {
    setPhotoSelectedIds(prev => {
      const next = new Set(prev);
      for (const id of ids) {
        if (allSelected) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };
  const [photoWait, setPhotoWait] = useState("idle");
  useEffect(() => {
    if (Platform.OS !== "web" || !photoBatch || photoBatchAction) return;
    const onKey = (e) => {
      if (e.key === "Escape") {
        setPhotoBatch(false);
        setPhotoBatchAction("");
        setPhotoSelectedIds(new Set());
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [photoBatch, photoBatchAction]);
  const [uploads, setUploads] = useState(NO_UPLOADS);
  const photosOnline = cloud.supported && cloud.ready && cloud.access === "open";
  const photoCloud = useRef({ shared: false, canUpload: false, settled: false });
  useEffect(() => {
    photoCloud.current = { shared: cloud.supported, canUpload: photosOnline, settled: cloud.status.kind === "linked" };
  }, [cloud.supported, photosOnline, cloud.status.kind]);
  const hasData = !!data;
  // 상세 주소로 바로 열거나 새로고침하면 처음 한 번 오늘 일차를 보여 준다.
  const openedPath = useRef(path);
  const openedToday = useRef(false);
  // 1일차가 먼저 보였다가 바뀌지 않도록 그리기 전에 옮긴다.
  useLayoutEffect(() => {
    if (!hasData || openedToday.current) return;
    openedToday.current = true;
    if (openedPath.current !== "/trip") return;
    const current = data.destinations.find(x => x.id === data.selectedId) || data.destinations[0];
    D(tripTodayIndex(current) ?? 0);
  }, [hasData, data]);
  // 밤새 열어 둔 앱으로 다른 날 돌아오면 오늘 일차로 옮긴다.
  const seenDate = useRef(null);
  const resume = useRef(null);
  useEffect(() => {
    resume.current = () => {
      const today = new Date().toDateString();
      if (today === seenDate.current) return;
      // 편집 중이면 날짜를 남겨 두고 다음에 돌아올 때 다시 본다.
      if (page === 0 && (isEditing() || placePicker || placeInfo || coverUi || dragging)) return;
      seenDate.current = today;
      const state = latestData.current;
      const current = state?.destinations.find(x => x.id === state.selectedId) || state?.destinations[0];
      const index = page === 0 ? tripTodayIndex(current) : null;
      if (index === null) return;
      focusOn(null);
      setPlaced(null);
      D(index);
    };
  });
  useEffect(() => {
    seenDate.current = new Date().toDateString();
    const subscription = AppState.addEventListener("change", state => { if (state === "active") resume.current(); });
    return () => subscription?.remove();
  }, []);
  // 동기화가 끝날 때마다 밀린 사진 작업을 바로 이어서 한다.
  const linkedStatus = cloud.status.kind === "linked" ? cloud.status : null;
  const photoKey = data ? [...photoIds(data)].join() : "";
  useEffect(() => {
    if (!PHOTOS_SUPPORTED || !hasData || busyPhotos) return;
    const run = async () => { await retryRestores(); runUploads(() => ({
      ...photoCloud.current,
      importing: importing.current,
      readSharedIds: cloud.readSharedIds,
      // 편집 중이라 보류한 다른 탭의 기록에서 쓰는 사진 파일도 지우지 않는다.
      ids: new Set([...photoIds(latestData.current), ...photoIds(pendingExternal.current?.value), ...(undoRef.current?.covers || [])]),
    }), setUploads); };
    run();
    const timer = setInterval(run, 60000);
    window.addEventListener("online", run);
    return () => { clearInterval(timer); window.removeEventListener("online", run); };
  }, [hasData, photoKey, photosOnline, linkedStatus, cloud.readSharedIds, busyPhotos]);
  useEffect(() => {
    injectWebStyles();
    (async () => {
      const interrupted = interruptedPhotos();
      if (interrupted) N(interrupted);
      try {
        const v2 = await AsyncStorage.getItem(key);
        const read = raw => syncStatePlaces(validateState(repairState(JSON.parse(raw))));
        if (v2) {
          // 앱을 닫아 둔 사이 구버전 탭이 저장했을 수 있어, 새 앱이 마지막으로 적어 둔 두 번째 사진·댓글과 견줘 읽는다.
          const base = { photoComments: null };
          try { base.dailyPhotos = JSON.parse(await AsyncStorage.getItem(extrasKey))?.dailyPhotos; } catch {}
          try { base.photoComments = JSON.parse(await AsyncStorage.getItem(commentsKey)); } catch {}
          const initial = unpackLocal(v2, base).state; commonStored.current = initial; set(initial); return;
        }
        const v1 = await AsyncStorage.getItem(legacyKey);
        if (v1) {
          const state = read(v1);
          await AsyncStorage.setItem(key, v1);
          commonStored.current = state;
          set(state);
          return;
        }
        const initial = createInitialState(); commonStored.current = initial; set(initial);
      } catch {
        setLoadFailed(true);
      }
    })();
  }, []);
  useEffect(() => {
    if (!data) return;
    if (externalRef.current === data) return;
    queue.current = queue.current.then(async () => {
      if (data !== latestData.current) return;
      let toWrite = data, absorbed = null;
      const pendingBefore = pendingExternal.current;
      // 같은 브라우저의 다른 탭이 그사이 저장한 변경이 있으면 마지막 공통 기준(commonStored)으로 합쳐 덮어쓰기를 막는다.
      try {
        const storedRaw = await AsyncStorage.getItem(key);
        if (data !== latestData.current) return;
        if (storedRaw && commonStored.current) {
          const storedState = unpackLocal(storedRaw, pendingExternal.current?.value || commonStored.current).state;
          absorbed = storedState;
          if (syncPayload(storedState) !== syncPayload(commonStored.current) && syncPayload(storedState) !== syncPayload(data)) {
            const merged = mergeTab(commonStored.current, data, storedState);
            toWrite = merged;
            latestData.current = merged;
            externalRef.current = merged;
            setData(merged);
          }
        }
      } catch {}
      if (data !== latestData.current && toWrite === data) return;
      await saveLocal(toWrite);
      commonStored.current = toWrite;
      // 보류한 다른 탭의 변경은 방금 읽은 저장본에 들어 있다. 편집이 끝날 때 옛 기준으로 다시 합치면 그사이 지운 기록이 되살아난다.
      if (absorbed && pendingExternal.current) {
        pendingExternal.current = pendingExternal.current === pendingBefore ? null : { ...pendingExternal.current, base: absorbed };
      }
      if ((toWrite.visitedCities && toWrite.visitedCities.length > 0) || (toWrite.visitedCityMeta && Object.keys(toWrite.visitedCityMeta).length > 0)) {
        // 기존 영구 발자취 백업과 합쳐서 저장(축소/덮어쓰기 방지)
        let prevFp = {};
        try { prevFp = JSON.parse((await AsyncStorage.getItem(footprintsBackupKey)) || "{}") || {}; } catch {}
        const mergedCities = [...new Set([...(Array.isArray(prevFp.visitedCities) ? prevFp.visitedCities : []), ...(toWrite.visitedCities || [])])];
        const mergedMeta = { ...(prevFp.visitedCityMeta || {}) };
        for (const [cid, entry] of Object.entries(toWrite.visitedCityMeta || {})) {
          mergedMeta[cid] = entry;
        }
        await AsyncStorage.setItem(
          footprintsBackupKey,
          JSON.stringify({ visitedCities: mergedCities, visitedCityMeta: mergedMeta }),
        );
      }
    }).catch(() => N("기기에 저장하지 못했어요. 저장 공간을 확인해 주세요."));
  }, [data]);
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    // 같은 브라우저의 다른 탭이 저장한 최신 상태를 즉시 반영해 구버전 탭의 역덮어쓰기를 방지
    const onStorage = (e) => {
      if (e.key !== key || !e.newValue) return;
      try {
        const read = () => unpackLocal(e.newValue, pendingExternal.current?.value || commonStored.current || latestData.current);
        const parsed = read().state;
        if (formRef.current || visitEditingRef.current || dailyEditingRef.current) {
          // 편집 창은 열 때의 내용을 기준으로 저장하므로, 닫힌 뒤에 합친다.
          pendingExternal.current = { base: pendingExternal.current?.base || commonStored.current || latestData.current, value: parsed };
          return;
        }
        queue.current = queue.current.then(async () => {
          const base = commonStored.current || latestData.current;
          if (formRef.current || visitEditingRef.current || dailyEditingRef.current) {
            pendingExternal.current = { base, value: read().state };
            return;
          }
          // 기다리는 동안 기준이 바뀌었을 수 있어 지금 기준으로 다시 읽는다.
          const { state: parsed, repaired } = read();
          const merged = mergeTab(base, latestData.current, parsed);
          latestData.current = merged;
          externalRef.current = merged;
          setData(merged);
          if (repaired || syncPayload(merged) !== syncPayload(parsed)) {
            await saveLocal(merged);
            commonStored.current = merged;
          } else {
            commonStored.current = parsed;
          }
        }).catch(() => N("다른 탭의 변경을 저장하지 못했어요."));
      } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    if (form || visitEditing || dailyEditing) return;
    if (pendingExternal.current) {
      const { base, value } = pendingExternal.current;
      pendingExternal.current = null;
      set(current => mergeTab(base, current, value));
    }
    // 편집 중에 모아 둔 구글 사진 기록은 보류한 다른 탭의 변경을 합친 뒤에 반영한다.
    const records = photoRecords.current.splice(0);
    if (records.length) set(current => records.reduce(applyPhotoRecord, current));
  }, [form, visitEditing, dailyEditing]);
  // 화면, 여행, 일차, 탭이 바뀌면 카드 사진 창을 닫는다.
  const coverScope = [page, data?.selectedId, day, mode].join();
  const [seenCoverScope, setSeenCoverScope] = useState(coverScope);
  if (seenCoverScope !== coverScope) {
    setSeenCoverScope(coverScope);
    setCoverUi(null);
  }
  async function restoreCloud(value,expected,message) {
    let next=syncStatePlaces(validateState(value));
    const cur=latestData.current;
    // 구버전 캐시 기기가 visitedCities 필드 자체 없이 올린 스냅샷이 와도 로컬 발자취가 날아가지 않도록 보호
    if (next.visitedCities === undefined && cur?.visitedCities?.length > 0) {
      next = {
        ...next,
        visitedCities: cur.visitedCities,
        visitedCityMeta: cur.visitedCityMeta || {},
      };
    }
    const work=queue.current.then(async()=>{
      if(formRef.current||visitEditingRef.current||dailyEditingRef.current||syncPayload(latestData.current)!==expected)throw Error("local-changed");
      await AsyncStorage.setItem(previousKey,JSON.stringify(latestData.current));
      if(formRef.current||visitEditingRef.current||dailyEditingRef.current||syncPayload(latestData.current)!==expected)throw Error("local-changed");
      await saveLocal(next);
      if(formRef.current||visitEditingRef.current||dailyEditingRef.current||syncPayload(latestData.current)!==expected){
        await saveLocal(latestData.current);throw Error("local-changed");
      }
      // 보고 있던 여행이 남아 있으면 일차와 지도를 그대로 둔다.
      const viewing=latestData.current.selectedId,keep=next.destinations.some(x=>x.id===viewing);
      if(keep)next={...next,selectedId:viewing};
      latestData.current=next;commonStored.current=next;set(next);
      if(!keep){D(0);focusOn(null);setMobileMap(false);}
      if(message)N(message);
    });
    queue.current=work.catch(()=>{});
    await work;
    return next;
  }
  if (loadFailed) return <RecoveryScreen storageKeys={[key, legacyKey, META_KEY, extrasKey, commentsKey]} />;
  if (cloud.access === "locked") return <PasswordScreen login={cloud.login} />;
  if (!data || cloud.access === "checking" || waitingFonts) return <View style={{
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.bg
  }}>
        {notice ? <Text style={txt(15, "600", theme.inkSub)}>{notice}</Text> : <ActivityIndicator size="large" color={theme.green} />}
      </View>;
  const backToList = () => {
    lastViewport.current = null;
    // 상세에서 실패한 편집/선택 상태만 닫고 여행 데이터와 동기화 상태는 유지한다.
    formRef.current = null;
    F(null);
    showPlaces(null);
    setPlaceInfo(null);
    setCoverUi(null);
    focusOn(null);
    setDragging(false);
    setMobileMap(false);
    setEditingChecklist(false);
    exitPhotoBatch();
    D(0);
    M("일정");
    setHomeTab("trips");
    // 넓은 화면은 목록 옆에 발자취도 그리므로 오류가 난 지역을 다시 열지 않는다.
    handleVisitEditingChange(false);
    handleDailyEditingChange(false);
    setFootprint({ view: "스티커북", province: null, cityId: null, group: "전국", seq: 0 });
    go("/", true);
  };
  return <ErrorBoundary trip={page === 0 ? t : null} scope={page === 0 ? "상세 준비" : "화면 준비"}
    resetKey={path + ":" + t?.id} onBack={backToList}>
    <PlannerScreen trip={t} mode={mode} photoView={photoView} detail={page === 0} day={day} render={(photoDays, covers) => {
  // 상세에서 쓰는 계산도 경계 아래에서 실행해야 Planner의 저장/동기화 상태가 살아 있다.
  const detail = page === 0;
  const b = t.basic;
  const days = t.days;
  const safeDay = Math.min(day, days.length - 1);
  const items = days[safeDay].items;
  const reorderItem = (id, target) => set(current => ({ ...current, destinations: current.destinations.map(trip => trip.id === t.id ? { ...trip, days: trip.days.map((d,j) => j === safeDay ? reorderDay(d,id,target) : d) } : trip) }));
  const places = detail ? savedPlaces(t).sort((a,b)=>Number(savedPlaceDays(t,a).length>0)-Number(savedPlaceDays(t,b).length>0)) : [];
  const isPrepExpense = mode === "경비" && expenseScope === "prep";
  const expenses = !detail ? [] : isPrepExpense ? (t.ledger?.prep || []) : (t.ledger["day" + (safeDay + 1)] || []);
  const spent = detail ? total(t) : 0;
  const delta = detail ? offset(b.travelDate) : null;
  const select = (x, initialMode = "일정") => {
    set(current => ({
      ...current,
      selectedId: x.id
    }));
    focusOn(null);
    setMobileMap(false);
    setEditingChecklist(false);
    setExpenseScope("day");
    setPhotoDayView("all");
    setPhotoAlbumMode("모아보기");
    exitPhotoBatch();
    if (initialMode === "사진") setPhotoView(ALL_PHOTOS);
    D(tripTodayIndex(x) ?? 0);
    P(0);
    M(initialMode);
  };
  const setFeaturedTrip = id => set(current => {
    if (id !== null && !current.destinations.some(x => x.id === id)) return current;
    return { ...current, featuredTripId: id };
  });
  const patch = change => {
    const targetId = t.id;
    set(current => ({
      ...current,
      destinations: current.destinations.map(x => x.id === targetId ? {
        ...x,
        ...(typeof change === "function" ? change(x) : change)
      } : x)
    }));
  };
  const removeWithUndo = (change, message) => {
    const targetId = t.id;
    const before = latestData.current.destinations.find(x => x.id === targetId);
    if (!before) return;
    const removed = removedEntries(before, { ...before, ...change(before) });
    patch(change);
    if (!removed.length) return;
    const covers = removed.map(x => x.kind === "candidates" ? fileCoverId(x.value.cover) : "").filter(Boolean);
    const next = { tripId: targetId, message: typeof message === "function" ? message(removed.length) : message, removed, covers };
    undoRef.current = next;
    setUndo(next);
  };
  const applyUndo = () => {
    if (!undo) return;
    const { tripId, removed } = undo;
    setUndo(null);
    set(current => {
      const target = current.destinations.find(x => x.id === tripId);
      if (!target) return current;
      const restored = restoreEntries(target, removed);
      return restored === target ? current : { ...current, destinations: current.destinations.map(x => x === target ? restored : x) };
    });
  };
  const closeForm = () => {
    if (!form) return;
    if (form.confirm) {
      F({ ...form, confirm: null });
      return false;
    } else if (dirtyForm) {
      F({ ...form, confirm: "discard" });
      return false;
    } else F(null);
  };
  const submitForm = () => {
    const message = form.save(form.values);
    if (message) E(message); else F(null);
  };
  const open = (title, fields, values, save, remove, extra = {}) => {
    E("");
    F({
      title,
      fields,
      values,
      initial: values,
      save,
      remove,
      ...extra
    });
  };
  function trip(edit = false, name = "", province = "", scope = "domestic") {
    const targetScope = edit ? (isOverseasTrip(t) ? "overseas" : "domestic") : scope;
    const targetProvince = province || (targetScope === "overseas" ? "일본" : "전남");
    const resolvedTransport = edit ? resolveDomesticTransport(t, all) : { value: "lf", auto: false };
    open(edit ? "여행 수정" : "새 여행", [["trip"]], edit ? {
      ...b,
      transport: resolvedTransport.value,
      transportAuto: resolvedTransport.auto,
      name: t.name,
      province: t.province,
      municipality: resolveTripMunicipality({ ...t, scope: targetScope }),
      scope: targetScope,
      date: b.travelDate,
      count: String(t.days.length),
      budget: String(b.budget ?? 0),
      people: String(b.people ?? 2)
    } : {
      name,
      province: targetProvince,
      municipality: resolveTripMunicipality({ name, province: targetProvince, scope: targetScope }),
      scope: targetScope,
      transport: "lf",
      transportAuto: false,
      date: "",
      count: "2",
      budget: "0",
      people: "2",
      departure: "전주",
      status: "계획 중"
    }, v => {
      if (!v.name.trim()) return "여행 이름을 입력해 주세요.";
      if (v.date && !dated(v.date)) return "출발일을 확인해 주세요.";
      if (!/^\d{0,12}$/.test(v.budget)) return "예산은 12자리까지 입력할 수 있어요.";
      if (!/^([1-9]\d{0,2})$/.test(v.people)) return "여행 인원을 확인해 주세요.";
      if (!edit && !/^([1-9]|1[0-4])$/.test(v.count)) return "여행 기간은 1일부터 14일까지 선택할 수 있어요.";
      if (edit) {
        patch(current => tripFormPatch(current, v));
      } else {
        const x = create(v.name.trim(), v.province, +v.count, resolveTripMunicipality(v));
        const next = { ...x, ...tripFormPatch(x, v) };
        set(current => ({
          ...current,
          selectedId: x.id,
          destinations: [next, ...current.destinations]
        }));
        focusOn(null);
        setMobileMap(false);
        setPhotoAlbumMode("모아보기");
        exitPhotoBatch();
        D(0);
        P(0);
        M("일정");
      }
    }, edit && all.length > 1 ? () => {
      const targetId = t.id;
      removePhotos([...tripPhotos(t).map(p => p.id), ...coverFileIds(t)]).catch(() => {});
      focusOn(null);
      setMobileMap(false);
      setPhotoAlbumMode("모아보기");
      exitPhotoBatch();
      D(0);
      P(2);
      set(current => {
        const rest = current.destinations.filter(x => x.id !== targetId);
        return rest.length ? {
          ...current,
          selectedId: rest[0].id,
          ...(current.featuredTripId === targetId ? { featuredTripId: null } : {}),
          destinations: rest
        } : current;
      });
    } : null, { kind: "trip", edit, submitLabel: edit ? "저장하기" : "여행 만들기" });
  }
  function createFromTemplate(preset) {
    const x = create(preset.name, preset.province, preset.days || 2);
    const next = {
      ...x,
      scope: preset.scope || "domestic",
      basic: { ...x.basic, status: "계획 중" },
      days: x.days.map((d, idx) => idx === 0 ? {
        ...d,
        items: (preset.spots || []).map(s => ({
          id: makeId(),
          time: s.time || "",
          place: s.place,
          type: s.type || "관광",
          duration: s.duration || "",
          address: s.address || "",
          memo: s.memo || "",
          position: s.position || null,
          completed: false
        }))
      } : d)
    };
    set(current => ({ ...current, selectedId: next.id, destinations: [next, ...current.destinations] }));
    focusOn(null);
    setMobileMap(false);
    setPhotoAlbumMode("모아보기");
    exitPhotoBatch();
    D(0);
    P(0);
    M("일정");
    N(preset.name + " 여행을 추가했어요.");
  }
  function editTransfer(from, to) {
    const existing = (days[safeDay].transfers || []).find((v) => v.fromId === from.id && v.toId === to.id);
    const guess = estimateTransfer(t, from, to, { overseas: isOverseasTrip(t) });
    open("이동 설정", [["mode", "교통수단", transportModes], ["minutes", "이동 시간 (분, 예: 15, 55~70)", "text"]],
      existing ? { ...existing, minutes: String(existing.minutes) }
        : guess ? { mode: guess.mode || "대중교통", minutes: guess.minutes ? String(guess.minutes) : "" }
        : { mode: "도보", minutes: "" }, (v) => {
        const rawMin = String(v.minutes ?? "").trim();
        const single = rawMin.match(/^(\d{1,4})$/);
        const range = rawMin.match(/^(\d{1,4})\s*[~-]\s*(\d{1,4})$/);
        let savedMinutes = null;
        if (single) {
          const n = Number(single[1]);
          if (n >= 1 && n <= 1440) savedMinutes = n;
        } else if (range) {
          const a = Number(range[1]);
          const b = Number(range[2]);
          if (a >= 1 && b >= a && b <= 1440) savedMinutes = `${a}~${b}`;
        }
        if (!transportModes.includes(v.mode) || savedMinutes === null) {
          return "1~1,440분 사이로 입력해 주세요. 55~70처럼 범위도 가능해요.";
        }
        patch({ days: days.map((d,i) => i === safeDay ? { ...d, transfers: [...(d.transfers || []).filter((a) => !(a.fromId === from.id && a.toId === to.id)), { fromId: from.id, toId: to.id, mode: v.mode, minutes: savedMinutes }] } : d) });
      }, existing ? () => removeWithUndo(current => ({ days: current.days.map((d,i) => i === safeDay ? { ...d, transfers: (d.transfers || []).filter((v) => !(v.fromId === from.id && v.toId === to.id)) } : d) }), "이동 설정을 지웠어요.") : null,
      { submitLabel: "이동 설정 저장", kind: "transfer", km: guess?.mode ? guess.km : null, minutesByMode: {} });
  }
  const editBudget = () => open("예산 수정", [["budget", "여행 예산 (원)", "number"]],
    { budget: String(b.budget ?? 0) }, ({ budget }) => {
      const amount = budget.trim().replace(/,/g, "");
      if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(budget.trim()) || amount.length > 12) return "예산은 12자리 이내의 숫자로 입력해 주세요.";
      patch(current => ({ basic: { ...current.basic, budget: Number(amount) } }));
    }, null, { kind: "budget", submitLabel: "예산 저장" });

  function entry(type, x, initial = {}, manualPlace = false) {
    const plan = type === "일정";
    const useManualPlace = manualPlace || (plan && !!x?.manualPlace);
    const cost = type === "지출";
    const pack = type === "준비물";
    const field = plan ? "place" : cost ? "title" : pack ? "text" : "name";
    const newId = makeId();
    const ledgerKey = isPrepExpense ? "prep" : "day" + (safeDay + 1);
    const fields = [[field, plan ? "장소" : cost ? "지출 내역" : type, plan ? "place" : cost ? "expenseTitle" : !x ? "multi" : undefined]];
    const currency = cost ? tripCurrency(t) : null;
    const localOpt = currency ? `${currency.code} (${currency.symbol})` : "";
    const krwOpt = "KRW (원)";
    if (plan && days.length > 1) fields.push(["targetDay", "방문할 날짜", "day"]);
    if (plan) fields.push(["time", "시간", "clock"], ["type", "분류", kinds]);
    if (cost && currency) fields.push(["inputCurrency", "결제 통화", [localOpt, krwOpt]]);
    if (cost) fields.push(["amount", currency ? "금액" : "금액 (원)", "number"], ["category", "분류", ["숙박", "항공", "교통", "식비", "카페", "관광", "쇼핑", "기타"]]);
    if (!pack) fields.push(["memo", "메모", "multi"]);
    const initialCostValues = cost && currency
      ? (x
        ? {
            inputCurrency: x.originalCurrency === currency.code && Number(x.originalAmount) > 0 ? localOpt : krwOpt,
            amount: String(x.originalCurrency === currency.code && Number(x.originalAmount) > 0 ? x.originalAmount : x.amount ?? ""),
          }
        : { inputCurrency: localOpt })
      : {};
    const removeEntry = () => removeWithUndo(current => {
      if (plan) {
        // 그사이 다른 기기에서 날짜를 옮겼어도 같은 일정을 찾아 지운다.
        const has = d => d?.items.some(y => y.id === x.id);
        const at = has(current.days[safeDay]) ? safeDay : current.days.findIndex(has);
        return { days: current.days.map((d, i) => i === at ? { ...d, items: without(d.items, x) } : d) };
      }
      if (cost) return { ledger: { ...current.ledger, [ledgerKey]: without(current.ledger?.[ledgerKey], x) } };
      if (pack) return { checklist: without(current.checklist, x) };
      return { candidates: { ...current.candidates, places: without(current.candidates?.places, x) } };
    }, `${shortName(x[field])} ${plan ? "일정을" : cost ? "지출을" : pack ? "준비물을" : "장소를"} 지웠어요.`);
    const prefix = cost ? (isPrepExpense ? "준비 경비 · " : (safeDay + 1) + "일차 · ") : "";
    open(prefix + type + (x ? " 수정" : " 추가"), fields, x ? { ...x, ...initialCostValues, ...(plan ? { manualPlace: useManualPlace, targetDay: safeDay } : {}) } : {
      [field]: "",
      ...(plan ? {
        type: "관광", manualPlace: useManualPlace, targetDay: safeDay
      } : cost ? {
        category: isPrepExpense ? "숙박" : "식비",
        ...initialCostValues,
      } : {}),
      ...initial
    }, v => {
      if (!v[field]?.trim()) return plan ? "장소를 검색하거나 직접 입력해 주세요." : "이름을 입력해 주세요.";
      if (plan && v.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)) return "시간은 09:30처럼 입력해 주세요.";
      const rawAmountStr = String(v.amount ?? "").replace(/,/g, "").trim();
      const rawAmount = Number(rawAmountStr);
      if (cost && (!/^\d{1,12}(\.\d{1,2})?$/.test(rawAmountStr) || !Number.isFinite(rawAmount) || rawAmount <= 0)) return "금액을 숫자로 입력해 주세요.";
      const isLocalInput = cost && currency && v.inputCurrency === localOpt;
      const cleanValues = { ...v };
      delete cleanValues.inputCurrency;
      const next = {
        ...cleanValues,
        id: x?.id || newId,
        ...(cost ? {
          amount: isLocalInput && x?.originalCurrency === currency.code && Number(x.originalAmount) === rawAmount ? x.amount : isLocalInput ? foreignToKrw(rawAmount, currency) : Math.round(rawAmount),
          ...(isLocalInput
            ? { originalAmount: rawAmount, originalCurrency: currency.code }
            : { originalAmount: undefined, originalCurrency: undefined }),
        } : {})
      };
      if (plan) {
        const { targetDay: target, ...item } = next;
        if (!days[target]) return "방문할 날짜를 선택해 주세요.";
        const apply = list => x ? updateItineraryItem(list, safeDay, target, item) : appendItineraryItem(list, target, item);
        patch(current => ({ days: apply(current.days) }));
        const at = apply(days)[target].items.findIndex(y => y.id === item.id);
        const moved = target !== safeDay;
        if (!x || moved || at !== items.findIndex(y => y.id === item.id)) {
          const where = `${target + 1}일차 ${at + 1}번째`;
          const message = `${item.place.trim()}: ${where}${!x ? "에 추가했어요." : moved ? "로 옮겼어요." : "로 순서가 바뀌었어요."}`;
          N(message);
          setPlaced({ id: item.id, message });
        }
        if (moved || mode !== "일정") {
          focusOn(null);
          setPlaceInfo(null);
          D(target);
          M("일정");
        }
      } else if (pack) {
        if (x) {
          patch(current => ({ checklist: current.checklist.map(y => (x.id ? y.id === x.id : y === x) ? { ...y, text: v.text.trim() } : y) }));
        } else {
          const additions = checklistLines(v.text).map(text => ({ id: makeId(), text, checked: false }));
          patch(current => ({ checklist: [...current.checklist, ...additions] }));
          N("준비물 " + additions.length + "개를 추가했어요.");
        }
      } else if (cost) {
        patch(current => {
          const list = current.ledger[ledgerKey] || [];
          return { ledger: { ...current.ledger, [ledgerKey]: x ? list.map(y => (x.id ? y.id === x.id : y === x) ? next : y) : [...list, next] } };
        });
      }
    }, x ? removeEntry : null, { kind: plan ? "itinerary" : pack && !x ? "packing" : undefined, fromDay: x ? safeDay : null, manualPlace: useManualPlace, submitLabel: x ? "저장하기" : cost ? "지출 기록하기" : type + " 추가" });
  }
  function candidateForm(original, initial = {}, manual = false) {
    const values = original ? candidateFields(original) : {
      place: "", type: "관광", memo: "", manualPlace: manual, ...initial
    };
    if (original && !values.source && !values.position && !values.address) values.manualPlace = true;
    open(original ? "저장한 장소 수정" : "장소 저장", [
      ["place", "장소", "place"], ["type", "분류", kinds], ["memo", "메모", "multi"]
    ], values, v => {
      if (!v.place?.trim()) return "장소 이름을 입력해 주세요.";
      if (duplicatePlace(places, v, original)) return "이미 저장된 장소예요.";
      patch(current => placeChanges(current, v, original));
    }, original && savedPlaceDays(t,original).length === 0 ? () => removeWithUndo(current => removeSelectedPlaces(current, [original.savedPlaceKey]), `${shortName(original.name)} 장소를 지웠어요.`) : null,
    { kind: "candidate", linked: !!original && savedPlaceDays(t, original).length > 0, manualPlace: !!values.manualPlace, submitLabel: original ? "저장하기" : "장소 저장하기" });
  }
  const changeDay = i => {
    focusOn(null);
    if (placed) N(current => current === placed.message ? "" : current);
    setPlaced(null);
    D(i);
  };
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const dayDateAt = (idx) => {
    if (!detail || !dated(b.travelDate)) return null;
    const [y, m, d] = b.travelDate.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + idx));
    return {
      y: dt.getUTCFullYear(),
      m: dt.getUTCMonth() + 1,
      d: dt.getUTCDate(),
      dow: weekdays[dt.getUTCDay()],
    };
  };
  const dayDates = days.map((_, i) => dayDateAt(i));
  const dateRangeLabel = (() => {
    const start = dayDates[0];
    if (!start) return "";
    const end = dayDates[dayDates.length - 1];
    const p2 = (n) => String(n).padStart(2, "0");
    if (!end || days.length <= 1) return `${start.y}.${p2(start.m)}.${p2(start.d)}(${start.dow})`;
    const endStr = end.y !== start.y ? `${end.y}.${p2(end.m)}.${p2(end.d)}` : `${p2(end.m)}.${p2(end.d)}`;
    return `${start.y}.${p2(start.m)}.${p2(start.d)} ~ ${endStr}`;
  })();
  const dates = days.map((_, i) => i + 1 + "일차");
  const dayPicker = <CategoryStrip gap={8} prevLabel="이전 날짜" nextLabel="다음 날짜"
    selectedIndex={mode === "경비" ? (expenseScope === "prep" ? 0 : safeDay + 1) : safeDay}>
    {mode === "경비" && <TossPressable key="prep" accessibilityLabel="준비 경비" onPress={()=>setExpenseScope("prep")} hoverBg={expenseScope==="prep"?theme.greenSoftHover:"#F7E6BF"}
      style={{minHeight:42,paddingHorizontal:15,paddingVertical:6,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:expenseScope==="prep"?theme.greenSoft:theme.inputBg}}>
      <Text style={txt(13,"700",expenseScope==="prep"?theme.greenDark:theme.inkSub)}>준비 경비</Text>
    </TossPressable>}
    {dates.map((label,i)=>{
      const active = mode === "경비" ? expenseScope === "day" && i === safeDay : i === safeDay;
      const dt = dayDates[i];
      return <TossPressable key={label} accessibilityState={{ selected: active }} accessibilityLabel={dt ? `${label} ${dt.m}월 ${dt.d}일 ${dt.dow}요일` : label} onPress={()=>{if(mode==="경비")setExpenseScope("day");changeDay(i);}} hoverBg={active?theme.greenSoftHover:"#F7E6BF"}
      style={{minHeight:42,paddingHorizontal:14,paddingVertical:6,borderRadius:12,alignItems:"center",justifyContent:"center",gap:1,borderWidth:1.5,borderColor:active?theme.ink:theme.line,backgroundColor:active?theme.gold:theme.surfaceTint}}>
      <Text style={txt(13,"700",active?theme.ink:theme.inkSub)}>{label}</Text>
      {dt && <Text style={{fontSize:11,fontWeight:"600",color:active?theme.greenDark:theme.gray,fontVariant:["tabular-nums"]}}>{`${dt.m}.${dt.d}(${dt.dow})`}</Text>}
    </TossPressable>;
    })}
  </CategoryStrip>;
  const dday = delta === null ? "날짜 미정" : delta === 0 ? "D-DAY" : delta > 0 ? "D-" + delta : -delta < days.length ? 1 - delta + "일차" : b.travelDate;
  const subtitle = [dateRangeLabel, b.departure && b.departure + " 출발", duration(t), b.people + "명"].filter(Boolean).join(" / ");
  const compactRange = width < 370 && dayDates[0] && dayDates[0].y === dayDates.at(-1)?.y;
  const mobileRange = compactRange ? dateRangeLabel.slice(5).replace(" ~ ", "~") : dateRangeLabel;
  const mobileSubtitle = [mobileRange, duration(t)].filter(Boolean).join(" / ");
  const notes = () => open("여행 메모", [["notes", "기억할 내용", "multi"]], {
    notes: t.notes
  }, v => patch(v));
  const rememberViewport = viewport => {
    lastViewport.current = { tripId: t.id, day: safeDay, viewport };
  };
  const openPlaceSearch = options => {
    const last = lastViewport.current;
    const viewport = last?.tripId === t.id && last.day === safeDay ? last.viewport : null;
    showPlaces({ ...options, viewport });
  };
  const addPlace = () => openPlaceSearch({ mode: mode === "장소" ? "save" : "add" });
  const useSaved = c => {
    const pickerMode = placePicker?.mode || "add";
    showPlaces(null);
    if (pickerMode === "expense") {
      F(cur => cur && cur.save === form?.save ? {
        ...cur, values: expenseWithPlace(cur.values, c.name)
      } : cur);
      return;
    }
    const { memo, ...patchPlace } = candidateFields(c);
    if (pickerMode === "save") {
      candidateForm(null, { ...patchPlace, memo }, patchPlace.manualPlace);
      return;
    }
    if (pickerMode === "edit" && form) {
      F(cur => cur ? {
        ...cur,
        manualPlace: patchPlace.manualPlace,
        values: { ...cur.values, ...patchPlace }
      } : cur);
      return;
    }
    entry("일정", null, {
      ...patchPlace,
      memo
    }, patchPlace.manualPlace);
  };
  const moveChecklist = (from, to) => {
    if (to < 0 || to >= t.checklist.length) return;
    const next = [...t.checklist];
    next.splice(to, 0, next.splice(from, 1)[0]);
    patch({ checklist: next });
  };
  const focusSavedPlace = c => {
    for (let i=0;i<days.length;i++) {
      const item=days[i].items.find(x=>x.savedPlaceKey===c.savedPlaceKey && locationOf(t,x));
      if(item){D(i);focusOn({id:item.id});if(isDesktop)setMapVisible(true);else setMobileMap(true);return;}
    }
    if(valid(c.position)){focusOn({candidateId:c.savedPlaceKey});if(isDesktop)setMapVisible(true);else setMobileMap(true);}
  };
  const placeGroups = (() => {
    const map = new Map();
    for (const c of places) {
      const cat = (c.type || "기타").trim() || "기타";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push(c);
    }
    const ordered = [];
    for (const cat of placeCategoryOrder) {
      if (map.has(cat)) {
        ordered.push({ category: cat, items: map.get(cat) });
        map.delete(cat);
      }
    }
    for (const [cat, list] of map.entries()) {
      ordered.push({ category: cat, items: list });
    }
    return ordered;
  })();
  const activePlaceCategory = placeGroups.some(g => g.category === placeCategory) ? placeCategory : "전체";
  const visiblePlaceGroups = activePlaceCategory === "전체"
    ? placeGroups
    : placeGroups.filter(g => g.category === activePlaceCategory);

  const albumDay = photoDays.some(v => v.view === photoDayView) ? photoDayView : "all";
  // 경로에서는 선택하는 동안에만 위치를 모르는 사진 묶음을 만든다.
  const photoGroups = !detail || mode !== "사진" ? []
    : photoAlbumMode === "모아보기" ? albumGroups(t, photoView, albumDay)
      : photoBatch ? unplacedGroups(t, photoView, albumDay) : [];
  const photoSelecting = photoBatch && (photoAlbumMode === "모아보기" || photoGroups.length > 0);
  const visiblePhotoList = photoGroups.flatMap(g => g.photos);
  const photoSel = photoSelecting
    ? photoSelection(photoGroups, photoSelectedIds)
    : { chosen: [], day: 0, assigned: undefined };
  const allVisibleSelected = photoBatch && visiblePhotoList.length > 0 && photoSel.chosen.length === visiblePhotoList.length;
  const addPhotos = async (owner, retry = null) => {
    if (importing.current) return;
    const files = retry ? retry.files : await pickPhotos(setPhotoWait);
    if (!files.length || importing.current) return;
    const destinationDay = retry ? retry.day : albumDay;
    // 담는 동안 여행이 지워지거나 다른 여행으로 옮겨 갈 수 있어 그때그때 다시 찾는다.
    const findTrip = () => latestData.current.destinations.find(x => x.id === t.id);
    if (!findTrip()) { N("여행이 삭제되어 사진을 담지 않았어요."); return; }
    const room = MAX_PHOTOS - photoIds(latestData.current).size;
    if (files.length > room) {
      N(room > 0 ? `사진은 모두 합쳐 ${MAX_PHOTOS.toLocaleString("ko-KR")}장까지 담을 수 있어요. 지금은 ${room}장까지 고를 수 있어요.` : `사진 ${MAX_PHOTOS.toLocaleString("ko-KR")}장이 모두 찼어요. 지난 사진을 정리해 주세요.`);
      return;
    }
    N("");
    importing.current = true;
    setRetryBatch(null);
    const batch = {};
    try {
      const { added, failures, failed } = await importTripPhotos(files, {
        active: findTrip,
        processFile: async file => ({
          ...await addPhoto(file, { readGps: true, batch }), owner,
          ...(destinationDay > 0 ? { day: destinationDay } : {}),
        }),
        progress: (index, done) => {
          setPhotoJob({ done: index, total: files.length });
          markProgress({ done, total: files.length });
        },
        commit: photos => patch(x => ({ photos: [...tripPhotos(x), ...photos] })),
        listen: flush => {
          document.addEventListener("visibilitychange", flush);
          window.addEventListener("pagehide", flush);
          return () => {
            document.removeEventListener("visibilitychange", flush);
            window.removeEventListener("pagehide", flush);
          };
        },
      });
      const target = findTrip();
      if (!target) { N(`${t.name} 여행이 지워져서 사진을 담지 않았어요.`); return; }
      if (failed.length) setRetryBatch({ files: failed, tripId: t.id, day: destinationDay, owner });
      N((latestData.current.selectedId === t.id ? "" : `[${t.name} 여행] `) + addedMessage(target, added, failures));
    } finally {
      importing.current = false;
      markProgress(null);
      setPhotoJob(null);
    }
  };
  const removeTripPhotos = ids => {
    const selected = new Set(ids);
    patch(x => ({ photos: tripPhotos(x).filter(p => !selected.has(p.id)) }));
    removePhotos(ids).catch(() => {});
  };

  // 그사이 여행이나 장소가 없어졌을 수 있어 지금 상태에서 다시 찾는다.
  const findPlace = ({ tripId, placeKey }) => {
    const trip = latestData.current.destinations.find(x => x.id === tripId);
    return trip && savedPlaces(trip).find(x => x.savedPlaceKey === placeKey);
  };
  const applyCover = (target, value) => {
    const place = findPlace(target);
    if (!place) return false;
    const change = current => ({ ...current, destinations: current.destinations.map(x => x.id === target.tripId ? setPlaceCover(x, target.placeKey, value) : x) });
    const old = fileCoverId(place.cover), unused = !!old && !photoIds(change(latestData.current)).has(old);
    set(change);
    if (unused) removePhotos([old]).catch(() => {});
    return true;
  };
  const coverPlace = detail && mode === "일정" && coverUi?.tripId === t.id ? places.find(x => x.savedPlaceKey === coverUi.placeKey) : null;
  const coverItem = coverPlace ? items.find(x => x.id === coverUi.itemId) : null;
  const coverId = coverItem ? covers.get(coverItem.id) || "" : "";
  // 열 때 지금 카드 사진을 맨 앞에 두고, 보는 동안에는 순서를 바꾸지 않는다.
  const openCover = item => {
    const target = { tripId: t.id, itemId: item.id, placeKey: item.savedPlaceKey };
    const current = covers.get(item.id);
    if (!current) { setCoverUi({ ...target, picker: true }); return; }
    const chosen = coverOf(places.find(x => x.savedPlaceKey === item.savedPlaceKey)?.cover);
    const first = { id: current, ref: (chosen?.id === current ? chosen.kind : "album") + ":" + current };
    const rest = placePhotoIds(t, safeDay + 1, item).filter(id => id !== current).map(id => ({ id, ref: "album:" + id }));
    setCoverUi({ ...target, photos: [first, ...rest] });
  };
  const coverError = (target, error) => {
    const open = coverUiRef.current;
    if (open?.picker && open.placeKey === target.placeKey && open.tripId === target.tripId) setCoverUi({ ...open, error });
    else N(error);
  };
  const addCoverFile = async (target, file) => {
    if (importing.current) { coverError(target, "다른 사진을 담는 중이에요. 끝난 뒤에 다시 골라 주세요."); return; }
    if (!findPlace(target)) { N("장소가 삭제되어 사진을 담지 않았어요."); return; }
    if (photoIds(latestData.current).size >= MAX_PHOTOS) {
      coverError(target, `사진 ${MAX_PHOTOS.toLocaleString("ko-KR")}장이 모두 찼어요. 지난 사진을 정리해 주세요.`);
      return;
    }
    importing.current = true;
    setPhotoJob({ done: 0, total: 1 });
    markProgress({ done: 0, total: 1 });
    try {
      const { id } = await addPhoto(file);
      if (applyCover(target, "file:" + id)) setCoverUi(open => open?.placeKey === target.placeKey && open.tripId === target.tripId ? null : open);
      else {
        removePhotos([id]).catch(() => {});
        N("장소가 삭제되어 사진을 담지 않았어요.");
      }
    } catch (error) {
      coverError(target, addedMessage(t, [], [error?.name === "QuotaExceededError" ? "full" : error?.step || ""]));
    } finally {
      importing.current = false;
      markProgress(null);
      setPhotoJob(null);
    }
  };
  // 휴대폰 브라우저는 누른 순간에만 사진 선택 창을 열어 주므로, 기다리는 일 없이 바로 부른다.
  const pickCoverFile = () => {
    const target = coverUi;
    if (importing.current) { coverError(target, "다른 사진을 담는 중이에요. 끝난 뒤에 다시 골라 주세요."); return; }
    if (target.error) setCoverUi({ ...target, error: "" });
    pickPhotos(setPhotoWait, false).then(([file]) => file && addCoverFile(target, file));
  };

  const homeContent = !detail ? null : mode === "사진" ? <PhotoAlbum key={t.id} trip={t} owner={photoView} view={albumDay} mode={photoAlbumMode} batch={photoBatch} batchEnded={photoBatch && !photoSelecting} selectedIds={photoSelectedIds} selection={photoSel} batchAction={photoBatchAction} onTogglePhoto={togglePhotoId} onToggleGroup={togglePhotoList} onStartBatch={startPhotoBatch} onCloseBatchAction={() => setPhotoBatchAction("")} onBatchDone={exitPhotoBatch} canDownload={photosOnline} onRemove={removeTripPhotos}
    onDay={(ids, day, allVisible) => {
      patch(x => ({ photos: assignPhotoDay(x, ids, day) }));
      if (allVisible && albumDay !== "all") setPhotoDayView(day ?? "all");
    }}
    onAssign={(ids, stop) => patch(x => ({ photos: assignPhotoPlace(tripPhotos(x), ids, stop) }))}
    onChange={(id, values) => patch(x => ({ photos: tripPhotos(x).map(p => p.id === id ? { ...p, ...values } : p) }))} /> : mode === "장소" ? <View style={{gap:14}}>
    {places.length === 0 ? <View style={{backgroundColor:theme.surface,...cardShadow,borderRadius:15,padding:18,alignItems:"center",paddingVertical:42,gap:10}}>
      <Icon name="map-pin" size={28} color={theme.gray}/>
      <Text style={bold}>아직 저장한 장소가 없어요</Text>
      <Text style={{...muted,textAlign:"center",lineHeight:20}}>장소를 저장한 뒤 일정에 넣을 수 있어요.</Text>
    </View> : <>
      {placeGroups.length > 1 && <CategoryStrip>
        <TossPressable
          accessibilityLabel="전체 카테고리 보기"
          onPress={() => setPlaceCategory("전체")}
          hoverBg={activePlaceCategory === "전체" ? "#F6DC98" : "#EDDEBD"}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 36,
            paddingHorizontal: 12,
            borderRadius: 999, borderWidth: 1.2, borderColor: theme.ink,
            backgroundColor: activePlaceCategory === "전체" ? theme.gold : theme.surface,
          }}
        >
          <Text style={txt(12.5, "700", activePlaceCategory === "전체" ? theme.ink : theme.inkSub)}>전체</Text>
          <Text style={txt(11.5, "600", activePlaceCategory === "전체" ? theme.ink : theme.gray)}>{places.length}</Text>
        </TossPressable>
        {placeGroups.map(g => {
          const active = activePlaceCategory === g.category;
          return <TossPressable
            key={g.category}
            accessibilityLabel={g.category + " 카테고리 보기"}
            onPress={() => setPlaceCategory(g.category)}
            hoverBg={active ? "#F6DC98" : "#EDDEBD"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 36,
              paddingLeft: 8,
              paddingRight: 12,
              borderRadius: 999, borderWidth: 1.2, borderColor: theme.ink,
              backgroundColor: active ? theme.gold : theme.surface,
            }}
          >
            <CategoryBadge type={g.category} size={22} radius={999}/>
            <Text style={txt(12.5, "700", active ? theme.ink : theme.inkSub)}>{g.category}</Text>
            <Text style={txt(11.5, "600", active ? theme.ink : theme.gray)}>{g.items.length}</Text>
          </TossPressable>;
        })}
      </CategoryStrip>}

      {visiblePlaceGroups.map(group => (
        <View key={group.category} style={{gap:8}}>
          <View style={{...space,paddingHorizontal:4}}>
            <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
              <CategoryBadge type={group.category} size={26} radius={9}/>
              <Text style={txt(15,"700",theme.ink)}>{group.category}</Text>
            </View>
            <Text style={{...txt(12.5,"600",theme.gray),fontVariant:["tabular-nums"]}}>{group.items.length}곳</Text>
          </View>
          <View style={{backgroundColor:theme.surface,...cardShadow,borderRadius:14,paddingHorizontal:18,paddingVertical:4}}>
            {group.items.map((c,i)=>{
              const assigned = savedPlaceDays(t,c);
              return <View key={c.savedPlaceKey} style={{paddingVertical:12,borderBottomWidth:i===group.items.length-1?0:1,borderColor:theme.line}}>
                <View style={{...row,alignItems:"center",gap:8}}>
                  <TossPressable accessibilityLabel={c.name+" 장소 정보 보기"} onPress={()=>setPlaceInfo({kind:"place",savedPlaceKey:c.savedPlaceKey})} hoverBg="#FFF6DF" pressBg="#F9EED7" style={{flex:1,minWidth:0,gap:3,minHeight:44,justifyContent:"center",borderRadius:10,paddingVertical:2}}>
                    <Text numberOfLines={1} style={bold}>{c.name}</Text>
                    {assigned.length > 0 && <Text style={txt(12,"600",theme.greenDark)}>{assigned.map(n=>n+"일차").join(", ")} 일정</Text>}
                    {!!c.address && <Text numberOfLines={1} style={muted}>{c.address}</Text>}
                    {!!c.memo && <Text numberOfLines={2} style={{...muted,lineHeight:18}}>{c.memo}</Text>}
                  </TossPressable>
                  <View style={{flexDirection:"row",alignItems:"center",gap:4,flexShrink:0}}>
                    {valid(c.position) && <TossPressable accessibilityLabel={c.name+" 지도에서 보기"} onPress={()=>focusSavedPlace(c)} hoverBg={theme.bg} pressBg={theme.line} scaleTo={0.92} style={{width:36,height:36,justifyContent:"center",alignItems:"center",borderRadius:18}}><Icon name="map-pin" size={18} color={theme.greenDark}/></TossPressable>}
                    <TossPressable accessibilityLabel={c.name+" 일정에 추가"} onPress={()=>{const fields=candidateFields(c);entry("일정",null,fields,fields.manualPlace);}} hoverBg={theme.greenSoftHover} pressBg={theme.greenSoftHover} scaleTo={0.95} style={{flexDirection:"row",gap:3,alignItems:"center",justifyContent:"center",paddingHorizontal:10,minHeight:34,borderRadius:999,backgroundColor:theme.greenSoft}}>
                      <Icon name="plus" size={13} color={theme.greenDark}/><Text style={txt(12,"700",theme.greenDark)}>추가</Text>
                    </TossPressable>
                  </View>
                </View>
              </View>;
            })}
          </View>
        </View>
      ))}
    </>}
  </View> : mode === "경비" ? <ExpensePanel trip={t} expenses={expenses} spent={spent} day={safeDay} isPrep={isPrepExpense} editBudget={editBudget} editExpense={x => entry("지출", x)} onUpdateExchangeRate={rate => patch(x => ({ basic: { ...x.basic, exchangeRate: rate, exchangeRateCurrency: tripCurrency(x)?.code } }))} /> : mode === "준비물" ? <View style={{
    backgroundColor: theme.surface,
    borderRadius: 14,
    ...cardShadow,
    padding: 18,
    gap: 6
  }}>
 {editingChecklist && <Text style={{
      ...muted,
      marginBottom: 4
    }}>화살표로 순서를 바꾸거나 X를 눌러 지울 수 있어요.</Text>}
 {t.checklist.map((x, i) => <ListRow key={x.id} title={x.text} onPress={() => entry("준비물", x)} check={x.checked} editing={editingChecklist} canMoveUp={i > 0} canMoveDown={i < t.checklist.length - 1} onMoveUp={() => moveChecklist(i, i - 1)} onMoveDown={() => moveChecklist(i, i + 1)} onRemove={() => removeWithUndo(current => ({ checklist: without(current.checklist, x) }), `${shortName(x.text)} 준비물을 지웠어요.`)} last={i === t.checklist.length - 1} toggle={() => patch({
      checklist: t.checklist.map(y => y === x ? {
        ...y,
        checked: !y.checked
      } : y)
    })} />)}
 {!t.checklist.length && <View style={{
      alignItems: "center",
      gap: 8,
      paddingVertical: 28
    }}><Icon name="check-square" size={26} color={theme.gray} /><Text style={muted}>준비물 목록이 비었어요.</Text></View>}
 </View> : <View style={{
    paddingTop: 0
  }}>
 {items.length === 0 ? <View style={{ alignItems: "center", gap: 10, paddingVertical: 28 }}>
      <Icon name="map-pin" size={26} color={theme.inkSub} />
      <Text style={bold}>{safeDay + 1}일차, 어디부터 갈까요?</Text>
    </View> : <WithNow key={t.id}>{now => {
      const today = tripTodayIndex(t, now) === safeDay, past = today ? pastItems(items, now) : [];
      return <><NextStopCard trip={t} day={safeDay} now={now} onInspect={id => setPlaceInfo({ kind: "item", id })} /><SortableItinerary key={t.id + "-" + safeDay} items={items} scroll={scroll} scrollInfo={scrollInfo} onDragging={setDragging}
      onReorder={reorderItem}
      renderItem={(x, i) => <RevealRow target={placed?.id === x.id ? placed : null} scroll={scroll} scrollInfo={scrollInfo}><ItineraryRow item={x} index={i} color={tint(safeDay)} selected={focus?.id === x.id || placed?.id === x.id} state={today && past[i] ? "지난 일정" : ""} coverId={covers.get(x.id)} photosOnline={photosOnline} onInspect={() => setPlaceInfo({ kind: "item", id: x.id })} onPhoto={PHOTOS_SUPPORTED && places.some(c => c.savedPlaceKey === x.savedPlaceKey) ? () => openCover(x) : undefined} /></RevealRow>}
      renderBetween={(from, to) => <TransferRow from={from} to={to} transfer={(days[safeDay].transfers || []).find(v=>v.fromId===from.id&&v.toId===to.id)} estimate={estimateTransfer(t, from, to, { overseas: isOverseasTrip(t) })} onPress={()=>editTransfer(from,to)} />}
    /></>;
    }}</WithNow>}
 </View>;
  const resolvedPlaceInfo = (() => {
    if (!detail || !placeInfo) return null;
    if (placeInfo.kind === "item") {
      const idx = items.findIndex(x => x.id === placeInfo.id);
      if (idx < 0) return null;
      const it = items[idx];
      return { kind: "item", data: it, index: idx, count: items.length, hasPin: !!locationOf(t, it) };
    }
    if (placeInfo.kind === "place") {
      const c = places.find(x => x.savedPlaceKey === placeInfo.savedPlaceKey);
      if (!c) return null;
      return { kind: "place", data: c, assignedDays: savedPlaceDays(t, c), hasPin: valid(c.position) };
    }
    return null;
  })();
  // 해외 장소 정보 창에서 우리 사진이 없을 때만 구글 사진을 자동으로 편다.
  const googlePhoto = (() => {
    if (!resolvedPlaceInfo || !isOverseasTrip(t)) return {};
    const { data: info, kind } = resolvedPlaceInfo;
    const saved = places.find(x => x.savedPlaceKey === info.savedPlaceKey);
    const known = saved && { ...info, googlePlace: saved.googlePlace };
    const place = known && googlePlaceId(t, known) ? known : info;
    const albumIds = new Set(tripPhotos(t).map(p => p.id));
    const hasPhoto = kind === "item" ? itineraryCovers(t, safeDay + 1).has(info.id)
      : !!resolveCover(info.cover, albumIds) || days.some((d, i) => {
        const items = d.items.filter(x => x.savedPlaceKey === info.savedPlaceKey);
        if (!items.length) return false;
        const found = itineraryCovers(t, i + 1);
        return items.some(x => found.has(x.id));
      });
    const tripId = t.id, savedPlaceKey = info.savedPlaceKey, key = googlePlaceKey(t, info);
    // 사진을 받았거나 받았을 수 있는 응답마다 1을 세고, 장소 번호와 함께 한 번에 저장한다.
    const record = async response => {
      const use = response.photo || response.counted ? await countPhoto(() => latestData.current) : null;
      const googlePlace = response.placeId ? { id: response.placeId, key } : null;
      photoRecords.current.push({ tripId, savedPlaceKey, googlePlace, use });
      flushPhotoRecords();
    };
    return { autoPhoto: !hasPhoto, photoPlace: place, photoState: data, onPhotoData: record };
  })();
  // 발자취 방문 기록을 일반 여행과 똑같이 열거나 대표 여행으로 승격한다.
  const openVisitTrip = (cityId, visit, initialMode) => {
    const found = findVisitTrip(all, cityId, visit), target = found || createVisitTrip(cityId, visit);
    if (!found) set(current => current.destinations.some(x => x.id === target.id) ? current : { ...current, destinations: [target, ...current.destinations] });
    select(target, initialMode);
  };
  const openVisitPhotos = (cityId, visit) => openVisitTrip(cityId, visit, "사진");
  const featureVisitTrip = (cityId, visit) => {
    const found = findVisitTrip(all, cityId, visit), target = found || createVisitTrip(cityId, visit);
    set(current => ({
      ...current,
      destinations: current.destinations.some(x => x.id === target.id) ? current.destinations : [target, ...current.destinations],
      featuredTripId: target.id,
    }));
  };
  // 발자취에서 만든 예정 여행은 화면을 옮기지 않고 목록에만 더한다.
  const createPlannedCityTrip = (cityId, values) => {
    const planned = createPlannedTrip(cityId, values);
    set(current => ({ ...current, destinations: [planned, ...current.destinations] }));
  };
  const toggleVisitedCity = (cityId, meta) => {
    set((current) => {
      const prev = Array.isArray(current.visitedCities) ? current.visitedCities : [];
      const prevMeta = current.visitedCityMeta && typeof current.visitedCityMeta === "object" ? current.visitedCityMeta : {};
      const normalizeVisitItem = (v, i = 0) => {
        const id = typeof v.id === "string" && v.id ? v.id : makeId() + "-" + i;
        const date = typeof v.date === "string" ? v.date.trim() : "";
        const endDate = typeof v.endDate === "string" ? v.endDate.trim() : "";
        const note = typeof v.note === "string" ? v.note.trim() : "";
        const spots = Array.isArray(v.spots)
          ? v.spots.map((s) => String(s || "").trim()).filter(Boolean)
          : [];
        return {
          id,
          ...(date ? { date } : {}),
          ...(endDate && endDate !== date ? { endDate } : {}),
          ...(spots.length ? { spots } : {}),
          ...(note ? { note } : {}),
        };
      };
      const existingVisitsOf = (entry) => {
        if (!entry || typeof entry !== "object") return [];
        if (Array.isArray(entry.visits)) return entry.visits;
        if (entry.date || entry.endDate || entry.note || entry.spots?.length) {
          return [normalizeVisitItem({ id: "legacy-v1", ...entry })];
        }
        return [];
      };
      // 지도에서 단순 색칠만 변경할 때 다른 기기에서 추가된 방문 기록은 보존한다.
      if (typeof meta?.markOnly === "boolean") {
        if (existingVisitsOf(prevMeta[cityId]).length || prev.includes(cityId) === meta.markOnly) return current;
        return { ...current, visitedCities: meta.markOnly ? [...prev, cityId] : prev.filter(id => id !== cityId) };
      }
      // 개별 방문 기록을 최신 상태(current) 기준으로 원자적으로 삭제한다.
      if (meta && typeof meta === "object" && typeof meta.removeVisitId === "string") {
        const currentVisits = existingVisitsOf(prevMeta[cityId]);
        const nextVisits = currentVisits.filter((v) => v.id !== meta.removeVisitId);
        const nextMeta = { ...prevMeta };
        if (nextVisits.length) {
          nextMeta[cityId] = { visits: nextVisits };
          return { ...current, visitedCities: prev.includes(cityId) ? prev : [...prev, cityId], visitedCityMeta: nextMeta };
        }
        delete nextMeta[cityId];
        return { ...current, visitedCities: prev.filter((x) => x !== cityId), visitedCityMeta: nextMeta };
      }
      // 개별 방문 기록을 최신 상태(current) 기준으로 원자적으로 추가/수정해 동시 편집 유실을 막는다.
      if (meta && typeof meta === "object" && meta.upsertVisit && typeof meta.upsertVisit === "object") {
        const currentVisits = existingVisitsOf(prevMeta[cityId]);
        const clean = normalizeVisitItem(meta.upsertVisit);
        const hasContent = !!(clean.date || clean.endDate || clean.note || clean.spots?.length);
        const nextList = prev.includes(cityId) ? prev : [...prev, cityId];
        const nextMeta = { ...prevMeta };
        if (meta.upsertVisit.id) {
          const found = currentVisits.some((v) => v.id === clean.id);
          const nextVisits = found
            ? currentVisits.map((v) => (v.id === clean.id ? clean : v))
            : hasContent
              ? [clean, ...currentVisits]
              : currentVisits;
          if (nextVisits.length) nextMeta[cityId] = { visits: nextVisits };
          else delete nextMeta[cityId];
          return { ...current, visitedCities: nextList, visitedCityMeta: nextMeta };
        }
        if (hasContent) {
          nextMeta[cityId] = { visits: [clean, ...currentVisits] };
        } else if (currentVisits.length) {
          nextMeta[cityId] = { visits: currentVisits };
        } else {
          delete nextMeta[cityId];
        }
        return { ...current, visitedCities: nextList, visitedCityMeta: nextMeta };
      }
      // meta === null 이거나, meta 없이 이미 체크된 도시를 다시 누르면 체크 해제
      if (meta === null || (meta === undefined && prev.includes(cityId))) {
        const nextMeta = { ...prevMeta };
        delete nextMeta[cityId];
        return {
          ...current,
          visitedCities: prev.filter((x) => x !== cityId),
          visitedCityMeta: nextMeta,
        };
      }
      const nextList = prev.includes(cityId) ? prev : [...prev, cityId];
      const nextMeta = { ...prevMeta };
      if (meta && typeof meta === "object") {
        if (Array.isArray(meta.visits)) {
          const visits = meta.visits
            .filter((v) => v && typeof v === "object")
            .map((v, i) => normalizeVisitItem(v, i))
            .filter((v) => v.date || v.endDate || v.note || v.spots?.length);
          if (visits.length) nextMeta[cityId] = { visits };
          else delete nextMeta[cityId];
        } else {
          const date = typeof meta.date === "string" ? meta.date.trim() : "";
          const endDate = typeof meta.endDate === "string" ? meta.endDate.trim() : "";
          const note = typeof meta.note === "string" ? meta.note.trim() : "";
          if (date || endDate || note) {
            nextMeta[cityId] = {
              visits: [
                {
                  id: makeId(),
                  ...(date ? { date } : {}),
                  ...(endDate && endDate !== date ? { endDate } : {}),
                  ...(note ? { note } : {}),
                },
              ],
            };
          } else {
            delete nextMeta[cityId];
          }
        }
      }
      return { ...current, visitedCities: nextList, visitedCityMeta: nextMeta };
    });
  };
  // 사진은 넓게 보도록 지도를 함께 두지 않는다.
  const showMapForMode = mode !== "사진" && (isDesktop ? mapVisible : mobileMap);
  const packed = detail && mode === "준비물" ? t.checklist.filter(x => x.checked).length : 0;
  const ownerPhotoCount = detail && mode === "사진" ? photosOf(t, photoView).length : 0;
  const visiblePhotoCount = mode === "사진" ? (photoDays.find(d => d.view === albumDay)?.count || 0) : 0;
  const homeToolbar = !detail ? null : <View style={{paddingHorizontal:isDesktop?24:14,paddingTop:4,paddingBottom:10,gap:8,backgroundColor:theme.surface}}>
    <View style={{...space,borderBottomWidth:1,borderColor:theme.line,gap:8}}>
      <TripTabs key={isDesktop?"wide":width<380?"small":"regular"} mode={mode} gap={isDesktop?16:width<380?8:12}
        select={tab=>{M(tab);if(tab==="장소")focusOn(null);if(tab!=="준비물")setEditingChecklist(false);if(tab!=="사진")exitPhotoBatch();}}/>
      {mode !== "사진" && <TossPressable accessibilityLabel={showMapForMode ? "지도 숨기고 목록 보기" : "지도 함께 보기"} onPress={() => isDesktop ? setMapVisible(v => !v) : setMobileMap(v => !v)}
        hoverBg={showMapForMode ? theme.greenSoftHover : "#EDDEBD"} style={{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:11,minHeight:36,borderRadius:10,backgroundColor:showMapForMode?theme.greenSoft:theme.inputBg}}>
        <Icon name="map" size={21} color={showMapForMode ? theme.greenDark : theme.inkSub}/>
        {(isDesktop || width>=410) && <Text style={txt(12,"700",showMapForMode ? theme.greenDark : theme.inkSub)}>{isDesktop ? (mapVisible ? "지도 숨기기" : "지도 보기") : "지도 보기"}</Text>}
      </TossPressable>}
    </View>
    {mode === "사진" ? <View style={{gap:8}}>
      <View style={{ flexDirection: "row", alignItems: "stretch", gap: 8 }}>
        <SegmentedControl options={[ALL_PHOTOS, ...PHOTO_OWNERS]} value={photoView} onChange={setPhotoView} style={{ flex: 1, minWidth: 0 }} />
        {(ownerPhotoCount > 0 || photoAlbumMode === "경로") && (
          <TossPressable
            accessibilityLabel={photoAlbumMode === "경로" ? "모아보기로 돌아가기" : "경로로 보기"}
            onPress={() => {
              exitPhotoBatch();
              setPhotoAlbumMode(v => v === "경로" ? "모아보기" : "경로");
            }}
            hoverBg={photoAlbumMode === "경로" ? theme.greenSoftHover : "#F5CE5E"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 5,
              minHeight: 48,
              paddingHorizontal: width < 360 ? 10 : 13,
              borderRadius: 12,
              backgroundColor: photoAlbumMode === "경로" ? theme.greenSoft : theme.gold,
              ...outline,
              flexShrink: 0,
            }}
          >
            <Icon name={photoAlbumMode === "경로" ? "arrow-left" : "compass"} size={16} color={photoAlbumMode === "경로" ? theme.greenDark : theme.ink} />
            <Text style={txt(12.5, "800", photoAlbumMode === "경로" ? theme.greenDark : theme.ink)}>
              {photoAlbumMode === "경로" ? "모아보기" : width < 350 ? "경로" : "경로로 보기"}
            </Text>
          </TossPressable>
        )}
      </View>
      <CategoryStrip gap={7} prevLabel="이전 날짜" nextLabel="다음 날짜">
        {photoDays.map(({view,label,count})=><TossPressable key={view} accessibilityLabel={`${label} 사진 보기`} accessibilityState={{selected:view===albumDay}} onPress={()=>setPhotoDayView(view)}
          hoverBg={view===albumDay?theme.greenSoftHover:"#EDDEBD"} style={{flexDirection:"row",alignItems:"center",gap:5,minHeight:36,paddingHorizontal:12,borderRadius:999,backgroundColor:view===albumDay?theme.greenSoft:theme.inputBg}}>
          <Text style={txt(12.5,"700",view===albumDay?theme.greenDark:theme.inkSub)}>{label}</Text>
          <Text style={txt(11.5,"600",view===albumDay?theme.greenDark:theme.gray)}>{count}</Text>
        </TossPressable>)}
      </CategoryStrip>
      {photoWait === "late" && <Text accessibilityRole="alert" style={{...txt(13,"700",theme.greenDark),lineHeight:19}}>아직 사진을 기다리고 있어요. iCloud 원본은 시간이 더 걸릴 수 있어요.</Text>}
      {photoJob && <ProgressBar ratio={photoJob.done / photoJob.total} height={5} trackColor={theme.line} />}
      {retryBatch?.tripId === t.id && !photoJob && <View style={row}>
        <TossButton small title={`실패한 ${retryBatch.files.length}장 다시 담기`} onPress={() => addPhotos(retryBatch.owner, retryBatch)} style={{ flex: 1 }} />
        <TossButton small title="닫기" onPress={() => setRetryBatch(null)} />
      </View>}
      <View style={space}>
        {photoSelecting ? (
          <>
            <Text style={{ ...txt(13, "800", photoSel.chosen.length ? theme.greenDark : theme.inkSub), flex: 1, fontVariant: ["tabular-nums"] }}>
              {photoSel.chosen.length ? `${photoSel.chosen.length}장 선택` : "사진을 눌러 선택하세요"}
            </Text>
            <View style={{ ...row, gap: 6 }}>
              {visiblePhotoList.length > 0 && (
                <TossPressable
                  accessibilityLabel={allVisibleSelected ? "보이는 사진 전체 해제" : "보이는 사진 전체 선택"}
                  onPress={() => togglePhotoList(visiblePhotoList.map(p => p.id), allVisibleSelected)}
                  hoverBg="#EDDEBD"
                  style={{ ...row, minHeight: 34, paddingHorizontal: 10, borderRadius: 10, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.line }}
                >
                  <Text style={txt(12, "700", theme.inkSub)}>{allVisibleSelected ? "전체 해제" : "전체 선택"}</Text>
                </TossPressable>
              )}
              <TossPressable
                accessibilityLabel="사진 선택 취소"
                onPress={exitPhotoBatch}
                hoverBg={theme.greenSoftHover}
                style={{ ...row, minHeight: 34, paddingHorizontal: 11, borderRadius: 10, backgroundColor: theme.greenSoft }}
              >
                <Text style={txt(12, "800", theme.greenDark)}>취소</Text>
              </TossPressable>
            </View>
          </>
        ) : (
          <>
            <Text style={{ ...txt(13,"600",theme.inkSub), flex: 1 }}>
              사진 {ownerPhotoCount}장{albumDay !== "all" && albumDay > 0 ? ` (지금 추가하면 ${albumDay}일차에 담겨요)` : ""}{uploads.pending > 0 && !uploads.error ? `, ${uploads.pending}장 올리는 중` : ""}
            </Text>
            {photoAlbumMode === "모아보기" && visiblePhotoCount > 0 && (
              <TossPressable
                accessibilityLabel="사진 여러 장 선택"
                onPress={startPhotoBatch}
                hoverBg="#EDDEBD"
                style={{ ...row, gap: 5, minHeight: 34, paddingHorizontal: 10, borderRadius: 10, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.line }}
              >
                <Icon name="square-outline" size={14} color={theme.inkSub} />
                <Text style={txt(12, "700", theme.inkSub)}>선택</Text>
              </TossPressable>
            )}
          </>
        )}
      </View>
      {!!uploads.error && <Text accessibilityRole="alert" style={{...txt(12.5,"600",theme.warn),lineHeight:18}}>{uploads.error}</Text>}
    </View> : mode === "장소" ? <View style={space}>
      <Text style={txt(13,"600",theme.inkSub)}>저장한 장소 {places.length}곳</Text>
      <SelectForRemoval key={t.id + activePlaceCategory} trip={t} category={activePlaceCategory} records={visiblePlaceGroups.flatMap(g => g.items)}
        onRemove={keys => { removeWithUndo(x => removeSelectedPlaces(x, keys), n => `장소 ${n}곳을 지웠어요.`); if (keys.includes(focus?.candidateId)) focusOn(null); }} />
    </View> : mode === "준비물" ? <View style={space}>
      <View style={{flex:1, maxWidth:210, gap:5}}>
        <Text style={txt(13,"600",theme.inkSub)}>{packed} / {t.checklist.length}개 챙겼어요</Text>
        {t.checklist.length > 0 && <ProgressBar ratio={packed / t.checklist.length} height={5} trackColor={theme.line}/>}
      </View>
      {t.checklist.length > 0 && <TossPressable accessibilityLabel={editingChecklist ? "준비물 수정 완료" : "준비물 순서 및 삭제 수정"} onPress={() => setEditingChecklist(v => !v)}
        hoverBg={editingChecklist ? theme.greenSoftHover : "#EDDEBD"} style={{flexDirection:"row",alignItems:"center",gap:4,paddingHorizontal:10,minHeight:32,borderRadius:9,backgroundColor:editingChecklist?theme.greenSoft:theme.inputBg}}>
        <Icon name={editingChecklist ? "check" : "edit-2"} size={13} color={editingChecklist ? theme.greenDark : theme.inkSub}/>
        <Text style={txt(12,"700",editingChecklist ? theme.greenDark : theme.inkSub)}>{editingChecklist ? "완료" : "수정"}</Text>
      </TossPressable>}
    </View> : dayPicker}
    {mode === "일정" && <View style={{ ...space, flexWrap: "wrap" }}>
      <Text style={txt(12,"500",theme.inkSub)}>{items.length ? `일정 ${items.length}곳, 지도 ${items.filter(x=>locationOf(t,x)).length}곳` : ""}</Text>
      <View style={{flexDirection:"row",alignItems:"center",gap:4,flexWrap:"wrap"}}>
        <SelectForRemoval key={t.id + ":" + safeDay} trip={t} day={safeDay} records={items}
          onRemove={ids => { removeWithUndo(x => removeSelectedItems(x, safeDay, ids), n => `일정 ${n}개를 지웠어요.`); if (ids.includes(focus?.id)) focusOn(null); }} />
        {items.length > 1 && sortItemsByTime(items).some((it, idx) => it !== items[idx]) && (
          <TossPressable
            accessibilityLabel="일정 시간순 정렬"
            onPress={() => patch({ days: days.map((d, i) => i === safeDay ? { ...d, items: sortItemsByTime(d.items) } : d) })}
            hoverBg={theme.greenSoftHover}
            style={{flexDirection:"row",alignItems:"center",gap:4,minHeight:32,paddingHorizontal:9,borderRadius:10,backgroundColor:theme.greenSoft}}
          >
            <Icon name="clock" size={13} color={theme.greenDark}/><Text style={txt(12,"700",theme.greenDark)}>시간순 정렬</Text>
          </TossPressable>
        )}
        <TossPressable accessibilityLabel="여행 메모" onPress={notes} hoverBg="#F9EED7" style={{flexDirection:"row",alignItems:"center",gap:5,minHeight:32,paddingHorizontal:8,borderRadius:10}}>
          <Icon name="file-text" size={14} color={theme.inkSub}/><Text style={txt(12,"600",theme.inkSub)}>메모</Text>
        </TossPressable>
      </View>
    </View>}
  </View>;
  const formDay = form?.kind === "itinerary" ? (form.values.targetDay + 1) + "일차" : "";
  const homeFooter = mode === "사진" ? <View style={{ flexDirection: "row", gap: 8 }}>
    {photoSelecting ? (
      <>
        <TossButton small danger disabled={!photoSel.chosen.length} title="삭제" icon={width >= 360 ? "trash-outline" : undefined}
          onPress={() => setPhotoBatchAction("delete")} style={{ flex: 1, minHeight: 48, borderRadius: 14, paddingHorizontal: 6 }} />
        <TossButton small disabled={!photoSel.chosen.length} title="날짜 변경" icon={width >= 360 ? "calendar" : undefined}
          onPress={() => setPhotoBatchAction("day")} style={{ flex: 1.25, minHeight: 48, borderRadius: 14, paddingHorizontal: 6 }} />
        <TossButton small solid disabled={!photoSel.chosen.length} title="장소 지정" icon={width >= 360 ? "map-pin" : undefined}
          onPress={() => setPhotoBatchAction("place")} style={{ flex: 1.25, minHeight: 48, borderRadius: 14, paddingHorizontal: 6 }} />
      </>
    ) : photoJob ? <TossButton solid disabled icon="camera" title={`${photoJob.total}장 중 ${photoJob.done + 1}장 담는 중`} style={{ flex: 1, minHeight: 48, borderRadius: 14 }} />
      : (photoView === ALL_PHOTOS ? PHOTO_OWNERS : [photoView]).map(owner => <TossButton key={owner} solid icon="camera" title={owner + " 사진 추가"} onPress={() => addPhotos(owner)} style={{ flex: 1, minHeight: 48, borderRadius: 14 }} />)}
  </View> : <TossButton solid title={mode === "일정" ? "일정 추가" : mode === "장소" ? "장소 저장" : mode === "경비" ? (isPrepExpense ? "준비 경비 추가" : "지출 기록하기") : "준비물 추가하기"} icon="plus" onPress={() => mode === "일정" || mode === "장소" ? addPlace() : entry(mode === "경비" ? "지출" : "준비물")} style={{
    minHeight: 48,
    borderRadius: 14
  }} />;
  return <View style={{
    flex: 1,
    backgroundColor: theme.bg
  }}>
 <StatusBar style="dark" />
 {/* iOS 웹앱이 상단을 스크롤 영역으로 판단해 흐리게 처리하지 않도록 한다. */}
 <View nativeID="soyo-header" style={{
      ...(Platform.OS === "web" ? { position: "sticky", top: 0, zIndex: 1 } : {}),
      height:62,paddingHorizontal:isDesktop?Math.max(24,(width-1064)/2):16,
      backgroundColor:page===0?(isOverseasTrip(t)?theme.gold:theme.mint):theme.surface,borderBottomWidth:2,borderColor:theme.ink,
      ...space
    }}>
 <View style={{
        ...row,
        gap: page === 2 ? 0 : 8,
        flex: 1,
        minWidth: 0
      }}>
 {page === 2 ? <View style={{ ...row, gap: 9 }}><Plane size={42}/><Text style={{...display,fontSize:25,paddingTop:4}}>소요</Text></View> : <TossPressable accessibilityLabel={page === 4 ? "설정 닫기" : "뒤로가기"} onPress={() => page === 0 ? P(2) : router.canGoBack() ? router.back() : P(2)} hoverBg={theme.bg} pressBg={theme.line} scaleTo={0.92} hitSlop={6} style={{
          width: 38,
          height: 38,
          borderRadius: 19,
          marginLeft: -8,
          alignItems: "center",
          justifyContent: "center"
        }}><Icon name="arrow-left" size={22} color={theme.ink} /></TossPressable>}
 {(page === 4 || page === 3) && <Text accessibilityRole="header" style={{ ...display, fontSize: 21, paddingTop:4 }}>{page === 3 ? "하루 한 장" : "설정"}</Text>}
 {page === 0 && <RegionIcon trip={t} size={width < 360 ? 34 : 42} />}
 {page === 0 && <View style={{
          flex: 1,
          minWidth: 0,
          gap: 2
        }}><Text numberOfLines={1} style={{ ...display, fontSize: isDesktop ? 22 : 19 }}>{t.name} 여행</Text>{!!(isDesktop ? subtitle : mobileSubtitle) && <Text numberOfLines={1} style={txt(11, "600", theme.inkSub)}>{isDesktop ? subtitle : mobileSubtitle}</Text>}</View>}
 </View>
 <View style={{ ...row, gap: 2, marginRight: -6 }}>
 {page === 0 && isOverseasTrip(t) && width>450 && <View style={{width:28,height:36,overflow:"hidden",marginRight:12}}><Barcode width={24}/></View>}
 {page === 0 && <TossPressable accessibilityLabel="여행 정보 수정" onPress={() => trip(true)} hoverBg={theme.bg} pressBg={theme.line} scaleTo={0.92} hitSlop={4} style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center"
      }}><Icon name="edit-2" size={18} color={theme.inkSub} /></TossPressable>}
 {page === 2 && PHOTOS_SUPPORTED && <TossPressable accessibilityLabel="하루 한 장" onPress={() => go("/daily")}
    style={{ ...row, gap: 6, paddingHorizontal: 13, minHeight: 38, backgroundColor: theme.gold, ...outline, borderRadius: 10,marginRight:6 }}>
    <Icon name="camera" color={theme.ink} size={20} /><Text style={txt(14,"800",theme.ink)}>하루 한 장</Text>
 </TossPressable>}
 {page !== 4 && <TossPressable accessibilityLabel="앱 설정" onPress={() => P(4)} hoverBg={theme.bg} pressBg={theme.line} scaleTo={0.92} hitSlop={4} style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: "center",
        justifyContent: "center"
      }}><Icon name="settings" size={23} color={theme.inkSub} /></TossPressable>}
 </View>
 </View>
 {page !== 4 && (["choose","conflict"].includes(cloud.status.kind) || cloud.status.blocked) && <TossPressable accessibilityLabel="동기화 확인하기" onPress={() => P(4)} style={{
      ...space,
      padding: 14,
      backgroundColor: theme.warnSoft
    }}><Text style={{
        ...muted,
        flex: 1
      }}>동기화가 멈췄어요. 설정에서 확인해 주세요.</Text><Icon name="chevron-right" size={16} /></TossPressable>}
 <View accessibilityLiveRegion="polite">{!!notice && <PageIn trigger={notice}><TossPressable onPress={() => N("")} style={{
      ...space,
      padding: 14,
      backgroundColor: theme.warnSoft
    }}><Text style={{
        ...muted,
        flex: 1
      }}>{notice}</Text><Icon name="x" size={16} /></TossPressable></PageIn>}</View>
 <PageIn trigger={page} style={{
      flex: 1,
      minHeight: 0
    }}>
 {page === 3 ? <DailyPhotos entries={data.dailyPhotos || {}} canDownload={photosOnline} uploads={uploads}
    getData={() => latestData.current}
    getLatest={() => {
      // 편집 중이라 보류한 다른 탭의 변경까지 합쳐 본다.
      const pending = pendingExternal.current;
      return pending ? mergeStates(pending.base, latestData.current, pending.value).state : latestData.current;
    }}
    onEditingChange={handleDailyEditingChange}
    comments={data.photoComments}
    onAddComment={(photo, comment) => set(current => addComment(current, photo, comment))}
    onRemoveComment={(photo, id) => set(current => removeComment(current, photo, id))}
    onChange={(changes, validate) => set(current => {
      if (validate && !validate(current.dailyPhotos || {})) return current;
      const dailyPhotos = { ...current.dailyPhotos };
      for (const [k, entry] of Object.entries(changes)) {
        if (entry) dailyPhotos[k] = entry;
        else delete dailyPhotos[k];
      }
      return pruneComments({ ...current, dailyPhotos });
    })} /> : page === 2 ? <TripList photosOnline={photosOnline} trips={all} selectedId={t?.id} featuredTripId={data.featuredTripId} onFeature={setFeaturedTrip} onFeatureVisit={featureVisitTrip} onOpenVisit={openVisitTrip} select={select} add={(province, scope, city) => trip(false, scope === "overseas" ? city || "" : (city || "").replace(/(시|군)$/, ""), province || "", scope || "domestic")} onCreatePreset={createFromTemplate} width={width} visitedCities={data.visitedCities || []} visitedCityMeta={data.visitedCityMeta || {}} onToggleVisited={toggleVisitedCity} onCreatePlan={createPlannedCityTrip} onVisitPhotos={PHOTOS_SUPPORTED ? openVisitPhotos : undefined} homeTab={homeTab} onHomeTabChange={setHomeTab} footprint={footprint} onFootprintChange={setFootprint} onVisitEditingChange={handleVisitEditingChange} /> : page === 4 ? <SettingsScreen cloud={cloud} /> : <MapHome key={t.id} onViewport={rememberViewport} onBack={backToList} trip={t} day={safeDay} changeDay={changeDay} focus={focus} onSelectPlace={(sel) => { if (sel === null) { focusOn({ keepCamera: true }); return; } if (sel?.openInfo) { if (sel.id) setPlaceInfo({ kind: "item", id: sel.id }); else if (sel.candidateId) setPlaceInfo({ kind: "place", savedPlaceKey: sel.candidateId }); return; } if (sel?.id) focusOn({ id: sel.id, keepCamera: true }); else if (sel?.candidateId) focusOn({ candidateId: sel.candidateId, keepCamera: true }); }} onInspectFocus={() => { if (focus?.id) setPlaceInfo({ kind: "item", id: focus.id }); else if (focus?.candidateId) setPlaceInfo({ kind: "place", savedPlaceKey: focus.candidateId }); }} reset={() => focusOn(null)} onCloseMap={() => setMobileMap(false)} edit={() => trip(true)} subtitle={subtitle} dday={dday} scroll={scroll} toolbar={homeToolbar} footer={homeFooter} mode={mode} showMap={showMapForMode} scrollInfo={scrollInfo} scrollEnabled={!dragging} overlay={<UndoBar undo={undo?.tripId === t.id ? undo : null} onUndo={applyUndo} onClose={() => setUndo(null)} />}><PageIn trigger={mode + safeDay}>{homeContent}</PageIn></MapHome>}
 </PageIn>
 <SheetSwap kind={placePicker ? "picker" : form ? "form" : resolvedPlaceInfo ? "info" : null}>{swap => <>
 <KeepWhileClosing swap={swap} visible={!!resolvedPlaceInfo && !form && !placePicker}><PlaceInfoPopup
   swap={swap}
   key={resolvedPlaceInfo ? resolvedPlaceInfo.kind + "-" + (resolvedPlaceInfo.data.id || resolvedPlaceInfo.data.savedPlaceKey) : "closed"}
   visible={!!resolvedPlaceInfo && !form && !placePicker}
   target={resolvedPlaceInfo}
   {...googlePhoto}
   trip={t}
   day={safeDay}
   onClose={() => setPlaceInfo(null)}
   onFocusMap={() => {
     if (!resolvedPlaceInfo) return;
     if (resolvedPlaceInfo.kind === "item") {
       if (isDesktop) setMapVisible(true); else setMobileMap(true);
       focusOn({ id: resolvedPlaceInfo.data.id });
     } else {
       focusSavedPlace(resolvedPlaceInfo.data);
     }
   }}
   onEdit={() => {
     if (!resolvedPlaceInfo) return;
     if (resolvedPlaceInfo.kind === "item") entry("일정", resolvedPlaceInfo.data);
     else candidateForm(resolvedPlaceInfo.data);
   }}
   onAddToSchedule={resolvedPlaceInfo?.kind === "place" ? () => {
     const fields = candidateFields(resolvedPlaceInfo.data);
     entry("일정", null, fields, fields.manualPlace);
   } : undefined}
   onMove={resolvedPlaceInfo?.kind === "item" ? delta => reorderItem(resolvedPlaceInfo.data.id, resolvedPlaceInfo.index + delta) : undefined}
   onSaveMemo={(memo) => {
     if (!resolvedPlaceInfo) return;
     if (resolvedPlaceInfo.kind === "item") {
       const targetItem = resolvedPlaceInfo.data;
       patch({
         days: days.map((d, j) => j === safeDay ? {
           ...d,
           items: items.map(y => y.id === targetItem.id ? { ...y, memo } : y)
         } : d)
       });
     } else {
       const c = resolvedPlaceInfo.data;
       const group = c.candidateGroup;
       if (!group || !Array.isArray(t.candidates?.[group])) return;
       const list = t.candidates[group];
       patch({
         candidates: {
           ...t.candidates,
           [group]: list.map(y => y.id === c.id ? { ...y, memo } : y)
         }
       });
     }
   }}
 /></KeepWhileClosing>
 {PHOTOS_SUPPORTED && <>
   <KeepWhileClosing visible={!!coverItem && !!coverUi.photos}>{coverItem && coverUi.photos ? <CoverViewer visible trip={t} photos={coverUi.photos} coverId={coverId} name={coverPlace.name} canDownload={photosOnline} keys={!coverUi.picker}
     onClose={() => setCoverUi(null)} onPick={() => setCoverUi({ ...coverUi, picker: true, error: "" })} busy={busyPhotos} onUse={ref => {
       if (importing.current || !applyCover(coverUi, ref)) return;
       // 보는 사이 다른 기기에서 바꿔 공동 저장소의 파일이 지워졌을 수 있어 다시 올리게 한다.
       const id = fileCoverId(ref);
       if (id) restorePhotos([id]).catch(() => failedRestores.add(id));
     }} /> : null}</KeepWhileClosing>
   <KeepWhileClosing visible={!!coverItem && !!coverUi.picker}>{coverItem && coverUi.picker ? <CoverPicker visible trip={t} day={safeDay + 1} item={coverItem} name={coverPlace.name} coverId={coverId} custom={!!coverOf(coverPlace.cover)} canDownload={photosOnline} busy={busyPhotos} late={photoWait === "late"} error={coverUi.error}
     onClose={() => coverUi.photos ? setCoverUi({ ...coverUi, picker: false, error: "" }) : setCoverUi(null)}
     onChoose={id => { if (importing.current) return; applyCover(coverUi, id ? "album:" + id : ""); setCoverUi(null); }} onGallery={pickCoverFile} /> : null}</KeepWhileClosing>
 </>}
 <KeepWhileClosing swap={swap} visible={!!placePicker}><PlacePicker viewport={placePicker?.viewport} swap={swap} key={placePicker ? t.id + "-" + placeSearchProvider(t) + "-" + placePicker.mode + "-" + (placePicker.initialQuery || "") : "closed"} visible={!!placePicker} mode={placePicker?.mode || "add"} initialQuery={placePicker?.initialQuery} close={() => showPlaces(null)} trip={t} day={safeDay} manual={place => {
      E("");
      const wasEdit = placePicker?.mode === "edit";
      const wasSave = placePicker?.mode === "save";
      showPlaces(null);
      if (placePicker?.mode === "expense") {
        if (place) F(cur => cur ? { ...cur, values: expenseWithPlace(cur.values, place) } : cur);
      } else if (wasSave) candidateForm(null, { place }, true);
      else if (!wasEdit) entry("일정", null, { place }, true);
      else F(cur => cur ? { ...cur, manualPlace: true, values: manualPlaceValues(cur.values, place || cur.values.place) } : cur);
    }} onUsePlace={useSaved} /></KeepWhileClosing>
      <AnimatedFormModal swap={swap} visible={!!form && !placePicker} isDesktop={isDesktop} onClose={closeForm}>
        {form?.confirm && <View style={{ gap: 18 }}>
          <Text accessibilityRole="alert" style={txt(19, "800", theme.ink)}>
            {form.confirm === "delete" ? (form.kind === "trip" ? "이 여행을 삭제할까요?" : "이 항목을 삭제할까요?") : "저장하지 않은 내용을 버릴까요?"}
          </Text>
          <View style={row}>
            <TossButton style={{ flex: 1 }} title="계속 편집" onPress={closeForm} />
            <TossButton style={{ flex: 1 }} danger title={form.confirm === "delete" ? "삭제하기" : "버리기"}
              onPress={() => { if (form.confirm === "delete") form.remove(); F(null); }} />
          </View>
        </View>}
        {form && !form.confirm && <>
            <View style={{
          ...space,
          marginBottom: 6
        }}>
              <Text style={{
            fontSize: 21,
            fontWeight: "800",
            color: theme.ink,
            letterSpacing: -0.4,
            flexShrink: 1
          }}>
                {formDay ? formDay + " " + form.title : form.title}
              </Text>
              <TossPressable accessibilityLabel="편집 닫기" onPress={closeForm} hoverBg={theme.bg} style={{
            width: 44,
            height: 44,
            borderRadius: 999,
            alignItems: "center",
            justifyContent: "center"
          }}>
                <Icon name="x" size={20} color={theme.inkSub} />
              </TossPressable>
            </View>

            <ScrollView keyboardShouldPersistTaps="handled" style={{
          flexShrink: 1
        }} contentContainerStyle={{
          paddingBottom: 18
        }} showsVerticalScrollIndicator={false}>
              {form.kind === "candidate" && !!form.initial.savedPlaceKey && form.linked && <Text style={muted}>장소를 바꾸면 연결된 일정의 장소도 바뀝니다.</Text>}
              {form.kind === "trip" ? <TripForm values={form.values} areas={areas} edit={form.edit} onChange={values => { E(""); F({ ...form, values }); }} /> : form.fields.map(([k, title, type]) => {
            const change = v => {
              E("");
              F(cur => {
                if (cur?.save !== form.save) return cur;
                if (cur.kind === "transfer" && k === "mode") {
                  const minutesByMode = { ...cur.minutesByMode, [cur.values.mode]: cur.values.minutes };
                  const minutes = minutesByMode[v] ?? String(transferMinutes(cur.km, v) ?? "");
                  return { ...cur, minutesByMode, values: { ...cur.values, mode: v, minutes } };
                }
                const values = k === "place" && cur.manualPlace ? manualPlaceValues(cur.values, v) : { ...cur.values, [k]: v };
                return { ...cur, values };
              });
            };
            return <View key={k} style={{
              marginTop: 16,
              gap: 8
            }}>
                    <View style={space}>
                      <Text style={txt(13, "600", theme.inkSub)}>{title}</Text>
                      {type === "expenseTitle" && <TossPressable
                        onPress={() => openPlaceSearch({ mode: "expense" })}
                        style={{flexDirection:"row",alignItems:"center",gap:5,minHeight:44,paddingHorizontal:10,borderRadius:12,backgroundColor:theme.greenSoft}}>
                        <Icon name="map-pin" size={16} color={theme.greenDark}/>
                        <Text style={txt(13,"700",theme.greenDark)}>{form.values.expensePlace ? "장소 변경" : "장소 선택"}</Text>
                      </TossPressable>}
                      {type === "place" && <Pressable accessibilityRole="checkbox" accessibilityLabel="장소 직접 입력" accessibilityState={{ checked: !!form.manualPlace }}
                        onPress={() => F(cur => ({ ...cur, manualPlace: !cur.manualPlace, values: { ...cur.values, manualPlace: !cur.manualPlace } }))}
                        style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 4 }}>
                        <Icon name={form.manualPlace ? "checkbox" : "square-outline"} size={19} color={form.manualPlace ? "#195951" : theme.gray} />
                        <Text style={txt(12, "600", form.manualPlace ? "#195951" : theme.inkSub)}>직접 입력</Text>
                      </Pressable>}
                    </View>
                    {type === "place" && !form.manualPlace ? <TossPressable accessibilityLabel={isOverseasTrip(t) ? "Google 지도 장소 검색 열기" : "네이버 장소 검색 열기"} onPress={() => openPlaceSearch({ mode: "edit", initialQuery: form.values.place || "" })}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, padding: 14, borderRadius: 25, borderWidth: 1.5, borderColor: theme.line, backgroundColor: theme.surface }}>
                <Icon name="search" size={20} color="#195951" /><View style={{ flex: 1, gap: 4 }}>
                  <Text style={txt(15,"600",theme.ink)}>{form.values.place || (isOverseasTrip(t) ? "Google 지도에서 장소 검색" : "네이버에서 장소 검색")}</Text>
                  {!!form.values.address && <Text style={txt(12,"500",theme.inkSub)}>{form.values.address}</Text>}
                </View><Icon name="chevron-right" size={17} color={theme.gray}/>
              </TossPressable> : type === "day" ? <DayField dates={dayDates} value={form.values[k]} onChange={change} /> : type === "clock" ? <ClockField value={form.values[k]} onChange={change} /> :
              Array.isArray(type) ? <CategoryPicker field={k} options={type} value={form.values[k]} onChange={change} /> : <Field accessibilityLabel={title} autoFocus={form.kind === "packing" || form.kind === "budget"}
                selectTextOnFocus={form.kind === "budget"}
                placeholder={form.kind === "packing" ? "한 줄에 하나씩 입력하세요.\n여권\n충전기" : type === "place" ? "장소 이름이나 할 일" : undefined} value={String(form.values[k] ?? "")} onChangeText={change} multiline={type === "multi"} returnKeyType={type === "multi" ? "default" : form.fields.length === 1 ? "done" : "next"} onSubmitEditing={type !== "multi" && form.fields.length === 1 ? submitForm : undefined} keyboardType={type === "number" ? "decimal-pad" : "default"} style={type === "multi" ? { minHeight: 105 } : undefined} />}
                    {form.kind === "transfer" && k === "minutes" && (
                      <Text style={muted}>{transferMinutes(form.km, form.values.mode) == null
                        ? "이 구간의 이동 시간을 직접 입력해 주세요."
                        : "예상 시간은 직선거리 기준이며 직접 수정할 수 있어요."}</Text>
                    )}
                    {type === "place" && form.manualPlace && valid(form.values.position) && <Text style={muted}>이름을 직접 바꾸면 기존 주소와 지도 위치가 삭제됩니다.</Text>}
                    {type === "expenseTitle" && !!form.values.expensePlace && <View style={space}>
                      <Text style={{...txt(13,"600",theme.greenDark),flex:1}}>{form.values.expensePlace}</Text>
                      <TossPressable accessibilityLabel="지출 장소 해제" onPress={() => F(cur => cur ? {
                        ...cur, values: expenseWithPlace(cur.values, "")
                      } : cur)} style={{minHeight:44,minWidth:44,justifyContent:"center",alignItems:"center"}}>
                        <Text style={muted}>해제</Text>
                      </TossPressable>
                    </View>}
                    {k === "amount" && (() => {
                      const cur = tripCurrency(t);
                      const raw = Number(String(form.values.amount ?? "").replace(/,/g, "").trim());
                      if (!cur || !Number.isFinite(raw) || raw <= 0) return null;
                      const isLocal = form.values.inputCurrency === `${cur.code} (${cur.symbol})`;
                      const converted = isLocal
                        ? `${foreignToKrw(raw, cur).toLocaleString("ko-KR")}원`
                        : formatForeignMoney(krwToForeign(raw, cur), cur);
                      return (
                        <Text style={{ fontSize: 12.5, fontWeight: "700", color: theme.greenDark, fontVariant: ["tabular-nums"] }}>
                          자동 환산 ≈ {converted} ({formatRateLabel(cur)})
                        </Text>
                      );
                    })()}
                  </View>;
          })}
            </ScrollView>

            {!!err && <Text accessibilityRole="alert" style={{
          color: theme.danger,
          fontSize: 13,
          fontWeight: "600",
          paddingVertical: 10
        }}>
                {err}
              </Text>}

            <View style={{
          ...row,
          marginTop: 12
        }}>
              {!!form.remove && <TossButton danger title="삭제" onPress={() => F({ ...form, confirm: "delete" })} />}
              <View style={{ flex: 1 }}>
                <TossButton solid title={
                  (formDay && (form.fromDay === null ? formDay + "에 추가" : form.values.targetDay !== form.fromDay && formDay + "로 옮기기"))
                  || (form.kind === "packing" && form.values.text.trim() && "준비물 " + checklistLines(form.values.text).length + "개 추가")
                  || form.submitLabel || "저장하기"
                } style={{ minHeight: 54, borderRadius: 16 }} onPress={submitForm} />
              </View>
            </View>
          </>}
      </AnimatedFormModal>
 </>}</SheetSwap>
    </View>;
    }} />
  </ErrorBoundary>;
}
// 상세 화면의 오류로 저장본 복구를 유도하지 않는다. 일정은 읽기 전용으로 계속 보여 준다.
function PlannerScreen({ render, trip, day, mode, photoView, detail }) {
  const photoDays = React.useMemo(() => detail && mode === "사진" ? dayViews(trip, photoView) : [], [detail, trip, mode, photoView]);
  // 입력하거나 끄는 동안 다시 계산하지 않게 여행과 일차가 바뀔 때만 고른다.
  const covers = React.useMemo(() => detail && mode === "일정" ? itineraryCovers(trip, Math.min(day, trip.days.length - 1) + 1) : new Map(), [detail, trip, day, mode]);
  return render(photoDays, covers);
}

function MapHome(props) {
  return <ErrorBoundary trip={props.trip} scope="상세 화면" resetKey={props.trip?.id} onBack={props.onBack}>
    <TripDetail {...props} />
  </ErrorBoundary>;
}
export default function App() {
  const [fontsReady,fontError]=useFonts({
    BlackHan: require("./assets/BlackHanSans-Regular.ttf"),
    NunitoExtraBold: require("./assets/Nunito-ExtraBold.ttf"),
  });
  // 웹은 데이터를 함께 읽으며 글꼴을 잠시 기다린다. 한 번 지나가면 다시 기다리지 않는다.
  const [fontsTimedOut,setFontsTimedOut]=useState(false);
  useEffect(()=>{
    const timer=setTimeout(()=>setFontsTimedOut(true),1500);
    return ()=>clearTimeout(timer);
  },[]);
  if(Platform.OS!=="web"&&!fontsReady&&!fontError)return <ActivityIndicator color={theme.ink}/>;
  return <SafeAreaProvider>
      <SafeAreaView style={{
      flex: 1,
      backgroundColor: theme.bg
    }}>
        <ErrorBoundary scope="앱" onBack={() => router.replace("/")}><Planner waitingFonts={Platform.OS==="web"&&!fontsReady&&!fontError&&!fontsTimedOut} /></ErrorBoundary>
      </SafeAreaView>
    </SafeAreaProvider>;
}
