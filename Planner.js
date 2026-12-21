import React, { useState, useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  View,
  Text,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Linking,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
import Icon from "@expo/vector-icons/Feather";
import Svg, { Path } from "react-native-svg";
import { initializeApp, getApps } from "firebase/app";
import { getFirestore, doc, getDoc } from "firebase/firestore/lite";
import MapHome, { locationOf } from "./MapHome";
import Explore, { centers } from "./Explore";
import RouteMap from "./RouteMap";
import {
  theme,
  cardShadow,
  floatShadow,
  injectWebStyles,
  TossPressable,
  FadeSlideView,
  Card,
  Badge,
  TossButton,
  SegmentedControl,
  ProgressBar,
  ChipBar,
} from "./ui";

const {
  createInitialState,
  makeId,
  REGIONS,
  MUNICIPALITIES,
  FIREBASE_CONFIG,
} = require("./seed");
const { dated, offset, total, create, merge } = require("./model");
const { tint } = require("./route");
const maps = require("./maps.json");

const key = "soyo.local.v1";
const labels = ["홈", "탐색", "내 여행", "가계부", "마이"];
const icons = ["home", "compass", "briefcase", "credit-card", "user"];
const areas = REGIONS.map((x) => x.name);
const kinds = ["이동", "관광", "산책", "카페", "식사", "숙소", "쇼핑", "기타"];
const money = (x) => Number(x).toLocaleString("en-US") + "원";

const row = { flexDirection: "row", alignItems: "center", gap: 10 };
const space = { ...row, justifyContent: "space-between" };
const txt = (fontSize = 15, fontWeight = "500", color = theme.ink) => ({
  fontSize,
  fontWeight,
  color,
});
const muted = txt(13, "500", theme.gray);
const bold = txt(16, "700", theme.ink);

const duration = (t) =>
  t.days.length === 1
    ? "당일치기"
    : t.days.length - 1 + "박 " + t.days.length + "일";

const statusTone = (s) =>
  s === "확정" || s === "여행 완료"
    ? "green"
    : s === "계획 중"
      ? "warn"
      : "neutral";

function SectionHeader({ children, sub, action, onPress }) {
  return (
    <View style={{ ...space, marginBottom: 14 }}>
      <View style={{ gap: 2, flex: 1 }}>
        <Text
          style={{
            fontSize: 20,
            fontWeight: "800",
            color: theme.ink,
            letterSpacing: -0.4,
          }}
        >
          {children}
        </Text>
        {!!sub && <Text style={muted}>{sub}</Text>}
      </View>
      {action && <TossButton title={action} onPress={onPress} small />}
    </View>
  );
}

function ListRow({ title, sub, onPress, right, check, toggle, last = false }) {
  return (
    <View
      style={{
        ...row,
        borderBottomWidth: last ? 0 : 1,
        borderColor: theme.line,
        paddingVertical: 14,
      }}
    >
      {toggle && (
        <TossPressable
          accessibilityLabel="완료 전환"
          hitSlop={6}
          onPress={toggle}
          scaleTo={0.85}
        >
          <Icon
            name={check ? "check-circle" : "circle"}
            size={22}
            color={check ? theme.green : "#C4CDD4"}
          />
        </TossPressable>
      )}
      <TossPressable
        onPress={onPress}
        scaleTo={0.985}
        style={{ flex: 1, gap: 4 }}
      >
        <Text
          style={[
            bold,
            check && {
              textDecorationLine: "line-through",
              color: theme.gray,
            },
          ]}
        >
          {title}
        </Text>
        {!!sub && (
          <Text style={{ ...muted, color: theme.inkSub, lineHeight: 19 }}>
            {sub}
          </Text>
        )}
      </TossPressable>
      {right || <Icon name="chevron-right" size={18} color="#B0B8C1" />}
    </View>
  );
}

function AnimatedFormModal({ visible, isDesktop, onClose, children }) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        tension: 75,
        friction: 11,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
  }, [visible]);

  const cardTransform = isDesktop
    ? [
        {
          scale: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [0.94, 1],
          }),
        },
        {
          translateY: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [12, 0],
          }),
        },
      ]
    : [
        {
          translateY: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [48, 0],
          }),
        },
      ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{
          flex: 1,
          backgroundColor: "rgba(17, 25, 23, 0.45)",
          justifyContent: isDesktop ? "center" : "flex-end",
          alignItems: "center",
          padding: isDesktop ? 24 : 0,
        }}
      >
        <Pressable
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
          }}
          onPress={onClose}
        />
        <Animated.View
          style={{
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
            ...floatShadow,
          }}
        >
          {children}
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function Planner() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;

  const [data, set] = useState(null);
  const [page, P] = useState(0);
  const [day, D] = useState(0);
  const [mode, M] = useState("일정");
  const [region, R] = useState("전남");
  const [form, F] = useState(null);
  const [notice, N] = useState("");
  const [err, E] = useState("");
  const [busy, B] = useState(false);
  const [focus, focusOn] = useState(null);

  const scroll = useRef();
  const queue = useRef(Promise.resolve());

  useEffect(() => {
    injectWebStyles();
    AsyncStorage.getItem(key)
      .then((v) => set(v ? JSON.parse(v) : createInitialState()))
      .catch(() => N("저장된 여행을 열 수 없어요. 앱을 다시 실행해 주세요."));
  }, []);

  useEffect(() => {
    if (data)
      queue.current = queue.current
        .then(() => AsyncStorage.setItem(key, JSON.stringify(data)))
        .catch(() => N("기기에 저장하지 못했어요. 저장 공간을 확인하세요."));
  }, [data]);

  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [page, data?.selectedId]);

  if (!data)
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.bg,
        }}
      >
        {notice ? (
          <Text style={txt(15, "600", theme.inkSub)}>{notice}</Text>
        ) : (
          <ActivityIndicator size="large" color={theme.green} />
        )}
      </View>
    );

  const all = data.destinations;
  const t = all.find((x) => x.id === data.selectedId) || all[0];
  const b = t.basic;
  const days = t.days;
  const safeDay = Math.min(day, days.length - 1);
  const items = days[safeDay].items;
  const expenses = t.ledger["day" + (safeDay + 1)] || [];
  const spent = total(t);
  const delta = offset(b.travelDate);

  const select = (x) => {
    set({ ...data, selectedId: x.id });
    focusOn(null);
    D(0);
    P(0);
    M("일정");
  };

  const patch = (change) =>
    set({
      ...data,
      destinations: all.map((x) => (x === t ? { ...t, ...change } : x)),
    });

  const open = (title, fields, values, save, remove) => {
    E("");
    F({ title, fields, values, initial: values, save, remove });
  };

  function trip(edit = false, name = "", province = "전남") {
    open(
      edit ? "여행 수정" : "새 여행",
      [
        ["name", "여행지"],
        ["province", "지역", areas],
        ["date", "출발일 (선택)  ·  YYYY-MM-DD"],
        ...(edit ? [] : [["count", "여행 일수 (1~14)", "number"]]),
        ["budget", "예산 (원)", "number"],
        ["people", "인원", "number"],
        ["departure", "출발지"],
        ["status", "여행 상태", ["후보", "계획 중", "확정", "여행 완료"]],
      ],
      edit
        ? { ...b, name: t.name, province: t.province, date: b.travelDate }
        : {
            name,
            province,
            date: "",
            count: "2",
            budget: "0",
            people: "2",
            departure: "전주",
            status: "계획 중",
          },
      (v) => {
        if (
          !v.name.trim() ||
          (v.date && !dated(v.date)) ||
          !/^\d{1,12}$/.test(v.budget) ||
          !/^([1-9]\d{0,2})$/.test(v.people) ||
          (!edit && !/^([1-9]|1[0-4])$/.test(v.count))
        )
          return "여행지, 날짜와 숫자 항목을 확인해 주세요.";
        const x = edit ? t : create(v.name.trim(), v.province, +v.count);
        const next = {
          ...x,
          name: v.name.trim(),
          province: v.province,
          basic: {
            ...x.basic,
            travelDate: v.date,
            departure: v.departure,
            budget: +v.budget,
            people: +v.people,
            status: v.status,
          },
        };
        if (edit) patch(next);
        else {
          set({ ...data, selectedId: x.id, destinations: [next, ...all] });
          D(0);
          P(0);
          M("일정");
        }
      },
      edit && all.length > 1
        ? () => {
            const rest = all.filter((x) => x !== t);
            D(0);
            P(2);
            set({ ...data, selectedId: rest[0].id, destinations: rest });
          }
        : null,
    );
  }

  function entry(type, x) {
    const plan = type === "일정";
    const cost = type === "지출";
    const pack = type === "준비물";
    const field = plan ? "place" : cost ? "title" : pack ? "text" : "name";
    const list = plan
      ? items
      : cost
        ? expenses
        : pack
          ? t.checklist
          : t.candidates.places;
    const store = (a) =>
      plan
        ? patch({
            days: days.map((d, i) =>
              i === safeDay
                ? {
                    ...d,
                    items: a.sort((u, v) =>
                      (u.time || "99").localeCompare(v.time || "99"),
                    ),
                  }
                : d,
            ),
          })
        : cost
          ? patch({ ledger: { ...t.ledger, ["day" + (safeDay + 1)]: a } })
          : pack
            ? patch({ checklist: a })
            : patch({ candidates: { ...t.candidates, places: a } });

    const fields = [
      [field, plan ? "장소 또는 일정" : cost ? "지출 내역" : type],
    ];
    if (plan)
      fields.push(
        ["time", "시간 (선택)  ·  HH:MM"],
        ["type", "분류", kinds],
        ["duration", "소요 시간"],
        ["address", "주소"],
        ["position", "지도 위치 · 지도를 눌러 지정", "pin"],
      );
    if (cost)
      fields.push(
        ["amount", "금액 (원)", "number"],
        [
          "category",
          "분류",
          ["교통", "식비", "카페", "숙박", "관광", "쇼핑", "기타"],
        ],
      );
    if (!pack) fields.push(["memo", "메모", "multi"]);

    open(
      type + (x ? " 수정" : " 추가"),
      fields,
      x || {
        [field]: "",
        ...(plan ? { type: "관광" } : cost ? { category: "식비" } : {}),
      },
      (v) => {
        if (!v[field]?.trim()) return "이름을 입력해 주세요.";
        if (plan && v.time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v.time))
          return "시간은 09:30처럼 입력해 주세요.";
        if (cost && !/^[1-9]\d{0,11}$/.test(v.amount))
          return "금액을 숫자로 입력해 주세요.";
        const next = {
          ...v,
          id: x?.id || makeId(),
          ...(cost ? { amount: +v.amount } : {}),
        };
        store(x ? list.map((y) => (y === x ? next : y)) : [...list, next]);
      },
      x ? () => store(list.filter((y) => y !== x)) : null,
    );
  }

  async function download() {
    B(true);
    try {
      const app = getApps()[0] || initializeApp(FIREBASE_CONFIG);
      const snap = await getDoc(
        doc(getFirestore(app), "domestic-travel", "planner-state"),
      );
      const raw = snap.data();
      merge(data, raw);
      set((current) => merge(current, raw));
      D(0);
      P(2);
      N("기존 앱에서 아직 가져오지 않은 여행을 복사했어요.");
    } catch {
      N(
        "가져오지 못했어요. 인터넷 연결과 기존 Firestore 읽기 권한, 버전 7 데이터를 확인하세요.",
      );
    } finally {
      B(false);
    }
  }

  const changeDay = (i) => {
    focusOn(null);
    D(i);
  };
  const dates = days.map((_, i) => i + 1 + "일차");
  const dayPicker = (
    <ChipBar
      options={dates}
      value={dates[safeDay]}
      select={(x) => changeDay(dates.indexOf(x))}
    />
  );

  const tripCard = (x) => {
    const active = x === t;
    const xSpent = total(x);
    return (
      <TossPressable
        key={x.id}
        onPress={() => select(x)}
        scaleTo={0.98}
        hoverBg="#F9FBFD"
        style={{
          backgroundColor: theme.surface,
          borderRadius: 20,
          padding: 18,
          borderWidth: 2,
          borderColor: active ? theme.green : "transparent",
          gap: 10,
          ...cardShadow,
        }}
      >
        <View style={space}>
          <View style={{ ...row, flex: 1 }}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 18,
                fontWeight: "800",
                color: theme.ink,
                letterSpacing: -0.3,
              }}
            >
              {x.name}
            </Text>
            <Badge label={x.basic.status} tone={statusTone(x.basic.status)} />
          </View>
          {active ? (
            <Icon name="check-circle" color={theme.green} size={20} />
          ) : (
            <Icon name="chevron-right" color="#B0B8C1" size={18} />
          )}
        </View>
        <Text style={{ fontSize: 13, fontWeight: "500", color: theme.inkSub }}>
          {[
            x.province,
            duration(x),
            x.basic.travelDate || "날짜 미정",
            x.basic.people + "명",
          ].join("  ·  ")}
        </Text>
        {xSpent > 0 && (
          <Text style={{ fontSize: 13, fontWeight: "700", color: theme.green }}>
            지출 {money(xSpent)}
          </Text>
        )}
      </TossPressable>
    );
  };

  const colorMap = [
    "서울",
    "부산",
    "대구",
    "인천",
    "광주",
    "대전",
    "울산",
    "세종",
    "경기",
    "강원",
    "충북",
    "충남",
    "전북",
    "전남",
    "경북",
    "경남",
    "제주",
  ];
  const finished = all.filter((x) => x.basic.status === "여행 완료");
  const dday =
    delta === null
      ? "날짜 미정"
      : delta === 0
        ? "D-DAY"
        : delta > 0
          ? "D-" + delta
          : -delta < days.length
            ? 1 - delta + "일차"
            : b.travelDate;
  const subtitle = [
    b.departure && b.departure + " 출발",
    duration(t),
    b.people + "명",
  ]
    .filter(Boolean)
    .join(" · ");

  const list =
    mode === "일정"
      ? items
      : mode === "준비물"
        ? t.checklist
        : t.candidates.places;

  const budgetRatio = +b.budget ? spent / +b.budget : 0;
  const daySpent = expenses.reduce((s, x) => s + Number(x.amount), 0);

  const homeContent = (
    <>
      <SegmentedControl
        options={["일정", "장소", "준비물", "기록"]}
        value={mode}
        onChange={M}
        style={{ marginBottom: 18 }}
      />

      <FadeSlideView triggerKey={mode + "-" + safeDay}>
        {mode === "기록" ? (
          <View style={{ gap: 14 }}>
            <SectionHeader
              action="편집"
              onPress={() =>
                open(
                  "여행 기록",
                  [["notes", "여행 이야기", "multi"]],
                  { notes: t.notes },
                  (v) => {
                    patch(v);
                  },
                )
              }
            >
              여행 이야기
            </SectionHeader>
            <View
              style={{
                backgroundColor: theme.surfaceTint,
                borderRadius: 18,
                padding: 18,
              }}
            >
              <Text
                style={{
                  ...txt(15, "500", t.notes ? theme.ink : theme.gray),
                  lineHeight: 25,
                }}
              >
                {t.notes || "오늘 기억하고 싶은 순간을 적어 보세요."}
              </Text>
            </View>
          </View>
        ) : (
          <>
            <View style={{ ...space, marginBottom: 14 }}>
              <View style={{ flex: 1, marginRight: 8 }}>
                {mode === "일정" ? (
                  dayPicker
                ) : (
                  <View style={{ gap: 6 }}>
                    <Text style={bold}>
                      {mode === "준비물"
                        ? list.filter((x) => x.checked).length +
                          " / " +
                          list.length +
                          "개 준비 완료"
                        : "저장한 장소 " + list.length + "곳"}
                    </Text>
                    {mode === "준비물" && list.length > 0 && (
                      <ProgressBar
                        ratio={
                          list.filter((x) => x.checked).length / list.length
                        }
                        height={6}
                      />
                    )}
                  </View>
                )}
              </View>
              <TossButton
                small
                title="추가"
                icon="plus"
                onPress={() => entry(mode)}
              />
            </View>

            {list.length === 0 && (
              <View
                style={{
                  backgroundColor: theme.surfaceTint,
                  borderRadius: 18,
                  padding: 24,
                  alignItems: "center",
                }}
              >
                <Text style={muted}>
                  아직 등록한{" "}
                  {mode === "일정"
                    ? "일정이"
                    : mode === "장소"
                      ? "장소가"
                      : "준비물이"}{" "}
                  없어요.
                </Text>
              </View>
            )}

            {mode === "일정"
              ? items.map((x, i) => {
                  const hasPin = !!locationOf(t, x);
                  const isFocused = focus?.id === x.id;
                  return (
                    <View
                      key={x.id}
                      style={{ flexDirection: "row", gap: 10, marginBottom: 4 }}
                    >
                      <View
                        style={{
                          alignItems: "center",
                          width: 44,
                          paddingTop: 14,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: "700",
                            color: theme.inkSub,
                          }}
                        >
                          {x.time || "미정"}
                        </Text>
                        <View
                          style={{
                            width: 22,
                            height: 22,
                            borderRadius: 999,
                            backgroundColor: x.completed
                              ? "#D1D6DB"
                              : tint(safeDay),
                            alignItems: "center",
                            justifyContent: "center",
                            marginTop: 6,
                          }}
                        >
                          <Text
                            style={{
                              color: "white",
                              fontSize: 11,
                              fontWeight: "800",
                            }}
                          >
                            {i + 1}
                          </Text>
                        </View>
                        {i < items.length - 1 && (
                          <View
                            style={{
                              flex: 1,
                              width: 2,
                              backgroundColor: theme.line,
                              marginTop: 4,
                              minHeight: 16,
                            }}
                          />
                        )}
                      </View>

                      <TossPressable
                        onPress={() => entry("일정", x)}
                        scaleTo={0.985}
                        hoverBg="#F5F7F9"
                        style={{
                          flex: 1,
                          backgroundColor: isFocused
                            ? theme.greenSoft
                            : theme.surfaceTint,
                          borderRadius: 18,
                          padding: 14,
                          marginBottom: 8,
                          borderWidth: 1.5,
                          borderColor: isFocused
                            ? theme.green
                            : "transparent",
                          gap: 6,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "flex-start",
                            justifyContent: "space-between",
                            gap: 8,
                          }}
                        >
                          <View style={{ flex: 1, gap: 4 }}>
                            <Text
                              style={{
                                fontSize: 15,
                                fontWeight: "700",
                                color: x.completed ? theme.gray : theme.ink,
                                textDecorationLine: x.completed
                                  ? "line-through"
                                  : "none",
                              }}
                            >
                              {x.place}
                            </Text>
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: "600",
                                color: hasPin ? theme.green : theme.warn,
                              }}
                            >
                              {[
                                x.type,
                                x.duration,
                                !hasPin && "위치 미지정",
                              ]
                                .filter(Boolean)
                                .join(" · ")}
                            </Text>
                          </View>

                          <View style={{ flexDirection: "row", gap: 6 }}>
                            <TossPressable
                              hitSlop={6}
                              scaleTo={0.88}
                              accessibilityLabel="일정 완료 전환"
                              onPress={() =>
                                patch({
                                  days: days.map((d, j) =>
                                    j === safeDay
                                      ? {
                                          ...d,
                                          items: items.map((y) =>
                                            y === x
                                              ? {
                                                  ...y,
                                                  completed: !y.completed,
                                                }
                                              : y,
                                          ),
                                        }
                                      : d,
                                  ),
                                })
                              }
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 999,
                                backgroundColor: x.completed
                                  ? theme.green
                                  : theme.surface,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Icon
                                name="check"
                                size={15}
                                color={x.completed ? "white" : "#B0B8C1"}
                              />
                            </TossPressable>

                            <TossPressable
                              scaleTo={0.88}
                              hoverBg={theme.greenSoftHover}
                              accessibilityLabel={
                                x.place +
                                " " +
                                (hasPin ? "지도에서 보기" : "네이버 지도 검색")
                              }
                              onPress={() =>
                                hasPin
                                  ? focusOn({ id: x.id })
                                  : Linking.openURL(
                                      "https://map.naver.com/p/search/" +
                                        encodeURIComponent(
                                          x.address ||
                                            (x.place.startsWith("전주 ")
                                              ? "전주"
                                              : t.name + " " + x.place),
                                        ),
                                    )
                              }
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: 999,
                                backgroundColor: theme.greenSoft,
                                alignItems: "center",
                                justifyContent: "center",
                              }}
                            >
                              <Icon
                                name={hasPin ? "map-pin" : "external-link"}
                                size={15}
                                color={theme.green}
                              />
                            </TossPressable>
                          </View>
                        </View>

                        {!!x.memo && (
                          <Text
                            style={{
                              fontSize: 13,
                              color: theme.inkSub,
                              lineHeight: 19,
                            }}
                          >
                            {x.memo}
                          </Text>
                        )}
                      </TossPressable>
                    </View>
                  );
                })
              : list.map((x, idx) => (
                  <ListRow
                    key={x.id}
                    title={x.text || x.name}
                    sub={x.memo || x.address}
                    onPress={() => entry(mode, x)}
                    check={x.checked}
                    last={idx === list.length - 1}
                    toggle={
                      mode === "준비물"
                        ? () =>
                            patch({
                              checklist: list.map((y) =>
                                y === x ? { ...y, checked: !y.checked } : y,
                              ),
                            })
                        : null
                    }
                  />
                ))}

            {mode === "장소" &&
              ["restaurants", "cafes", "lodgings"].map((k, i) =>
                t.candidates[k]?.length ? (
                  <View key={k} style={{ marginTop: 22 }}>
                    <SectionHeader>{["맛집", "카페", "숙소"][i]}</SectionHeader>
                    <View
                      style={{
                        backgroundColor: theme.surfaceTint,
                        borderRadius: 16,
                        padding: 14,
                        gap: 8,
                      }}
                    >
                      {t.candidates[k].map((x) => (
                        <Text
                          key={x.id}
                          style={{
                            fontSize: 14,
                            fontWeight: "600",
                            color: theme.ink,
                          }}
                        >
                          {x.name}{" "}
                          <Text style={{ color: theme.gray, fontWeight: "500" }}>
                            {x.address}
                          </Text>
                        </Text>
                      ))}
                    </View>
                  </View>
                ) : null,
              )}
          </>
        )}
      </FadeSlideView>
    </>
  );

  const nonHomeContent = (
    <ScrollView
      ref={scroll}
      style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{
        padding: isDesktop ? 28 : 16,
        paddingBottom: 60,
        width: "100%",
        maxWidth: 1080,
        alignSelf: "center",
      }}
      showsVerticalScrollIndicator={false}
    >
      <FadeSlideView triggerKey={"page-" + page}>
        {page === 1 && (
          <Explore trip={t} all={all}>
            <View
              style={{
                flexDirection: isDesktop ? "row" : "column",
                gap: 18,
                alignItems: isDesktop ? "flex-start" : "stretch",
              }}
            >
              <Card style={{ flex: isDesktop ? 1 : undefined, gap: 12 }}>
                <SectionHeader sub="여행을 마친 지역은 연두색으로 표시돼요.">
                  어디로 떠날까요?
                </SectionHeader>
                <Svg viewBox={maps.country.viewBox} height={300} width="100%">
                  {maps.country.paths.map((p, i) => (
                    <Path
                      key={p.id}
                      d={p.d}
                      stroke={theme.surface}
                      strokeWidth={3}
                      fill={
                        region === colorMap[i]
                          ? theme.green
                          : finished.some((x) => x.province === colorMap[i])
                            ? "#A7C965"
                            : "#D6E7DF"
                      }
                      onPress={() => R(colorMap[i])}
                    />
                  ))}
                </Svg>
                <ChipBar
                  options={areas.slice(0, -1)}
                  value={region}
                  select={R}
                  wrap
                />
              </Card>

              <View style={{ flex: isDesktop ? 1.15 : undefined, gap: 18 }}>
                <Card style={{ gap: 12 }}>
                  <SectionHeader
                    action="여행 추가"
                    onPress={() => trip(false, "", region)}
                  >
                    {region} 여행
                  </SectionHeader>
                  {all.filter((x) => x.province === region).length === 0 ? (
                    <Text style={{ ...muted, paddingVertical: 12 }}>
                      아직 {region} 지역 여행이 없어요.
                    </Text>
                  ) : (
                    <View style={{ gap: 10 }}>
                      {all.filter((x) => x.province === region).map(tripCard)}
                    </View>
                  )}
                </Card>

                {!!MUNICIPALITIES[region] && (
                  <Card style={{ gap: 12 }}>
                    <SectionHeader>시·군으로 새 여행 만들기</SectionHeader>
                    <ChipBar
                      options={MUNICIPALITIES[region]}
                      select={(x) => trip(false, x.slice(0, -1), region)}
                      wrap
                    />
                  </Card>
                )}
              </View>
            </View>
          </Explore>
        )}

        {page === 2 && (
          <View style={{ gap: 16 }}>
            <SectionHeader
              sub={`총 ${all.length}개의 여행이 저장되어 있어요.`}
              action="새 여행"
              onPress={() => trip()}
            >
              내 여행
            </SectionHeader>
            <View
              style={{
                flexDirection: isDesktop ? "row" : "column",
                flexWrap: isDesktop ? "wrap" : "nowrap",
                gap: 14,
              }}
            >
              {all.map((x) => (
                <View
                  key={x.id}
                  style={
                    isDesktop
                      ? { width: "48.8%" }
                      : { width: "100%" }
                  }
                >
                  {tripCard(x)}
                </View>
              ))}
            </View>
          </View>
        )}

        {page === 3 && (
          <View style={{ gap: 18 }}>
            <SectionHeader
              sub={`${b.people}명 기준 · ${duration(t)}`}
              action="예산 수정"
              onPress={() => trip(true)}
            >
              {t.name} 가계부
            </SectionHeader>

            <View
              style={{
                flexDirection: isDesktop ? "row" : "column",
                gap: 18,
                alignItems: isDesktop ? "flex-start" : "stretch",
              }}
            >
              <View style={{ flex: isDesktop ? 1 : undefined, gap: 14 }}>
                <View
                  style={{
                    backgroundColor: theme.green,
                    padding: 24,
                    borderRadius: 24,
                    gap: 12,
                    ...cardShadow,
                  }}
                >
                  <View style={space}>
                    <Text style={txt(14, "600", "#BFE3D5")}>총 지출</Text>
                    <Badge
                      label={
                        +b.budget
                          ? spent > b.budget
                            ? money(spent - b.budget) + " 초과"
                            : money(b.budget - spent) + " 남음"
                          : "예산 미정"
                      }
                      tone={
                        +b.budget && spent > b.budget ? "danger" : "green"
                      }
                    />
                  </View>
                  <Text
                    style={{
                      fontSize: 34,
                      fontWeight: "800",
                      color: "#FFFFFF",
                      letterSpacing: -0.8,
                    }}
                  >
                    {money(spent)}
                  </Text>

                  {+b.budget > 0 && (
                    <View style={{ gap: 6, marginTop: 4 }}>
                      <ProgressBar
                        ratio={budgetRatio}
                        color={spent > b.budget ? "#FF9C91" : "#9CE6C8"}
                        trackColor="rgba(255,255,255,0.22)"
                        height={8}
                      />
                      <View style={space}>
                        <Text style={txt(12, "600", "#BFE3D5")}>
                          예산 {money(b.budget)}
                        </Text>
                        <Text style={txt(12, "700", "#FFFFFF")}>
                          {Math.round(budgetRatio * 100)}% 사용
                        </Text>
                      </View>
                    </View>
                  )}

                  <View
                    style={{
                      marginTop: 6,
                      paddingTop: 14,
                      borderTopWidth: 1,
                      borderColor: "rgba(255,255,255,0.16)",
                      ...space,
                    }}
                  >
                    <Text style={txt(13, "500", "#D5EFE5")}>1인당 지출</Text>
                    <Text style={txt(15, "700", "#FFFFFF")}>
                      {money(Math.round(spent / b.people))}
                    </Text>
                  </View>
                </View>

                <Card style={{ gap: 10 }}>
                  <Text style={txt(14, "700", theme.inkSub)}>일차 선택</Text>
                  {dayPicker}
                </Card>
              </View>

              <Card style={{ flex: isDesktop ? 1.25 : undefined, gap: 6 }}>
                <SectionHeader
                  sub={`${safeDay + 1}일차 지출 내역 (${expenses.length}건)`}
                  action="지출 추가"
                  onPress={() => entry("지출")}
                >
                  {money(daySpent)}
                </SectionHeader>
                {expenses.length === 0 ? (
                  <Text style={{ ...muted, paddingVertical: 20 }}>
                    {safeDay + 1}일차에 기록된 지출이 없어요.
                  </Text>
                ) : (
                  expenses.map((x, idx) => (
                    <ListRow
                      key={x.id}
                      title={x.title}
                      sub={[x.category, x.memo].filter(Boolean).join(" · ")}
                      right={
                        <Text style={txt(16, "800", theme.ink)}>
                          {money(x.amount)}
                        </Text>
                      }
                      onPress={() => entry("지출", x)}
                      last={idx === expenses.length - 1}
                    />
                  ))
                )}
              </Card>
            </View>
          </View>
        )}

        {page === 4 && (
          <View
            style={{
              flexDirection: isDesktop ? "row" : "column",
              gap: 18,
              alignItems: isDesktop ? "flex-start" : "stretch",
            }}
          >
            <View style={{ flex: isDesktop ? 1.15 : undefined, gap: 18 }}>
              <Card style={{ gap: 12 }}>
                <SectionHeader>나의 여행 기록</SectionHeader>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: theme.greenSoft,
                      borderRadius: 16,
                      padding: 16,
                      gap: 4,
                    }}
                  >
                    <Text style={txt(12, "600", theme.green)}>완료한 여행</Text>
                    <Text style={txt(24, "800", theme.green)}>
                      {finished.length}회
                    </Text>
                  </View>
                  <View
                    style={{
                      flex: 1,
                      backgroundColor: theme.surfaceTint,
                      borderRadius: 16,
                      padding: 16,
                      gap: 4,
                    }}
                  >
                    <Text style={txt(12, "600", theme.gray)}>누적 일정</Text>
                    <Text style={txt(24, "800", theme.ink)}>
                      {finished.reduce((n, x) => n + x.days.length, 0)}일
                    </Text>
                  </View>
                </View>
                <Text style={{ ...muted, color: theme.inkSub, marginTop: 2 }}>
                  완료한 여행에서 총{" "}
                  <Text style={{ fontWeight: "700", color: theme.ink }}>
                    {money(finished.reduce((n, x) => n + total(x), 0))}
                  </Text>{" "}
                  썼어요.
                </Text>
                {finished.length > 0 && (
                  <View style={{ gap: 10, marginTop: 6 }}>
                    {finished.map(tripCard)}
                  </View>
                )}
              </Card>
            </View>

            <Card style={{ flex: isDesktop ? 1 : undefined, gap: 14 }}>
              <SectionHeader>기존 여행 가져오기</SectionHeader>
              <Text
                style={{
                  ...muted,
                  color: theme.inkSub,
                  lineHeight: 22,
                }}
              >
                예전 앱의 Firestore에서 여행을 한 번씩 복사해요. 같은 이름의 기본
                코스는 따로 남아요. 이후 변경 내용은 이 기기에만 저장돼요.
              </Text>
              <TossButton
                title={busy ? "읽는 중…" : "Firestore에서 가져오기"}
                icon="download"
                solid
                disabled={busy}
                onPress={busy ? undefined : download}
              />
            </Card>
          </View>
        )}
      </FadeSlideView>
    </ScrollView>
  );

  const desktopSidebar = (
    <View
      style={{
        width: 244,
        backgroundColor: theme.surface,
        borderRightWidth: 1,
        borderColor: theme.line,
        padding: 18,
        justifyContent: "space-between",
      }}
    >
      <View style={{ gap: 20 }}>
        <View style={{ paddingHorizontal: 6, paddingTop: 4, gap: 4 }}>
          <View style={row}>
            <View
              style={{
                width: 34,
                height: 34,
                borderRadius: 12,
                backgroundColor: theme.greenSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="wind" size={19} color={theme.green} />
            </View>
            <Text
              style={{
                fontSize: 21,
                fontWeight: "900",
                color: theme.green,
                letterSpacing: -0.5,
              }}
            >
              소요
            </Text>
          </View>
          <Text style={{ fontSize: 12, color: theme.gray, paddingLeft: 2 }}>
            국내 소도시 여행 플래너
          </Text>
        </View>

        <TossPressable
          onPress={() => P(2)}
          hoverBg="#EFF4F1"
          style={{
            backgroundColor: theme.surfaceTint,
            borderRadius: 16,
            padding: 14,
            gap: 6,
            borderWidth: 1,
            borderColor: theme.line,
          }}
        >
          <View style={space}>
            <Text style={txt(11, "700", theme.gray)}>현재 여행</Text>
            <Badge label={dday} tone="green" />
          </View>
          <View style={space}>
            <Text
              numberOfLines={1}
              style={{
                fontSize: 16,
                fontWeight: "800",
                color: theme.ink,
                flex: 1,
              }}
            >
              {t.name}
            </Text>
            <Icon name="chevron-right" size={16} color={theme.gray} />
          </View>
          <Text numberOfLines={1} style={txt(12, "500", theme.inkSub)}>
            {t.province} · {duration(t)}
          </Text>
        </TossPressable>

        <View style={{ gap: 4 }}>
          {labels.map((x, i) => {
            const active = page === i;
            return (
              <TossPressable
                key={x}
                onPress={() => P(i)}
                hoverBg={active ? theme.greenSoft : theme.bg}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingHorizontal: 14,
                  paddingVertical: 12,
                  borderRadius: 14,
                  backgroundColor: active ? theme.greenSoft : "transparent",
                }}
              >
                <Icon
                  name={icons[i]}
                  size={19}
                  color={active ? theme.green : theme.gray}
                />
                <Text
                  style={{
                    fontSize: 15,
                    fontWeight: active ? "700" : "600",
                    color: active ? theme.green : theme.inkSub,
                  }}
                >
                  {x}
                </Text>
              </TossPressable>
            );
          })}
        </View>
      </View>

      <View style={{ gap: 12 }}>
        {+b.budget > 0 && (
          <View
            style={{
              backgroundColor: theme.surfaceTint,
              borderRadius: 14,
              padding: 12,
              gap: 6,
            }}
          >
            <View style={space}>
              <Text style={txt(12, "600", theme.gray)}>예산 사용</Text>
              <Text style={txt(12, "700", theme.ink)}>
                {Math.round(budgetRatio * 100)}%
              </Text>
            </View>
            <ProgressBar
              ratio={budgetRatio}
              color={spent > b.budget ? theme.danger : theme.green}
              height={6}
            />
          </View>
        )}
        <TossButton
          title="새 여행 만들기"
          icon="plus"
          solid
          onPress={() => trip()}
        />
      </View>
    </View>
  );

  return (
    <View
      style={{
        flex: 1,
        flexDirection: isDesktop ? "row" : "column",
        backgroundColor: theme.bg,
      }}
    >
      <StatusBar style="dark" />

      {isDesktop ? (
        desktopSidebar
      ) : (
        <View
          style={{
            ...space,
            paddingHorizontal: 18,
            height: 58,
            backgroundColor: theme.surface,
            borderBottomWidth: 1,
            borderColor: theme.line,
          }}
        >
          <View style={row}>
            <Icon name="wind" size={22} color={theme.green} />
            <Text style={txt(20, "900", theme.green)}>소요</Text>
          </View>
          <View style={{ ...row, flexShrink: 1 }}>
            <TossPressable
              onPress={() => P(2)}
              hoverBg={theme.bg}
              style={{
                ...row,
                gap: 5,
                flexShrink: 1,
                backgroundColor: theme.bg,
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: 999,
              }}
            >
              <Text
                numberOfLines={1}
                style={{ ...txt(14, "700", theme.ink), flexShrink: 1 }}
              >
                {t.name}
              </Text>
              <Icon name="chevron-down" size={15} color={theme.inkSub} />
            </TossPressable>
            <TossPressable
              accessibilityLabel="여행 추가"
              onPress={() => trip()}
              hoverBg={theme.greenDark}
              style={{
                width: 36,
                height: 36,
                borderRadius: 999,
                backgroundColor: theme.green,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="plus" color="white" size={18} />
            </TossPressable>
          </View>
        </View>
      )}

      <View style={{ flex: 1 }}>
        {!!notice && (
          <TossPressable
            onPress={() => N("")}
            style={{
              ...space,
              paddingHorizontal: 18,
              paddingVertical: 12,
              backgroundColor: theme.warnSoft,
            }}
          >
            <Text style={{ flex: 1, fontSize: 13, fontWeight: "600", color: theme.warn }}>
              {notice}
            </Text>
            <Icon name="x" size={16} color={theme.warn} />
          </TossPressable>
        )}

        {page === 0 ? (
          <MapHome
            key={t.id}
            trip={t}
            day={safeDay}
            changeDay={changeDay}
            focus={focus}
            reset={() => focusOn(null)}
            edit={() => trip(true)}
            subtitle={subtitle}
            dday={dday}
            scroll={scroll}
          >
            {homeContent}
          </MapHome>
        ) : (
          nonHomeContent
        )}
      </View>

      {!isDesktop && (
        <View
          style={{
            ...space,
            gap: 0,
            borderTopWidth: 1,
            borderColor: theme.line,
            backgroundColor: theme.surface,
            paddingBottom: 4,
          }}
        >
          {labels.map((x, i) => {
            const active = page === i;
            return (
              <TossPressable
                key={x}
                onPress={() => P(i)}
                scaleTo={0.92}
                style={{
                  flex: 1,
                  alignItems: "center",
                  gap: 4,
                  paddingVertical: 10,
                }}
              >
                <Icon
                  name={icons[i]}
                  size={21}
                  color={active ? theme.green : "#9BA3AD"}
                />
                <Text
                  style={txt(
                    11,
                    active ? "700" : "600",
                    active ? theme.green : theme.gray,
                  )}
                >
                  {x}
                </Text>
              </TossPressable>
            );
          })}
        </View>
      )}

      <AnimatedFormModal
        visible={!!form}
        isDesktop={isDesktop}
        onClose={() => F(null)}
      >
        {form && (
          <>
            <View style={{ ...space, marginBottom: 6 }}>
              <Text
                style={{
                  fontSize: 21,
                  fontWeight: "800",
                  color: theme.ink,
                  letterSpacing: -0.4,
                }}
              >
                {form.title}
              </Text>
              <TossPressable
                hitSlop={10}
                onPress={() => F(null)}
                hoverBg={theme.bg}
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 999,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon name="x" size={20} color={theme.inkSub} />
              </TossPressable>
            </View>

            <ScrollView
              keyboardShouldPersistTaps="handled"
              style={{ flexShrink: 1 }}
              contentContainerStyle={{ paddingBottom: 18 }}
              showsVerticalScrollIndicator={false}
            >
              {form.fields.map(([k, title, type]) => {
                const change = (v) =>
                  F({ ...form, values: { ...form.values, [k]: v } });
                return (
                  <View key={k} style={{ marginTop: 16, gap: 8 }}>
                    <Text style={txt(13, "600", theme.inkSub)}>{title}</Text>
                    {type === "pin" ? (
                      <View style={{ gap: 8 }}>
                        <View
                          style={{
                            height: 235,
                            borderRadius: 16,
                            overflow: "hidden",
                            borderWidth: 1,
                            borderColor: theme.line,
                          }}
                        >
                          <RouteMap
                            initialPin={locationOf(t, form.initial)}
                            center={
                              locationOf(t, form.initial) ||
                              centers[t.name] ||
                              centers[t.province] || [36.3, 127.8]
                            }
                            zoom={
                              locationOf(t, form.initial)
                                ? 15
                                : centers[t.name]
                                  ? 12
                                  : 8
                            }
                            tint={tint(safeDay)}
                            onPick={change}
                          />
                        </View>
                        <View style={space}>
                          <Text style={muted}>
                            {locationOf(t, form.values)
                              ?.map((v) => v.toFixed(5))
                              .join(", ") || "위치 미지정"}
                          </Text>
                          <TossButton
                            small
                            title="위치 지우기"
                            onPress={() =>
                              F({
                                ...form,
                                initial: { ...form.initial, position: null },
                                values: { ...form.values, position: null },
                              })
                            }
                          />
                        </View>
                      </View>
                    ) : Array.isArray(type) ? (
                      <ChipBar
                        options={type}
                        value={form.values[k]}
                        select={change}
                        wrap
                      />
                    ) : (
                      <TextInput
                        accessibilityLabel={title}
                        value={String(form.values[k] ?? "")}
                        onChangeText={change}
                        multiline={type === "multi"}
                        keyboardType={
                          type === "number" ? "number-pad" : "default"
                        }
                        style={{
                          ...txt(15, "500", theme.ink),
                          borderRadius: 14,
                          backgroundColor: theme.inputBg,
                          paddingHorizontal: 14,
                          paddingVertical: 13,
                          minHeight: type === "multi" ? 105 : 48,
                        }}
                      />
                    )}
                  </View>
                );
              })}
            </ScrollView>

            {!!err && (
              <Text
                style={{
                  color: theme.danger,
                  fontSize: 13,
                  fontWeight: "600",
                  paddingVertical: 10,
                }}
              >
                {err}
              </Text>
            )}

            <View style={{ ...row, marginTop: 10 }}>
              {!!form.remove && (
                <TossButton
                  danger
                  title="삭제"
                  onPress={() => open("정말 삭제할까요?", [], {}, form.remove)}
                />
              )}
              <View style={{ flex: 1 }}>
                <TossButton
                  solid
                  danger={!form.fields.length}
                  title={form.fields.length ? "저장" : "삭제 확인"}
                  onPress={() => {
                    const msg = form.save(form.values);
                    if (msg) E(msg);
                    else F(null);
                  }}
                />
              </View>
            </View>
          </>
        )}
      </AnimatedFormModal>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: theme.bg }}>
        <Planner />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
