import { router, usePathname } from "expo-router";
import { TripList, ExpensePanel, SettingsPanel, PlacePicker, TripForm } from "./PhaseScreens";
import ItineraryRow from "./ItineraryRow";
import PlaceInfoPopup from "./PlaceInfoPopup";
import BackupPanel from "./BackupPanel";
import RecoveryScreen from "./RecoveryScreen";
import PasswordScreen from "./PasswordScreen";
import CloudSyncPanel, {useCloudSync, META_KEY} from "./CloudSync";
const {syncPayload,SHARED_ORIGINAL_KEY}=require("./syncLogic");
const { validateState, repairState } = require("./backup");
const { mergeStates } = require("./mergeState");
import { CategoryBadge } from "./CategoryIcon";
import SortableItinerary from "./SortableItinerary";
import { ClockField, CategoryPicker, TransferRow, transportIcons } from "./ScheduleControls";
import React, { useState, useEffect, useRef } from "react";
import { Animated, View, Text, Pressable, ScrollView, TextInput, Modal, KeyboardAvoidingView, Platform, ActivityIndicator, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore/lite";
import MapHome, { locationOf } from "./MapHome";
import { theme, floatShadow, injectWebStyles, TossPressable, TossButton, SoyoLogo, useWebKeyboardInset, AppIcon as Icon } from "./ui";
const {
  createInitialState,
  makeId,
  REGIONS,
  FIREBASE_CONFIG
} = require("./seed");
const {
  dated,
  offset,
  total,
  create,
  decodeFirestoreDoc,
  mergeLegacyGurye,
  mergeKitakyushu,
  reorderDay,
  resolveTripMunicipality,
  isOverseasTrip,
  tripCurrency,
  krwToForeign,
  foreignToKrw,
  formatForeignMoney,
  formatRateLabel,
  placeSearchProvider,
  savedPlaces, candidateFields, saveCandidate, removeCandidate, savedPlaceDays, sortItemsByTime, appendItineraryItem, syncStatePlaces, samePlace
} = require("./model");
const {
  tint, valid
} = require("./route");
const key = "soyo.local.v2";
const legacyKey = "soyo.local.v1";
const previousKey = "soyo.local.before-import.v1";
const footprintsBackupKey = "soyo.footprints.backup.v1";
const areas = REGIONS.map(x => x.name);
const kinds = ["이동", "관광", "산책", "카페", "식사", "숙소", "쇼핑", "기타"];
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
    paddingVertical: 14
  }}>
      {editing ? <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
          <TossPressable accessibilityLabel={title + " 위로 이동"} disabled={!canMoveUp} onPress={onMoveUp} scaleTo={0.9}
            style={{width:32,height:32,borderRadius:9,backgroundColor:theme.bg,alignItems:"center",justifyContent:"center",opacity:canMoveUp?1:0.35}}>
            <Icon name="chevron-up" size={16} color={theme.inkSub} />
          </TossPressable>
          <TossPressable accessibilityLabel={title + " 아래로 이동"} disabled={!canMoveDown} onPress={onMoveDown} scaleTo={0.9}
            style={{width:32,height:32,borderRadius:9,backgroundColor:theme.bg,alignItems:"center",justifyContent:"center",opacity:canMoveDown?1:0.35}}>
            <Icon name="chevron-down" size={16} color={theme.inkSub} />
          </TossPressable>
        </View> : toggle && <TossPressable accessibilityLabel="완료 전환" hitSlop={6} onPress={toggle} scaleTo={0.85}>
          <Icon name={check ? "check-circle" : "circle"} size={22} color={check ? theme.green : "#C4CDD4"} />
        </TossPressable>}
      <TossPressable onPress={onPress} scaleTo={0.985} style={{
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
      {editing ? <TossPressable accessibilityLabel={title + " 삭제"} hitSlop={6} onPress={onRemove} hoverBg={theme.dangerSoft} scaleTo={0.9}
          style={{width:34,height:34,borderRadius:10,backgroundColor:theme.dangerSoft,alignItems:"center",justifyContent:"center"}}>
          <Icon name="x" size={16} color={theme.danger} />
        </TossPressable> : right || <Icon name="chevron-right" size={18} color="#B0B8C1" />}
    </View>;
}
function AnimatedFormModal({
  visible,
  isDesktop,
  onClose,
  children
}) {
  const [anim] = useState(() => new Animated.Value(0));
  const webKeyboardInset = useWebKeyboardInset(visible && !isDesktop);
  useEffect(() => {
    if (visible) {
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        tension: 75,
        friction: 11,
        useNativeDriver: Platform.OS !== "web"
      }).start();
    }
  }, [visible,anim]);
  const cardTransform = isDesktop ? [{
    scale: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [0.94, 1]
    })
  }, {
    translateY: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [12, 0]
    })
  }] : [{
    translateY: anim.interpolate({
      inputRange: [0, 1],
      outputRange: [48, 0]
    })
  }];
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={{
      flex: 1,
      backgroundColor: "rgba(17, 25, 23, 0.45)",
      justifyContent: isDesktop ? "center" : "flex-end",
      alignItems: "center",
      padding: isDesktop ? 24 : 0,
      paddingBottom: isDesktop ? 24 : webKeyboardInset
    }}>
        <Pressable style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0
      }} onPress={onClose} />
        <Animated.View style={{
        width: "100%",
        maxWidth: isDesktop ? 540 : 560,
        maxHeight: isDesktop ? "86%" : "88%",
        backgroundColor: theme.surface,
        borderRadius: isDesktop ? 26 : 0,
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        padding: 24,
        paddingBottom: isDesktop ? 24 : 34,
        opacity: anim,
        transform: cardTransform,
        ...floatShadow
      }}>
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>;
}
function Planner() {
  const {
    width
  } = useWindowDimensions();
  const isDesktop = width >= 900;
  const [data, setData] = useState(null);
  const latestData=useRef(data);
  useEffect(() => { latestData.current = data; }, [data]);
  const set = update => setData(current => {const next=syncStatePlaces(typeof update === "function" ? update(current) : update);latestData.current=next;return next;});
  const path = usePathname();
  const page = path === "/trip" ? 0 : path === "/settings" ? 4 : 2;
  const P = n => router.navigate(n === 0 ? "/trip" : n === 4 ? "/settings" : "/");
  const [day, D] = useState(0);
  const [mode, M] = useState("일정");
  const [editingChecklist, setEditingChecklist] = useState(false);
  const [placeCategory, setPlaceCategory] = useState("전체");
  const [expenseScope, setExpenseScope] = useState("day");
  const [mapVisible, setMapVisible] = useState(true);
  const [mobileMap, setMobileMap] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [placePicker, showPlaces] = useState(null);
  const [form, F] = useState(null);
  const formRef = useRef(null);
  useEffect(() => { formRef.current = form; }, [form]);
  const externalRef = useRef(null);
  const pendingExternal = useRef(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [notice, N] = useState("");
  const [err, E] = useState("");
  const [busy, B] = useState(false);
  const [focus, focusOn] = useState(null);
  const [placeInfo, setPlaceInfo] = useState(null);
  const scroll = useRef();
  const memoDrafts = useRef({});
  const scrollInfo = useRef({ top: 0, height: 0, offset: 0, contentHeight: 0 });
  const queue = useRef(Promise.resolve());
  const cloud = useCloudSync(data,restoreCloud,isEditing);
  useEffect(() => {
    injectWebStyles();
    (async () => {
      try {
        const v2 = await AsyncStorage.getItem(key);
        const read = raw => syncStatePlaces(validateState(repairState(JSON.parse(raw))));
        if (v2) { set(read(v2)); return; }
        const v1 = await AsyncStorage.getItem(legacyKey);
        if (v1) {
          const state = read(v1);
          await AsyncStorage.setItem(key, v1);
          set(state);
          return;
        }
        set(createInitialState());
      } catch {
        setLoadFailed(true);
      }
    })();
  }, []);
  useEffect(() => {
    if (!data) return;
    if (externalRef.current === data) return;
    queue.current = queue.current.then(async () => {
      await AsyncStorage.setItem(key, JSON.stringify(data));
      if ((data.visitedCities && data.visitedCities.length > 0) || (data.visitedCityMeta && Object.keys(data.visitedCityMeta).length > 0)) {
        // 기존 영구 발자취 백업과 합쳐서 저장(축소/덮어쓰기 방지)
        let prevFp = {};
        try { prevFp = JSON.parse((await AsyncStorage.getItem(footprintsBackupKey)) || "{}") || {}; } catch {}
        const mergedCities = [...new Set([...(Array.isArray(prevFp.visitedCities) ? prevFp.visitedCities : []), ...(data.visitedCities || [])])];
        const mergedMeta = { ...(prevFp.visitedCityMeta || {}) };
        for (const [cid, entry] of Object.entries(data.visitedCityMeta || {})) {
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
        const parsed = syncStatePlaces(validateState(repairState(JSON.parse(e.newValue))));
        if (formRef.current) {
          // 편집 창은 열 때의 내용을 기준으로 저장하므로, 닫힌 뒤에 합친다.
          pendingExternal.current = { base: pendingExternal.current?.base || latestData.current, value: parsed };
          return;
        }
        externalRef.current = parsed;
        latestData.current = parsed;
        setData(parsed);
      } catch {}
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    if (form || !pendingExternal.current) return;
    const { base, value } = pendingExternal.current;
    pendingExternal.current = null;
    set(current => mergeStates(base, current, value).state);
  }, [form]);
  useEffect(() => {
    scroll.current?.scrollTo({
      y: 0,
      animated: false
    });
  }, [page, data?.selectedId]);
  function isEditing() { return !!formRef.current; }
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
      if(formRef.current||syncPayload(latestData.current)!==expected)throw Error("local-changed");
      await AsyncStorage.setItem(previousKey,JSON.stringify(latestData.current));
      if(formRef.current||syncPayload(latestData.current)!==expected)throw Error("local-changed");
      await AsyncStorage.setItem(key,JSON.stringify(next));
      if(syncPayload(latestData.current)!==expected){
        await AsyncStorage.setItem(key,JSON.stringify(latestData.current));throw Error("local-changed");
      }
      // 보고 있던 여행이 남아 있으면 일차와 지도를 그대로 둔다.
      const viewing=latestData.current.selectedId,keep=next.destinations.some(x=>x.id===viewing);
      if(keep)next={...next,selectedId:viewing};
      latestData.current=next;set(next);
      if(!keep){D(0);focusOn(null);setMobileMap(false);}
      if(message)N(message);
    });
    queue.current=work.catch(()=>{});
    await work;
    return next;
  }
  async function restoreBackup(value) {
    const next=syncStatePlaces(validateState(value));
    const work=queue.current.then(async()=>{
      if(latestData.current)await AsyncStorage.setItem(previousKey,JSON.stringify(latestData.current));
      await AsyncStorage.setItem(key,JSON.stringify(next));
      latestData.current=next;set(next);D(0);focusOn(null);setMobileMap(false);
    });
    queue.current=work.catch(()=>{});
    await work;
  }
  async function readSharedOriginal() {
    const raw=await AsyncStorage.getItem(SHARED_ORIGINAL_KEY);
    return raw?validateState(JSON.parse(raw)):null;
  }
  async function readPrevious() {
    const raw=await AsyncStorage.getItem(previousKey);
    return raw?validateState(JSON.parse(raw)):null;
  }
  async function recoverFootprints() {
    const sources = [];
    try {
      const fpRaw = await AsyncStorage.getItem(footprintsBackupKey);
      if (fpRaw) {
        const parsed = JSON.parse(fpRaw);
        if (parsed && typeof parsed === "object") sources.push(parsed);
      }
    } catch {}
    try { const prev = await readPrevious(); if (prev) sources.push(prev); } catch {}
    try { const orig = await readSharedOriginal(); if (orig) sources.push(orig); } catch {}
    const curCities = Array.isArray(latestData.current?.visitedCities) ? latestData.current.visitedCities : [];
    const curMeta = latestData.current?.visitedCityMeta && typeof latestData.current.visitedCityMeta === "object"
      ? latestData.current.visitedCityMeta
      : {};
    const citySet = new Set(curCities);
    const mergedMeta = {};
    const toVisits = (entry) => {
      if (!entry || typeof entry !== "object") return [];
      if (Array.isArray(entry.visits)) return entry.visits.filter((v) => v && typeof v === "object");
      if (entry.date || entry.endDate || entry.note) {
        return [{ id: "legacy-v1", date: entry.date || "", endDate: entry.endDate || "", note: entry.note || "" }];
      }
      return [];
    };
    const visitKey = (v) => `${v.date || ""}|${v.endDate || ""}|${v.note || ""}|${(v.spots || []).join(",")}`;
    for (const [cid, entry] of Object.entries(curMeta)) {
      const list = toVisits(entry);
      if (list.length) mergedMeta[cid] = { visits: [...list] };
    }
    let addedCities = 0;
    let addedVisits = 0;
    for (const src of sources) {
      const srcCities = Array.isArray(src.visitedCities) ? src.visitedCities : [];
      const srcMeta = src.visitedCityMeta && typeof src.visitedCityMeta === "object" ? src.visitedCityMeta : {};
      for (const cid of srcCities) {
        if (typeof cid === "string" && cid && !citySet.has(cid)) {
          citySet.add(cid);
          addedCities += 1;
        }
      }
      for (const [cid, entry] of Object.entries(srcMeta)) {
        if (typeof cid !== "string" || !cid) continue;
        if (!citySet.has(cid)) {
          citySet.add(cid);
          addedCities += 1;
        }
        const incoming = toVisits(entry);
        if (!incoming.length) continue;
        const existing = mergedMeta[cid]?.visits || [];
        const seen = new Set(existing.map(visitKey));
        const nextList = [...existing];
        for (const v of incoming) {
          const k = visitKey(v);
          if (!seen.has(k)) {
            seen.add(k);
            nextList.push(v);
            addedVisits += 1;
          }
        }
        if (nextList.length) mergedMeta[cid] = { visits: nextList };
      }
    }
    if (addedCities > 0 || addedVisits > 0) {
      set((current) => {
        const liveCities = new Set([...(Array.isArray(current?.visitedCities) ? current.visitedCities : []), ...citySet]);
        const liveMeta = { ...mergedMeta, ...(current?.visitedCityMeta || {}) };
        for (const [cid, entry] of Object.entries(mergedMeta)) {
          const curList = toVisits(liveMeta[cid]);
          const seen = new Set(curList.map(visitKey));
          const combined = [...curList];
          for (const v of toVisits(entry)) {
            const k = visitKey(v);
            if (!seen.has(k)) {
              seen.add(k);
              combined.push(v);
            }
          }
          if (combined.length) liveMeta[cid] = { visits: combined };
        }
        return {
          ...current,
          visitedCities: [...liveCities],
          visitedCityMeta: liveMeta,
        };
      });
      setTimeout(() => cloud.sync(), 150);
    }
    return { addedCities, addedVisits, totalCities: citySet.size };
  }
  if (loadFailed) return <RecoveryScreen storageKeys={[key, legacyKey, META_KEY]} />;
  if (cloud.access === "locked") return <PasswordScreen login={cloud.login} />;
  if (!data || cloud.access === "checking") return <View style={{
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: theme.bg
  }}>
        {notice ? <Text style={txt(15, "600", theme.inkSub)}>{notice}</Text> : <ActivityIndicator size="large" color={theme.green} />}
      </View>;
  const all = data.destinations;
  const t = all.find(x => x.id === data.selectedId) || all[0];
  const b = t.basic;
  const days = t.days;
  const safeDay = Math.min(day, days.length - 1);
  const items = days[safeDay].items;
  const places = savedPlaces(t).sort((a,b)=>Number(savedPlaceDays(t,a).length>0)-Number(savedPlaceDays(t,b).length>0));
  const isPrepExpense = mode === "경비" && expenseScope === "prep";
  const expenses = isPrepExpense ? (t.ledger?.prep || []) : (t.ledger["day" + (safeDay + 1)] || []);
  const spent = total(t);
  const delta = offset(b.travelDate);
  const select = (x, initialMode = "일정") => {
    set(current => ({
      ...current,
      selectedId: x.id
    }));
    focusOn(null);
    setMobileMap(false);
    setEditingChecklist(false);
    setExpenseScope("day");
    D(0);
    P(0);
    M(initialMode);
  };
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
    open(edit ? "여행 수정" : "새 여행", [["trip"]], edit ? {
      ...b,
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
      date: "",
      count: "2",
      budget: "0",
      people: "2",
      departure: "전주",
      status: "계획 중"
    }, v => {
      if (!v.name.trim() || v.date && !dated(v.date) || !/^\d{1,12}$/.test(v.budget) || !/^([1-9]\d{0,2})$/.test(v.people) || !edit && !/^([1-9]|1[0-4])$/.test(v.count)) return "여행지, 날짜와 숫자 항목을 확인해 주세요.";
      const municipality = resolveTripMunicipality(v);
      const x = edit ? t : create(v.name.trim(), v.province, +v.count, municipality);
      const next = {
        ...x,
        name: v.name.trim(),
        province: v.province,
        municipality,
        scope: v.scope || "domestic",
        basic: {
          ...x.basic,
          travelDate: v.date,
          departure: v.departure,
          budget: +v.budget,
          people: +v.people,
          status: v.status
        }
      };
      if (edit) patch(next);else {
        set(current => ({
          ...current,
          selectedId: x.id,
          destinations: [next, ...current.destinations]
        }));
        focusOn(null);
        setMobileMap(false);
        D(0);
        P(0);
        M("일정");
      }
    }, edit && all.length > 1 ? () => {
      const targetId = t.id;
      focusOn(null);
      setMobileMap(false);
      D(0);
      P(2);
      set(current => {
        const rest = current.destinations.filter(x => x.id !== targetId);
        return rest.length ? {
          ...current,
          selectedId: rest[0].id,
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
    D(0);
    P(0);
    M("일정");
    N(preset.name + " 추천 코스로 새 여행을 만들었어요. 자유롭게 수정해 보세요.");
  }
  function editTransfer(from, to) {
    const existing = (days[safeDay].transfers || []).find((v) => v.fromId === from.id && v.toId === to.id);
    open("이동 설정", [["mode", "교통수단", Object.keys(transportIcons)], ["minutes", "이동시간 (분 · 예: 15 또는 55~70)", "text"]],
      existing ? { ...existing, minutes: String(existing.minutes) } : { mode: "도보", minutes: "10" }, (v) => {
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
        if (!Object.hasOwn(transportIcons, v.mode) || savedMinutes === null) {
          return "이동시간은 1~1440분 숫자나 범위(예: 55~70)로 입력해 주세요.";
        }
        patch({ days: days.map((d,i) => i === safeDay ? { ...d, transfers: [...(d.transfers || []).filter((a) => !(a.fromId === from.id && a.toId === to.id)), { fromId: from.id, toId: to.id, mode: v.mode, minutes: savedMinutes }] } : d) });
      }, existing ? () => patch({ days: days.map((d,i) => i === safeDay ? { ...d, transfers: (d.transfers || []).filter((v) => !(v.fromId === from.id && v.toId === to.id)) } : d) }) : null,
      { submitLabel: "이동 설정 저장" });
  }
  function entry(type, x, initial = {}, manualPlace = false, chooseDay = false) {
    const plan = type === "일정";
    const useManualPlace = manualPlace || (plan && !!x?.manualPlace);
    const cost = type === "지출";
    const pack = type === "준비물";
    const field = plan ? "place" : cost ? "title" : pack ? "text" : "name";
    const list = plan ? items : cost ? expenses : pack ? t.checklist : t.candidates.places;
    const ledgerKey = isPrepExpense ? "prep" : "day" + (safeDay + 1);
    const store = a => plan ? patch({
      days: days.map((d, i) => i === safeDay ? {
        ...d,
        items: a
      } : d)
    }) : cost ? patch({
      ledger: {
        ...t.ledger,
        [ledgerKey]: a
      }
    }) : pack ? patch({
      checklist: a
    }) : patch({
      candidates: {
        ...t.candidates,
        places: a
      }
    });
    const fields = [[field, plan ? "장소" : cost ? "지출 내역" : type, plan ? "place" : undefined]];
    const currency = cost ? tripCurrency(t) : null;
    const localOpt = currency ? `${currency.code} (${currency.symbol})` : "";
    const krwOpt = "KRW (원)";
    if (plan && chooseDay) fields.push(["targetDay", "방문할 날짜", days.map((_, i) => (i + 1) + "일차")]);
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
    open(type + (x ? " 수정" : " 추가"), fields, x ? { ...x, ...initialCostValues, ...(plan ? { manualPlace: useManualPlace } : {}) } : {
      [field]: "",
      ...(plan ? {
        type: "관광", manualPlace: useManualPlace, ...(chooseDay ? { targetDay: (safeDay + 1) + "일차" } : {})
      } : cost ? {
        category: isPrepExpense ? "숙박" : "식비",
        ...initialCostValues,
      } : {}),
      ...initial
    }, v => {
      if (!v[field]?.trim()) return "이름을 입력해 주세요.";
      if (plan && v.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)) return "시간은 09:30처럼 입력해 주세요.";
      const rawAmountStr = String(v.amount ?? "").replace(/,/g, "").trim();
      const rawAmount = Number(rawAmountStr);
      if (cost && (!/^\d{1,12}(\.\d{1,2})?$/.test(rawAmountStr) || !Number.isFinite(rawAmount) || rawAmount <= 0)) return "금액을 숫자로 입력해 주세요.";
      const isLocalInput = cost && currency && v.inputCurrency === localOpt;
      const cleanValues = { ...v };
      delete cleanValues.inputCurrency;
      const next = {
        ...cleanValues,
        id: x?.id || makeId(),
        ...(cost ? {
          amount: isLocalInput ? foreignToKrw(rawAmount, currency) : Math.round(rawAmount),
          ...(isLocalInput
            ? { originalAmount: rawAmount, originalCurrency: currency.code }
            : { originalAmount: undefined, originalCurrency: undefined }),
        } : {})
      };
      if (plan && chooseDay) {
        const target = days.findIndex((_, i) => v.targetDay === (i + 1) + "일차");
        if (target < 0) return "방문할 날짜를 선택해 주세요.";
        const { targetDay, ...item } = next;
        patch({ days: appendItineraryItem(days, target, item) });
        focusOn(null);
        D(target);
        M("일정");
      } else {
        const updated = x ? list.map(y => y === x ? next : y) : [...list, next];
        const shouldAutoSort = plan && !!next.time && (!x || next.time !== x.time);
        store(shouldAutoSort ? sortItemsByTime(updated) : updated);
      }
    }, x ? () => store(list.filter(y => y !== x)) : null, { kind: plan ? "itinerary" : undefined, manualPlace: useManualPlace, submitLabel: x ? "저장하기" : cost ? "지출 기록하기" : type + " 추가하기" });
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
      if (!original && places.some(c=>samePlace(c,{name:v.place,address:v.address,position:v.position}))) return "이미 저장된 장소예요.";
      patch({ candidates: saveCandidate(t, v, original) });
    }, original && savedPlaceDays(t,original).length === 0 ? () => patch({ candidates: removeCandidate(t, original) }) : null,
    { kind: "candidate", manualPlace: !!values.manualPlace, submitLabel: original ? "저장하기" : "장소 저장하기" });
  }
  async function fetchPublicFirestore(path) {
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/kitakyushu-trip/databases/(default)/documents/${path}`);
    if (!res.ok) throw Error("Firestore read failed");
    return decodeFirestoreDoc(await res.json());
  }
  async function download() {
    B(true);
    try {
      let raw = null;
      if (FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.projectId) {
        try {
          const app = getApps()[0] || initializeApp(FIREBASE_CONFIG);
          const snap = await getDoc(doc(getFirestore(app), "domestic-travel", "planner-state"));
          raw = snap.data();
        } catch {
          raw = null;
        }
      }
      if (!raw) raw = await fetchPublicFirestore("domestic-travel/planner-state");
      mergeLegacyGurye(data, raw);
      set(current => mergeLegacyGurye(current, raw));
      D(0);
      P(2);
      N("구례 여행 기록(장소 22곳·경비·준비물)을 깔끔하게 가져왔어요.");
    } catch {
      N("가져오지 못했어요. 인터넷 연결을 확인해 주세요.");
    } finally {
      B(false);
    }
  }
  async function downloadKitakyushu() {
    B(true);
    try {
      const raw = await fetchPublicFirestore("trips/kitakyushu");
      mergeKitakyushu(data, raw);
      set(current => mergeKitakyushu(current, raw));
      D(0);
      P(2);
      N("기타큐슈 여행(일정·장소·준비물·경비)을 가져왔어요.");
    } catch {
      N("기타큐슈 여행을 가져오지 못했어요. 인터넷 연결을 확인해 주세요.");
    } finally {
      B(false);
    }
  }
  const changeDay = i => {
    focusOn(null);
    D(i);
  };
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const dayDateAt = (idx) => {
    if (!dated(b.travelDate)) return null;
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
  const dayPicker = <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:2}}>
    {mode === "경비" && <TossPressable key="prep" accessibilityLabel="준비 경비" onPress={()=>setExpenseScope("prep")} hoverBg={expenseScope==="prep"?"#E2EEE6":"#ECEFF2"}
      style={{minHeight:42,paddingHorizontal:15,paddingVertical:6,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:expenseScope==="prep"?"#EDF6F0":"#F2F4F6"}}>
      <Text style={txt(13,"700",expenseScope==="prep"?"#247A50":theme.inkSub)}>준비 경비</Text>
    </TossPressable>}
    {dates.map((label,i)=>{
      const active = mode === "경비" ? expenseScope === "day" && i === safeDay : i === safeDay;
      const dt = dayDates[i];
      return <TossPressable key={label} accessibilityLabel={dt ? `${label} ${dt.m}월 ${dt.d}일 ${dt.dow}요일` : label} onPress={()=>{if(mode==="경비")setExpenseScope("day");changeDay(i);}} hoverBg={active?"#E2EEE6":"#ECEFF2"}
      style={{minHeight:42,paddingHorizontal:14,paddingVertical:6,borderRadius:12,alignItems:"center",justifyContent:"center",gap:1,backgroundColor:active?"#EDF6F0":"#F2F4F6"}}>
      <Text style={txt(13,"700",active?"#247A50":theme.inkSub)}>{label}</Text>
      {dt && <Text style={{fontSize:11,fontWeight:"600",color:active?"#247A50":theme.gray,fontVariant:["tabular-nums"]}}>{`${dt.m}.${dt.d}(${dt.dow})`}</Text>}
    </TossPressable>;
    })}
  </ScrollView>;
  const dday = delta === null ? "날짜 미정" : delta === 0 ? "D-DAY" : delta > 0 ? "D-" + delta : -delta < days.length ? 1 - delta + "일차" : b.travelDate;
  const subtitle = [dateRangeLabel, b.departure && b.departure + " 출발", duration(t), b.people + "명"].filter(Boolean).join(" · ");
  const notes = () => open("여행 메모", [["notes", "기억할 내용", "multi"]], {
    notes: t.notes
  }, v => patch(v));
  const addPlace = () => showPlaces({ mode: mode === "장소" ? "save" : "add" });
  const useSaved = c => {
    const pickerMode = placePicker?.mode || "add";
    showPlaces(null);
    const { memo, ...patchPlace } = candidateFields(c);
    if (pickerMode === "save") {
      candidateForm(null, { ...patchPlace, memo }, patchPlace.manualPlace);
      return;
    }
    if (pickerMode === "edit" && form) {
      F(cur => cur ? {
        ...cur,
        manualPlace: patchPlace.manualPlace,
        initial: { ...cur.initial, position: Array.isArray(c.position) ? c.position : null },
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
  const placeCategoryOrder = ["관광", "산책", "식사", "카페", "숙소", "쇼핑", "이동", "기타"];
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

  const homeContent = mode === "장소" ? <View style={{gap:14}}>
    {places.length === 0 ? <View style={{backgroundColor:"white",borderRadius:22,padding:18,alignItems:"center",paddingVertical:42,gap:10}}>
      <Icon name="map-pin" size={28} color={theme.gray}/>
      <Text style={bold}>가고 싶은 장소를 먼저 모아 보세요</Text>
      <Text style={{...muted,textAlign:"center",lineHeight:20}}>날짜와 시간은 나중에 정해도 괜찮아요.</Text>
    </View> : <>
      {placeGroups.length > 1 && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:7,paddingVertical:2}}>
        <TossPressable
          accessibilityLabel="전체 카테고리 보기"
          onPress={() => setPlaceCategory("전체")}
          hoverBg={activePlaceCategory === "전체" ? theme.greenSoftHover : "#E5E8EB"}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 36,
            paddingHorizontal: 12,
            borderRadius: 999,
            backgroundColor: activePlaceCategory === "전체" ? theme.greenSoft : "white",
          }}
        >
          <Text style={txt(12.5, "700", activePlaceCategory === "전체" ? theme.greenDark : theme.inkSub)}>전체</Text>
          <Text style={txt(11.5, "600", activePlaceCategory === "전체" ? theme.greenDark : theme.gray)}>{places.length}</Text>
        </TossPressable>
        {placeGroups.map(g => {
          const active = activePlaceCategory === g.category;
          return <TossPressable
            key={g.category}
            accessibilityLabel={g.category + " 카테고리 보기"}
            onPress={() => setPlaceCategory(g.category)}
            hoverBg={active ? theme.greenSoftHover : "#E5E8EB"}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 6,
              minHeight: 36,
              paddingLeft: 8,
              paddingRight: 12,
              borderRadius: 999,
              backgroundColor: active ? theme.greenSoft : "white",
            }}
          >
            <CategoryBadge type={g.category} size={22} radius={999}/>
            <Text style={txt(12.5, "700", active ? theme.greenDark : theme.inkSub)}>{g.category}</Text>
            <Text style={txt(11.5, "600", active ? theme.greenDark : theme.gray)}>{g.items.length}</Text>
          </TossPressable>;
        })}
      </ScrollView>}

      {visiblePlaceGroups.map(group => (
        <View key={group.category} style={{gap:8}}>
          <View style={{...space,paddingHorizontal:4}}>
            <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
              <CategoryBadge type={group.category} size={26} radius={9}/>
              <Text style={txt(15,"700",theme.ink)}>{group.category}</Text>
            </View>
            <Text style={{...txt(12.5,"600",theme.gray),fontVariant:["tabular-nums"]}}>{group.items.length}곳</Text>
          </View>
          <View style={{backgroundColor:"white",borderRadius:22,paddingHorizontal:18,paddingVertical:4}}>
            {group.items.map((c,i)=>{
              const assigned = savedPlaceDays(t,c);
              return <View key={c.savedPlaceKey} style={{paddingVertical:14,gap:8,borderBottomWidth:i===group.items.length-1?0:1,borderColor:theme.line}}>
                <View style={{...row,alignItems:"flex-start"}}>
                  <TossPressable accessibilityLabel={c.name+" 장소 정보 보기"} onPress={()=>setPlaceInfo({kind:"place",savedPlaceKey:c.savedPlaceKey})} hoverBg="#F9FAFB" pressBg="#F2F4F6" style={{flex:1,gap:4,minHeight:44,borderRadius:10,paddingVertical:2}}>
                    <Text style={bold}>{c.name}</Text>
                    <Text style={txt(12.5,"600",assigned.length ? theme.greenDark : theme.gray)}>{assigned.length ? assigned.map(n=>n+"일차").join(", ")+" 일정에 추가됨" : "일정 미정"}</Text>
                    {!!c.address && <Text style={muted}>{c.address}</Text>}
                    {!!c.memo && <Text style={{...muted,lineHeight:20}}>{c.memo}</Text>}
                  </TossPressable>
                  {valid(c.position) && <TossPressable accessibilityLabel={c.name+" 지도에서 보기"} onPress={()=>focusSavedPlace(c)} hoverBg={theme.bg} style={{width:44,height:44,justifyContent:"center",alignItems:"center",borderRadius:10}}><Icon name="map-pin" size={20} color={theme.greenDark}/></TossPressable>}
                  <View pointerEvents="none" style={{width:18,height:44,justifyContent:"center",alignItems:"center"}}><Icon name="chevron-right" size={18} color="#B0B8C1"/></View>
                </View>
                <TossPressable accessibilityLabel={c.name+" 일정에 추가"} onPress={()=>{const fields=candidateFields(c);entry("일정",null,fields,fields.manualPlace,true);}} hoverBg="#E5F1E8" style={{alignSelf:"flex-start",flexDirection:"row",gap:6,alignItems:"center",justifyContent:"center",paddingHorizontal:12,minHeight:40,borderRadius:10,backgroundColor:"#EDF6F0"}}>
                  <Icon name="plus" size={15} color={theme.greenDark}/><Text style={txt(12.5,"700",theme.greenDark)}>{assigned.length ? "다른 일정에 추가" : "일정에 추가"}</Text>
                </TossPressable>
              </View>;
            })}
          </View>
        </View>
      ))}
    </>}
  </View> : mode === "경비" ? <ExpensePanel trip={t} expenses={expenses} spent={spent} day={safeDay} isPrep={isPrepExpense} add={() => entry("지출")} editBudget={() => trip(true)} editExpense={x => entry("지출", x)} onUpdateExchangeRate={rate => patch({ basic: { ...t.basic, exchangeRate: rate } })} /> : mode === "준비물" ? <View style={{
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    gap: 6
  }}>
 {editingChecklist && <Text style={{
      ...muted,
      marginBottom: 4
    }}>화살표로 순서를 바꾸거나 X를 눌러 지울 수 있어요.</Text>}
 {t.checklist.map((x, i) => <ListRow key={x.id} title={x.text} onPress={() => entry("준비물", x)} check={x.checked} editing={editingChecklist} canMoveUp={i > 0} canMoveDown={i < t.checklist.length - 1} onMoveUp={() => moveChecklist(i, i - 1)} onMoveDown={() => moveChecklist(i, i + 1)} onRemove={() => patch({ checklist: t.checklist.filter(y => y !== x) })} last={i === t.checklist.length - 1} toggle={() => patch({
      checklist: t.checklist.map(y => y === x ? {
        ...y,
        checked: !y.checked
      } : y)
    })} />)}
 {!t.checklist.length && <View style={{
      alignItems: "center",
      gap: 8,
      paddingVertical: 28
    }}><Icon name="check-square" size={26} color={theme.gray} /><Text style={muted}>아래 버튼으로 첫 준비물을 챙겨 보세요.</Text></View>}
 </View> : <View style={{
    paddingTop: 6
  }}>
 {items.length === 0 ? <View style={{
      alignItems: "center",
      gap: 12,
      paddingVertical: 40
    }}><Icon name="map-pin" size={30} color={theme.gray} /><Text style={bold}>{safeDay + 1}일차 일정이 비어 있어요</Text><Text style={{
        ...muted,
        textAlign: "center"
      }}>장소를 담으면 지도에서 동선을 볼 수 있어요.</Text></View> :  <SortableItinerary key={t.id + "-" + safeDay} items={items} scroll={scroll} scrollInfo={scrollInfo} onDragging={setDragging}
      onReorder={(id, target) => set(current => ({ ...current, destinations: current.destinations.map(trip => trip.id === t.id ? { ...trip, days: trip.days.map((d,j) => j === safeDay ? reorderDay(d,id,target) : d) } : trip) }))}
      renderItem={(x, i, handle) => <ItineraryRow dragHandle={handle} draft={memoDrafts.current[x.id]} onDraft={v => { if (v === undefined) delete memoDrafts.current[x.id]; else memoDrafts.current[x.id] = v; }} item={x} index={i} color={tint(safeDay)} selected={focus?.id === x.id} hasPin={!!locationOf(t, x)} onInspect={() => setPlaceInfo({ kind: "item", id: x.id })} onFocus={() => { if (isDesktop) setMapVisible(true); else setMobileMap(true); focusOn({
      id: x.id
    }); }} onEdit={() => entry("일정", x)} onSaveMemo={memo => patch({
      days: days.map((d, j) => j === safeDay ? {
        ...d,
        items: items.map(y => y.id === x.id ? {
          ...y,
          memo
        } : y)
      } : d)
    })} onComplete={() => patch({
      days: days.map((d, j) => j === safeDay ? {
        ...d,
        items: items.map(y => y === x ? {
          ...y,
          completed: !y.completed
        } : y)
      } : d)
    })} />}
      renderBetween={(from, to) => <TransferRow from={from} to={to} transfer={(days[safeDay].transfers || []).find(v=>v.fromId===from.id&&v.toId===to.id)} onPress={()=>editTransfer(from,to)} />}
    />}
 </View>;
  const resolvedPlaceInfo = (() => {
    if (!placeInfo) return null;
    if (placeInfo.kind === "item") {
      const idx = items.findIndex(x => x.id === placeInfo.id);
      if (idx < 0) return null;
      const it = items[idx];
      return { kind: "item", data: it, index: idx, hasPin: !!locationOf(t, it) };
    }
    if (placeInfo.kind === "place") {
      const c = places.find(x => x.savedPlaceKey === placeInfo.savedPlaceKey);
      if (!c) return null;
      return { kind: "place", data: c, assignedDays: savedPlaceDays(t, c), hasPin: valid(c.position) };
    }
    return null;
  })();
  const toggleVisitedCity = (cityId, meta) => {
    set((current) => {
      const prev = Array.isArray(current.visitedCities) ? current.visitedCities : [];
      const prevMeta = current.visitedCityMeta && typeof current.visitedCityMeta === "object" ? current.visitedCityMeta : {};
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
            .map((v, i) => {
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
            })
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
  const showMapForMode = isDesktop ? mapVisible : mobileMap;
  const homeToolbar = <View style={{paddingHorizontal:isDesktop?24:16,paddingTop:4,paddingBottom:12,gap:10,backgroundColor:"white"}}>
    <View style={{...space,borderBottomWidth:1,borderColor:theme.line,gap:8}}>
      <View style={{flexDirection:"row",gap:isDesktop?16:width<380?8:12}}>
      {["일정","장소","준비물","경비"].map(tab=><Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:mode===tab}} onPress={()=>{M(tab);if(tab==="장소")focusOn(null);if(tab!=="준비물")setEditingChecklist(false);}}
        style={{minHeight:44,justifyContent:"center",borderBottomWidth:2,borderColor:mode===tab?theme.ink:"transparent",paddingHorizontal:2}}>
        <Text style={txt(15,mode===tab?"700":"500",mode===tab?theme.ink:theme.inkSub)}>{tab}</Text>
      </Pressable>)}
      </View>
      <TossPressable accessibilityLabel={showMapForMode ? "지도 숨기고 목록 보기" : "지도 함께 보기"} onPress={() => isDesktop ? setMapVisible(v => !v) : setMobileMap(v => !v)}
        hoverBg="#E8EEEA" style={{flexDirection:"row",alignItems:"center",gap:5,paddingHorizontal:11,minHeight:36,borderRadius:10,backgroundColor:showMapForMode?"#EDF6F0":"#F2F5F3"}}>
        <Icon name={showMapForMode && isDesktop ? "maximize" : "map"} size={15} color={showMapForMode ? "#247A50" : theme.inkSub}/>
        {(isDesktop || width>=410) && <Text style={txt(12,"700",showMapForMode ? "#247A50" : theme.inkSub)}>{isDesktop ? (mapVisible ? "지도 숨기기" : "지도 보기") : "지도 보기"}</Text>}
      </TossPressable>
    </View>
    {mode === "장소" ? <View style={space}><Text style={txt(13,"600",theme.inkSub)}>저장한 장소 {places.length}곳</Text><Text style={muted}>후보 {places.filter(c=>!savedPlaceDays(t,c).length).length}곳</Text></View> : mode === "준비물" ? <View style={space}>
      <Text style={txt(13,"600",theme.inkSub)}>{t.checklist.filter(x=>x.checked).length} / {t.checklist.length}개 챙겼어요</Text>
      {t.checklist.length > 0 && <TossPressable accessibilityLabel={editingChecklist ? "준비물 수정 완료" : "준비물 순서 및 삭제 수정"} onPress={() => setEditingChecklist(v => !v)}
        hoverBg="#E8EEEA" style={{flexDirection:"row",alignItems:"center",gap:4,paddingHorizontal:10,minHeight:32,borderRadius:9,backgroundColor:editingChecklist?"#EDF6F0":"#F2F4F6"}}>
        <Icon name={editingChecklist ? "check" : "edit-2"} size={13} color={editingChecklist ? "#247A50" : theme.inkSub}/>
        <Text style={txt(12,"700",editingChecklist ? "#247A50" : theme.inkSub)}>{editingChecklist ? "완료" : "수정"}</Text>
      </TossPressable>}
    </View> : dayPicker}
    {mode === "일정" && <View style={space}>
      <Text style={txt(12,"500",theme.inkSub)}>{items.length}개 일정 · 지도에 {items.filter(x=>locationOf(t,x)).length}곳</Text>
      <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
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
        <TossPressable accessibilityLabel="여행 메모" onPress={notes} hoverBg="#F2F4F6" style={{flexDirection:"row",alignItems:"center",gap:5,minHeight:32,paddingHorizontal:8,borderRadius:10}}>
          <Icon name="file-text" size={14} color={theme.inkSub}/><Text style={txt(12,"600",theme.inkSub)}>메모</Text>
        </TossPressable>
      </View>
    </View>}
  </View>;
  const homeFooter = <TossButton solid title={mode === "일정" || mode === "장소" ? "장소 추가하기" : mode === "경비" ? "지출 기록하기" : "준비물 추가하기"} icon="plus" onPress={() => mode === "일정" || mode === "장소" ? addPlace() : entry(mode === "경비" ? "지출" : "준비물")} style={{
    minHeight: 48,
    backgroundColor: "#247A50",
    borderRadius: 14
  }} />;
  return <View style={{
    flex: 1,
    backgroundColor: theme.bg
  }}>
 <StatusBar style="dark" />
 <View style={{
      height: 60,
      paddingHorizontal: isDesktop ? 24 : 16,
      backgroundColor: "white",
      borderBottomWidth: 1,
      borderColor: theme.line,
      ...space
    }}>
 <View style={{
        ...row,
        flex: 1,
        minWidth: 0
      }}>
 {page === 2 ? <View style={{ ...row, gap: 9 }}><SoyoLogo size={30} /><Text style={{ fontSize: 20, fontWeight: "800", color: theme.ink, letterSpacing: -0.5 }}>소요<Text style={{ fontSize: 13, fontWeight: "600", color: theme.gray }}> 逍遙</Text></Text></View> : <TossPressable accessibilityLabel={page === 0 ? "내 여행으로" : "설정 닫기"} onPress={() => page === 0 ? P(2) : router.canGoBack() ? router.back() : P(2)} style={{
          ...row,
          gap: 6,
          paddingVertical: 10
        }}><Icon name="chevron-left" size={20} color={theme.inkSub} /><Text style={txt(13, "600", theme.inkSub)}>{page === 0 ? "내 여행" : "뒤로"}</Text></TossPressable>}
 {page === 0 && <View style={{
          flex: 1,
          minWidth: 0,
          gap: 3
        }}><Text numberOfLines={1} style={{ fontSize: isDesktop ? 18 : 16, fontWeight: "800", color: theme.ink, letterSpacing: -0.4 }}>{t.name} 여행</Text>{isDesktop && <Text style={txt(11, "500", theme.gray)}>{subtitle}</Text>}</View>}
 </View>
 {page === 0 && <TossPressable accessibilityLabel="여행 정보 수정" onPress={() => trip(true)} style={{
        padding: 9,
        borderRadius: 9
      }}><Icon name="sliders" size={18} color={theme.inkSub} /></TossPressable>}
 {page !== 4 && <TossPressable accessibilityLabel="앱 설정" onPress={() => P(4)} style={{
        padding: 9,
        borderRadius: 9,
        backgroundColor: theme.bg
      }}><Icon name="settings" size={18} color={theme.inkSub} /></TossPressable>}
 </View>
 {page !== 4 && (["choose","conflict"].includes(cloud.status.kind) || cloud.status.blocked) && <TossPressable accessibilityLabel="동기화 확인하기" onPress={() => P(4)} style={{
      ...space,
      padding: 14,
      backgroundColor: theme.warnSoft
    }}><Text style={{
        ...muted,
        flex: 1
      }}>동기화가 멈춰 있어요. 눌러서 확인해 주세요.</Text><Icon name="chevron-right" size={16} /></TossPressable>}
 {!!notice && <TossPressable onPress={() => N("")} style={{
      ...space,
      padding: 14,
      backgroundColor: theme.warnSoft
    }}><Text style={{
        ...muted,
        flex: 1
      }}>{notice}</Text><Icon name="x" size={16} /></TossPressable>}
 <View style={{
      flex: 1,
      minHeight: 0
    }}>
 {page === 2 ? <TripList trips={all} selectedId={t?.id} select={select} add={(province, scope, city) => trip(false, city ? city.replace(/(시|군)$/, "") : "", province || "", scope || "domestic")} onCreatePreset={createFromTemplate} openSettings={() => P(4)} width={width} visitedCities={data.visitedCities || []} visitedCityMeta={data.visitedCityMeta || {}} onToggleVisited={toggleVisitedCity} /> : page === 4 ? <SettingsPanel download={download} downloadKitakyushu={downloadKitakyushu} busy={busy} backup={<><CloudSyncPanel cloud={cloud}/><BackupPanel data={data} restore={restoreBackup} readPrevious={readPrevious} readSharedOriginal={readSharedOriginal} recoverFootprints={recoverFootprints}/></>}/> : <MapHome key={t.id} trip={t} day={safeDay} changeDay={changeDay} focus={focus} onSelectPlace={(sel) => { if (sel?.openInfo) { if (sel.id) setPlaceInfo({ kind: "item", id: sel.id }); else if (sel.candidateId) setPlaceInfo({ kind: "place", savedPlaceKey: sel.candidateId }); return; } if (sel?.id) focusOn({ id: sel.id, keepCamera: true }); else if (sel?.candidateId) focusOn({ candidateId: sel.candidateId, keepCamera: true }); }} onInspectFocus={() => { if (focus?.id) setPlaceInfo({ kind: "item", id: focus.id }); else if (focus?.candidateId) setPlaceInfo({ kind: "place", savedPlaceKey: focus.candidateId }); }} reset={() => focusOn(null)} onCloseMap={() => setMobileMap(false)} edit={() => trip(true)} subtitle={subtitle} dday={dday} scroll={scroll} toolbar={homeToolbar} footer={homeFooter} mode={mode} showMap={showMapForMode} scrollInfo={scrollInfo} scrollEnabled={!dragging}>{homeContent}</MapHome>}
 </View>
 <PlaceInfoPopup
   key={resolvedPlaceInfo ? resolvedPlaceInfo.kind + "-" + (resolvedPlaceInfo.data.id || resolvedPlaceInfo.data.savedPlaceKey) : "closed"}
   visible={!!resolvedPlaceInfo && !form && !placePicker}
   target={resolvedPlaceInfo}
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
     entry("일정", null, fields, fields.manualPlace, true);
   } : undefined}
   onToggleComplete={resolvedPlaceInfo?.kind === "item" ? () => {
     const targetItem = resolvedPlaceInfo.data;
     patch({
       days: days.map((d, j) => j === safeDay ? {
         ...d,
         items: items.map(y => y.id === targetItem.id ? { ...y, completed: !y.completed } : y)
       } : d)
     });
   } : undefined}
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
 />
 <PlacePicker key={placePicker ? t.id + "-" + placeSearchProvider(t) + "-" + placePicker.mode + "-" + (placePicker.initialQuery || "") : "closed"} visible={!!placePicker} mode={placePicker?.mode || "add"} initialQuery={placePicker?.initialQuery} close={() => showPlaces(null)} trip={t} day={safeDay} manual={() => {
      const wasEdit = placePicker?.mode === "edit";
      const wasSave = placePicker?.mode === "save";
      showPlaces(null);
      if (wasSave) candidateForm(null, {}, true); else if (!wasEdit) entry("일정", null, {}, true); else F(cur => cur ? { ...cur, manualPlace: true, values: { ...cur.values, manualPlace: true } } : cur);
    }} onUsePlace={useSaved} />
      <AnimatedFormModal visible={!!form && !placePicker} isDesktop={isDesktop} onClose={() => F(null)}>
        {form && <>
            <View style={{
          ...space,
          marginBottom: 6
        }}>
              <Text style={{
            fontSize: 21,
            fontWeight: "800",
            color: theme.ink,
            letterSpacing: -0.4
          }}>
                {form.title}
              </Text>
              <TossPressable accessibilityLabel="편집 닫기" hitSlop={10} onPress={() => F(null)} hoverBg={theme.bg} style={{
            width: 34,
            height: 34,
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
              {form.kind === "trip" ? <TripForm values={form.values} areas={areas} edit={form.edit} onChange={values => F({ ...form, values })} /> : form.fields.map(([k, title, type]) => {
            const change = v => F({
              ...form,
              values: {
                ...form.values,
                ...(k === "place" && form.manualPlace ? { position: null, address: "", source: "", sourceLink: "", savedPlaceKey: "" } : {}),
                [k]: v
              }
            });
            return <View key={k} style={{
              marginTop: 16,
              gap: 8
            }}>
                    <View style={space}>
                      <Text style={txt(13, "600", theme.inkSub)}>{title}</Text>
                      {type === "place" && <Pressable accessibilityRole="checkbox" accessibilityLabel="장소 직접 입력" accessibilityState={{ checked: !!form.manualPlace }}
                        onPress={() => F(cur => ({ ...cur, manualPlace: !cur.manualPlace, values: { ...cur.values, manualPlace: !cur.manualPlace } }))}
                        style={{ flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 4 }}>
                        <Icon name={form.manualPlace ? "checkbox" : "square-outline"} size={19} color={form.manualPlace ? "#247A50" : theme.gray} />
                        <Text style={txt(12, "600", form.manualPlace ? "#247A50" : theme.inkSub)}>직접 입력</Text>
                      </Pressable>}
                    </View>
                    {type === "place" && !form.manualPlace ? <TossPressable accessibilityLabel={isOverseasTrip(t) ? "Google Maps 장소 검색 열기" : "네이버 장소 검색 열기"} onPress={() => showPlaces({ mode: "edit", initialQuery: form.values.place || "" })}
                style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, padding: 14, borderRadius: 14, backgroundColor: "#F2F4F6" }}>
                <Icon name="search" size={20} color="#247A50" /><View style={{ flex: 1, gap: 4 }}>
                  <Text style={txt(15,"600",theme.ink)}>{form.values.place || (isOverseasTrip(t) ? "Google Maps에서 장소 검색" : "네이버에서 장소 검색")}</Text>
                  <Text style={txt(12,"500",theme.inkSub)}>{form.values.address || "장소를 고르면 주소가 함께 저장돼요"}</Text>
                </View><Icon name="chevron-right" size={17} color={theme.gray}/>
              </TossPressable> : type === "clock" ? <ClockField value={form.values[k]} onChange={change} /> :
              Array.isArray(type) ? <CategoryPicker options={type} value={form.values[k]} onChange={change} /> : <TextInput accessibilityLabel={title} value={String(form.values[k] ?? "")} onChangeText={change} multiline={type === "multi"} keyboardType={type === "number" ? "decimal-pad" : "default"} style={{
                ...txt(15, "500", theme.ink),
                borderRadius: 14,
                backgroundColor: theme.inputBg,
                paddingHorizontal: 14,
                paddingVertical: 13,
                minHeight: type === "multi" ? 105 : 48
              }} />}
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
                    {type === "place" && form.manualPlace && <Text style={{ ...muted, lineHeight: 19 }}>검색에 없는 장소나 자유 일정도 적을 수 있어요.</Text>}
                  </View>;
          })}
            </ScrollView>

            {!!err && <Text style={{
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
              {!form.fields.length && <TossButton title="닫기" onPress={() => F(null)} />}
              {!!form.remove && <TossButton danger title="삭제" onPress={() => open("정말 삭제할까요?", [], {}, form.remove, null, { submitLabel: "삭제하기" })} />}
              <View style={{
            flex: 1
          }}>
                <TossButton solid danger={!form.fields.length} title={form.submitLabel || (form.fields.length ? "저장하기" : "삭제하기")} style={{ minHeight: 54, borderRadius: 16 }} onPress={() => {
              const msg = form.save(form.values);
              if (msg) E(msg);else F(null);
            }} />
              </View>
            </View>
          </>}
      </AnimatedFormModal>
    </View>;
}
class ErrorBoundary extends React.Component {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <RecoveryScreen storageKeys={[key, legacyKey, META_KEY]} onRetry={() => this.setState({ failed: false })} />
      : this.props.children;
  }
}
export default function App() {
  return <SafeAreaProvider>
      <SafeAreaView style={{
      flex: 1,
      backgroundColor: theme.bg
    }}>
        <ErrorBoundary><Planner /></ErrorBoundary>
      </SafeAreaView>
    </SafeAreaProvider>;
}
