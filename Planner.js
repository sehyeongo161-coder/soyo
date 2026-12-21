import { router, usePathname } from "expo-router";
import { TripList, ExpensePanel, SettingsPanel, PlacePicker, TripForm } from "./PhaseScreens";
import ItineraryRow from "./ItineraryRow";
import React, { useState, useEffect, useRef } from "react";
import { Animated, View, Text, Pressable, ScrollView, TextInput, Modal, KeyboardAvoidingView, Platform, ActivityIndicator, useWindowDimensions } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore/lite";
import MapHome, { locationOf } from "./MapHome";
import { centers } from "./Explore";
import RouteMap from "./RouteMap";
import { theme, floatShadow, injectWebStyles, TossPressable, TossButton, ChipBar, SoyoLogo, AppIcon as Icon } from "./ui";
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
  merge
} = require("./model");
const {
  tint
} = require("./route");
const key = "soyo.local.v1";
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
  last = false
}) {
  return <View style={{
    ...row,
    borderBottomWidth: last ? 0 : 1,
    borderColor: theme.line,
    paddingVertical: 14
  }}>
      {toggle && <TossPressable accessibilityLabel="완료 전환" hitSlop={6} onPress={toggle} scaleTo={0.85}>
          <Icon name={check ? "check-circle" : "circle"} size={22} color={check ? theme.green : "#C4CDD4"} />
        </TossPressable>}
      <TossPressable onPress={onPress} scaleTo={0.985} style={{
      flex: 1,
      gap: 4
    }}>
        <Text style={[bold, check && {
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
      {right || <Icon name="chevron-right" size={18} color="#B0B8C1" />}
    </View>;
}
function AnimatedFormModal({
  visible,
  isDesktop,
  onClose,
  children
}) {
  const [anim] = useState(() => new Animated.Value(0));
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
      padding: isDesktop ? 24 : 0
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
  const [data, set] = useState(null);
  const path = usePathname();
  const page = path === "/trip" ? 0 : path === "/settings" ? 4 : 2;
  const P = n => router.navigate(n === 0 ? "/trip" : n === 4 ? "/settings" : "/");
  const [day, D] = useState(0);
  const [mode, M] = useState("일정");
  const [placePicker, showPlaces] = useState(null);
  const [form, F] = useState(null);
  const [notice, N] = useState("");
  const [err, E] = useState("");
  const [busy, B] = useState(false);
  const [focus, focusOn] = useState(null);
  const scroll = useRef();
  const queue = useRef(Promise.resolve());
  useEffect(() => {
    injectWebStyles();
    AsyncStorage.getItem(key).then(v => set(v ? JSON.parse(v) : createInitialState())).catch(() => N("저장된 여행을 열 수 없어요. 앱을 다시 실행해 주세요."));
  }, []);
  useEffect(() => {
    if (data) queue.current = queue.current.then(() => AsyncStorage.setItem(key, JSON.stringify(data))).catch(() => N("기기에 저장하지 못했어요. 저장 공간을 확인하세요."));
  }, [data]);
  useEffect(() => {
    scroll.current?.scrollTo({
      y: 0,
      animated: false
    });
  }, [page, data?.selectedId]);
  if (!data) return <View style={{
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
  const expenses = t.ledger["day" + (safeDay + 1)] || [];
  const spent = total(t);
  const delta = offset(b.travelDate);
  const select = (x, initialMode = "일정") => {
    set({
      ...data,
      selectedId: x.id
    });
    focusOn(null);
    D(0);
    P(0);
    M(initialMode);
  };
  const patch = change => set({
    ...data,
    destinations: all.map(x => x === t ? {
      ...t,
      ...change
    } : x)
  });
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
    const targetScope = edit ? (t.scope || "domestic") : scope;
    const targetProvince = province || (targetScope === "overseas" ? "일본" : "전남");
    open(edit ? "여행 수정" : "새 여행", [["trip"]], edit ? {
      ...b,
      name: t.name,
      province: t.province,
      scope: targetScope,
      date: b.travelDate,
      count: String(t.days.length),
      budget: String(b.budget ?? 0),
      people: String(b.people ?? 2)
    } : {
      name,
      province: targetProvince,
      scope: targetScope,
      date: "",
      count: "2",
      budget: "0",
      people: "2",
      departure: "전주",
      status: "계획 중"
    }, v => {
      if (!v.name.trim() || v.date && !dated(v.date) || !/^\d{1,12}$/.test(v.budget) || !/^([1-9]\d{0,2})$/.test(v.people) || !edit && !/^([1-9]|1[0-4])$/.test(v.count)) return "여행지, 날짜와 숫자 항목을 확인해 주세요.";
      const x = edit ? t : create(v.name.trim(), v.province, +v.count);
      const next = {
        ...x,
        name: v.name.trim(),
        province: v.province,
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
        set({
          ...data,
          selectedId: x.id,
          destinations: [next, ...all]
        });
        D(0);
        P(0);
        M("일정");
      }
    }, edit && all.length > 1 ? () => {
      const rest = all.filter(x => x !== t);
      D(0);
      P(2);
      set({
        ...data,
        selectedId: rest[0].id,
        destinations: rest
      });
    } : null, { kind: "trip", edit, submitLabel: edit ? "변경 내용 저장하기" : "여행 만들기" });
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
    set({ ...data, selectedId: next.id, destinations: [next, ...all] });
    focusOn(null);
    D(0);
    P(0);
    M("일정");
    N(preset.name + " 추천 코스로 새 여행을 만들었어요. 자유롭게 수정해 보세요.");
  }
  function entry(type, x, initial = {}) {
    const plan = type === "일정";
    const cost = type === "지출";
    const pack = type === "준비물";
    const field = plan ? "place" : cost ? "title" : pack ? "text" : "name";
    const list = plan ? items : cost ? expenses : pack ? t.checklist : t.candidates.places;
    const store = a => plan ? patch({
      days: days.map((d, i) => i === safeDay ? {
        ...d,
        items: a.sort((u, v) => (u.time || "99").localeCompare(v.time || "99"))
      } : d)
    }) : cost ? patch({
      ledger: {
        ...t.ledger,
        ["day" + (safeDay + 1)]: a
      }
    }) : pack ? patch({
      checklist: a
    }) : patch({
      candidates: {
        ...t.candidates,
        places: a
      }
    });
    const fields = [[field, plan ? "장소 또는 일정" : cost ? "지출 내역" : type]];
    if (plan) fields.push(["time", "시간 (선택)  ·  HH:MM"], ["type", "분류", kinds], ["duration", "소요 시간"], ["address", "주소"], ["position", "지도 위치 · 지도를 눌러 지정", "pin"]);
    if (cost) fields.push(["amount", "금액 (원)", "number"], ["category", "분류", ["교통", "식비", "카페", "숙박", "관광", "쇼핑", "기타"]]);
    if (!pack) fields.push(["memo", "메모", "multi"]);
    open(type + (x ? " 수정" : " 추가"), fields, x || {
      [field]: "",
      ...(plan ? {
        type: "관광"
      } : cost ? {
        category: "식비"
      } : {}),
      ...initial
    }, v => {
      if (!v[field]?.trim()) return "이름을 입력해 주세요.";
      if (plan && v.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time)) return "시간은 09:30처럼 입력해 주세요.";
      if (cost && !/^[1-9]\d{0,11}$/.test(v.amount)) return "금액을 숫자로 입력해 주세요.";
      const next = {
        ...v,
        id: x?.id || makeId(),
        ...(cost ? {
          amount: +v.amount
        } : {})
      };
      store(x ? list.map(y => y === x ? next : y) : [...list, next]);
    }, x ? () => store(list.filter(y => y !== x)) : null, { kind: plan ? "itinerary" : undefined, submitLabel: x ? "변경 내용 저장하기" : cost ? "지출 기록하기" : type + " 추가하기" });
  }
  async function download() {
    if (!FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.projectId) {
      N("기존 앱 데이터 연결 설정(Firebase 환경변수)이 비어 있어요.");
      return;
    }
    B(true);
    try {
      const app = getApps()[0] || initializeApp(FIREBASE_CONFIG);
      const snap = await getDoc(doc(getFirestore(app), "domestic-travel", "planner-state"));
      const raw = snap.data();
      merge(data, raw);
      set(current => merge(current, raw));
      D(0);
      P(2);
      N("기존 앱에서 아직 가져오지 않은 여행을 복사했어요.");
    } catch {
      N("가져오지 못했어요. 인터넷 연결과 기존 Firestore 읽기 권한, 버전 7 데이터를 확인하세요.");
    } finally {
      B(false);
    }
  }
  const changeDay = i => {
    focusOn(null);
    D(i);
  };
  const dates = days.map((_, i) => i + 1 + "일차");
  const dayPicker = <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8,paddingVertical:2}}>
    {dates.map((label,i)=><TossPressable key={label} accessibilityLabel={label} onPress={()=>changeDay(i)} hoverBg={i===safeDay?"#E2EEE6":"#ECEFF2"}
      style={{minHeight:40,paddingHorizontal:15,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:i===safeDay?"#EDF6F0":"#F2F4F6"}}>
      <Text style={txt(13,"600",i===safeDay?"#247A50":theme.inkSub)}>{label}</Text>
    </TossPressable>)}
  </ScrollView>;
  const dday = delta === null ? "날짜 미정" : delta === 0 ? "D-DAY" : delta > 0 ? "D-" + delta : -delta < days.length ? 1 - delta + "일차" : b.travelDate;
  const subtitle = [b.departure && b.departure + " 출발", duration(t), b.people + "명"].filter(Boolean).join(" · ");
  const notes = () => open("여행 메모", [["notes", "기억할 내용", "multi"]], {
    notes: t.notes
  }, v => patch(v));
  const addPlace = () => showPlaces({ mode: "add" });
  const useSaved = c => {
    const pickerMode = placePicker?.mode || "add";
    showPlaces(null);
    const kind = {
      이동: "이동",
      관광: "관광",
      식사: "식사",
      카페: "카페",
      숙소: "숙소",
      쇼핑: "쇼핑"
    }[c.type] || "관광";
    const patchPlace = {
      place: c.name || "",
      type: kind,
      address: c.address || "",
      ...(c.source ? { source: c.source, sourceLink: c.link || "" } : {}),
      ...(Array.isArray(c.position) ? { position: c.position } : {})
    };
    if (pickerMode === "edit" && form) {
      F(cur => cur ? {
        ...cur,
        initial: { ...cur.initial, ...(Array.isArray(c.position) ? { position: c.position } : {}) },
        values: { ...cur.values, ...patchPlace }
      } : cur);
      return;
    }
    entry("일정", null, {
      ...patchPlace,
      memo: c.memo || ""
    });
  };
  const homeContent = mode === "경비" ? <ExpensePanel trip={t} expenses={expenses} spent={spent} day={safeDay} add={() => entry("지출")} editBudget={() => trip(true)} editExpense={x => entry("지출", x)} /> : mode === "준비물" ? <View style={{
    backgroundColor: "white",
    borderRadius: 24,
    padding: 20,
    gap: 6
  }}>
 <Text style={{
      ...muted,
      marginBottom: 4
    }}>여행 전 챙길 것들을 체크해 보세요.</Text>
 {t.checklist.map((x, i) => <ListRow key={x.id} title={x.text} onPress={() => entry("준비물", x)} check={x.checked} last={i === t.checklist.length - 1} toggle={() => patch({
      checklist: t.checklist.map(y => y === x ? {
        ...y,
        checked: !y.checked
      } : y)
    })} />)}
 {!t.checklist.length && <View style={{
      alignItems: "center",
      gap: 8,
      paddingVertical: 28
    }}><Icon name="check-square" size={26} color={theme.gray} /><Text style={muted}>아래 버튼으로 첫 준비물을 적어 보세요.</Text></View>}
 </View> : <View style={{
    paddingTop: 6
  }}>
 {items.length === 0 ? <View style={{
      alignItems: "center",
      gap: 12,
      paddingVertical: 40
    }}><Icon name="map-pin" size={30} color={theme.gray} /><Text style={bold}>{safeDay + 1}일차를 계획해 볼까요?</Text><Text style={{
        ...muted,
        textAlign: "center"
      }}>장소를 추가하면 지도에서 방문 순서를 볼 수 있어요.</Text></View> : items.map((x, i) => <ItineraryRow key={x.id} item={x} index={i} color={tint(safeDay)} selected={focus?.id === x.id} hasPin={!!locationOf(t, x)} onFocus={() => focusOn({
      id: x.id
    })} onEdit={() => entry("일정", x)} onComplete={() => patch({
      days: days.map((d, j) => j === safeDay ? {
        ...d,
        items: items.map(y => y === x ? {
          ...y,
          completed: !y.completed
        } : y)
      } : d)
    })} />)}
 </View>;
  const homeToolbar = <View style={{paddingHorizontal:24,paddingTop:4,paddingBottom:12,gap:10,backgroundColor:"white"}}>
    <View style={{flexDirection:"row",gap:24,borderBottomWidth:1,borderColor:theme.line}}>
      {["일정","준비물","경비"].map(tab=><Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:mode===tab}} onPress={()=>M(tab)}
        style={{minHeight:44,justifyContent:"center",borderBottomWidth:2,borderColor:mode===tab?theme.ink:"transparent",paddingHorizontal:2}}>
        <Text style={txt(15,mode===tab?"700":"500",mode===tab?theme.ink:theme.inkSub)}>{tab}</Text>
      </Pressable>)}
    </View>
    {mode === "준비물" ? <View style={space}><Text style={txt(13,"600",theme.inkSub)}>{t.checklist.filter(x=>x.checked).length} / {t.checklist.length}개 챙겼어요</Text></View> : dayPicker}
    {mode === "일정" && <View style={space}>
      <Text style={txt(12,"500",theme.inkSub)}>{items.length}개 일정 · 지도에 {items.filter(x=>locationOf(t,x)).length}곳</Text>
      <TossPressable accessibilityLabel="여행 메모" onPress={notes} hoverBg="#F2F4F6" style={{flexDirection:"row",alignItems:"center",gap:5,minHeight:32,paddingHorizontal:8,borderRadius:10}}>
        <Icon name="file-text" size={14} color={theme.inkSub}/><Text style={txt(12,"600",theme.inkSub)}>메모</Text>
      </TossPressable>
    </View>}
  </View>;
  const homeFooter = <TossButton solid title={mode === "일정" ? "장소 추가하기" : mode === "경비" ? "지출 기록하기" : "준비물 추가하기"} icon="plus" onPress={() => mode === "일정" ? addPlace() : entry(mode === "경비" ? "지출" : "준비물")} style={{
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
 {page === 2 ? <View style={{ ...row, gap: 9 }}><SoyoLogo size={30} /><Text style={txt(20, "900", theme.ink)}>소요<Text style={{ fontSize: 13, fontWeight: "600", color: theme.gray }}>(逍遙)</Text></Text></View> : <TossPressable accessibilityLabel={page === 0 ? "내 여행으로" : "설정 닫기"} onPress={() => page === 0 ? P(2) : router.canGoBack() ? router.back() : P(2)} style={{
          ...row,
          gap: 6,
          paddingVertical: 10
        }}><Icon name="chevron-left" size={20} color={theme.inkSub} /><Text style={txt(13, "600", theme.inkSub)}>{page === 0 ? "내 여행" : "뒤로"}</Text></TossPressable>}
 {page === 0 && <View style={{
          flex: 1,
          minWidth: 0,
          gap: 3
        }}><Text numberOfLines={1} style={txt(isDesktop ? 18 : 16, "800", theme.ink)}>{t.name} 여행</Text>{isDesktop && <Text style={txt(11, "500", theme.gray)}>{subtitle}</Text>}</View>}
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
 {page === 2 ? <TripList trips={all} selectedId={t?.id} select={select} add={(province, scope) => trip(false, "", province || "", scope || "domestic")} onCreatePreset={createFromTemplate} openSettings={() => P(4)} width={width} /> : page === 4 ? <SettingsPanel download={download} busy={busy} /> : <MapHome key={t.id} trip={t} day={safeDay} changeDay={changeDay} focus={focus} reset={() => focusOn(null)} edit={() => trip(true)} subtitle={subtitle} dday={dday} scroll={scroll} toolbar={homeToolbar} footer={homeFooter} showMap={mode === "일정"}>{homeContent}</MapHome>}
 </View>
 <PlacePicker key={placePicker ? placePicker.mode + "-" + (placePicker.initialQuery || "") : "closed"} visible={!!placePicker} mode={placePicker?.mode || "add"} initialQuery={placePicker?.initialQuery} close={() => showPlaces(null)} trip={t} day={safeDay} manual={() => {
      const wasEdit = placePicker?.mode === "edit";
      showPlaces(null);
      if (!wasEdit) entry("일정");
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
              <TossPressable hitSlop={10} onPress={() => F(null)} hoverBg={theme.bg} style={{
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
              {form.kind === "itinerary" && <TossPressable onPress={() => showPlaces({ mode: "edit", initialQuery: form.values.place || t.name + " " })} hoverBg={theme.greenSoftHover} style={{ marginTop: 10, backgroundColor: theme.greenSoft, borderRadius: 16, paddingHorizontal: 15, paddingVertical: 13, ...space }}><View style={{ ...row, flex: 1 }}><Icon name="search" size={16} color={theme.green} /><View style={{ flex: 1, gap: 2 }}><Text style={txt(14, "800", theme.green)}>{t.scope === "overseas" ? "구글 지도로 장소 다시 검색" : "네이버 지도로 장소 다시 검색"}</Text><Text style={txt(11, "600", theme.inkSub)}>장소명·주소·지도 위치를 검색해서 바로 바꿀 수 있어요</Text></View></View><Icon name="chevron-right" size={16} color={theme.green} /></TossPressable>}
              {form.kind === "trip" ? <TripForm values={form.values} areas={areas} edit={form.edit} onChange={values => F({ ...form, values })} /> : form.fields.map(([k, title, type]) => {
            const change = v => F({
              ...form,
              values: {
                ...form.values,
                [k]: v
              }
            });
            return <View key={k} style={{
              marginTop: 16,
              gap: 8
            }}>
                    <Text style={txt(13, "600", theme.inkSub)}>{title}</Text>
                    {type === "pin" ? <View style={{
                gap: 8
              }}>
                        <View style={{
                  height: 235,
                  borderRadius: 16,
                  overflow: "hidden",
                  borderWidth: 1,
                  borderColor: theme.line
                }}>
                          <RouteMap initialPin={locationOf(t, form.initial)} center={locationOf(t, form.initial) || centers[t.name] || centers[t.province] || [36.3, 127.8]} zoom={locationOf(t, form.initial) ? 15 : centers[t.name] ? 12 : 8} tint={tint(safeDay)} onPick={change} />
                        </View>
                        <View style={space}>
                          <Text style={muted}>
                            {locationOf(t, form.values)?.map(v => v.toFixed(5)).join(", ") || "위치 미지정"}
                          </Text>
                          <TossButton small title="위치 지우기" onPress={() => F({
                    ...form,
                    initial: {
                      ...form.initial,
                      position: null
                    },
                    values: {
                      ...form.values,
                      position: null
                    }
                  })} />
                        </View>
                      </View> : Array.isArray(type) ? <ChipBar options={type} value={form.values[k]} select={change} wrap /> : <TextInput accessibilityLabel={title} value={String(form.values[k] ?? "")} onChangeText={change} multiline={type === "multi"} keyboardType={type === "number" ? "number-pad" : "default"} style={{
                ...txt(15, "500", theme.ink),
                borderRadius: 14,
                backgroundColor: theme.inputBg,
                paddingHorizontal: 14,
                paddingVertical: 13,
                minHeight: type === "multi" ? 105 : 48
              }} />}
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
export default function App() {
  return <SafeAreaProvider>
      <SafeAreaView style={{
      flex: 1,
      backgroundColor: theme.bg
    }}>
        <Planner />
      </SafeAreaView>
    </SafeAreaProvider>;
}
