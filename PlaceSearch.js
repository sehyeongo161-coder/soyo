import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  ScrollView,
  Platform,
  Linking,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { theme, outline, TossButton, TossPressable, useWebKeyboardInsets, Field, AppIcon as Icon } from "./ui";
import { PageIn, Sheet, TabIndicator, TIME, webTransition, useTabSpots } from "./motion";
import { CategoryBadge } from "./CategoryIcon";
const { placeSearchProvider, placeSearchPath, savedPlaces } = require("./model");
const { searchContext, localQuery, nearFirst } = require("./placePriority");

const SAVED_CATEGORY_ORDER = ["관광", "식사", "카페", "간식", "술집", "산책", "집", "숙소", "편의점", "쇼핑", "교통", "이동", "기타"];

const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
};
const caption = { fontSize: 13, color: theme.inkSub, lineHeight: 20 };

// 검색 서버 주소와 요청 옵션. 장소 사진도 함께 쓴다.
export function searchApiBase() {
  const base =
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    /^https?:$/.test(window.location.protocol)
      ? process.env.EXPO_PUBLIC_WEB_SEARCH_API_URL || window.location.origin
      : process.env.EXPO_PUBLIC_SEARCH_API_URL;
  return base?.replace(/\/$/, "");
}
export function searchApiHeaders() {
  return Platform.OS === "web" ? {} : { headers: { "X-Soyo-Client": "native" } };
}

export default function PlaceSearch({
  visible,
  swap,
  close,
  trip,
  day,
  viewport,
  manual,
  onUsePlace,
  initialQuery,
  mode = "add",
}) {
  const provider = placeSearchProvider(trip);
  const isGoogle = provider === "google";
  const providerLabel = isGoogle ? "Google 지도" : "네이버";
  const input = useRef(null);
  const [query, Q] = useState(initialQuery ?? "");
  const [priority] = useState(() => searchContext(trip, day, viewport));
  const [local, setLocal] = useState(true);
  const priorityLabel = isGoogle ? priority.label : priority.area;
  const broadLabel = isGoogle ? "전체 검색" : "전국 검색";
  const [loading, B] = useState(false);
  const { top: keyboardTop, bottom: keyboardBottom } = useWebKeyboardInsets(visible);
  const { width, height } = useWindowDimensions();
  const mobile = width < 620;
  const compact = mobile && (keyboardTop + keyboardBottom > 0 || height < 500);
  const [result, R] = useState(null);
  const [resultSeq, setResultSeq] = useState(0);
  const [error, E] = useState("");
  const [errorUrl, setErrorUrl] = useState("");
  const expense = mode === "expense";
  // 일정을 넣을 때는 저장해 둔 장소부터 고른다. 저장한 장소가 없으면 바로 검색한다.
  const [tab, T] = useState(() => expense ? "일정" : mode === "add" && !initialQuery && savedPlaces(trip).length ? "저장한 장소" : "검색");
  const [tabSpots, measureTab] = useTabSpots();
  const [savedQuery, setSavedQuery] = useState("");
  const [savedCategory, setSavedCategory] = useState("전체");
  const request = useRef(null);
  const generation = useRef(0);

  useEffect(() => () => request.current?.abort(), []);

  const activeTabSpot = tabSpots[tab];

  const saved = savedPlaces(trip);

  function edit(value) {
    request.current?.abort();
    generation.current++;
    Q(value);
    B(false);
    R(null);
    E("");
    setErrorUrl("");
  }

  async function search(useLocal = local) {
    const text = query.trim();
    if (text.length < 2) {
      E("장소나 지역을 두 글자 이상 입력해 주세요.");
      setErrorUrl("");
      return;
    }
    const sequence = ++generation.current;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    B(true);
    R(null);
    E("");
    setErrorUrl("");
    const timeout = setTimeout(() => controller.abort(), 13000);
    try {
      const base = searchApiBase();
      if (!base) {
        E("여기서는 검색할 수 없어요. 장소를 직접 입력해 주세요.");
        return;
      }
      const preferred = useLocal && !isGoogle ? localQuery(text, priority.area) : text;
      const fetchPlaces = async (term, scoped) => {
        const response = await fetch(base + placeSearchPath(trip, term, scoped ? priority : { global: true }), {
          signal: controller.signal,
          ...searchApiHeaders(),
        });
        let data;
        try {
          data = await response.json();
        } catch {
          throw Error("검색 서버에 연결하지 못했어요. 직접 입력을 이용해 주세요.");
        }
        if (!response.ok) {
          if (sequence === generation.current && data.searchUrl)
            setErrorUrl(data.searchUrl);
          throw Error(data.message || "검색에 실패했어요. 다시 시도해 주세요.");
        }
        if (!Array.isArray(data.items))
          throw Error("검색 결과를 읽지 못했어요.");
        return data;
      };
      let data = await fetchPlaces(preferred, useLocal);
      if (sequence !== generation.current) return;
      const expanded = !data.items.length && (isGoogle ? useLocal && !!priorityLabel : preferred !== text);
      if (expanded) data = await fetchPlaces(text, false);
      if (sequence === generation.current) {
        // Google은 검색어에 직접 쓴 지명을 지도 중심보다 우선할 수 있도록 응답 순서를 유지한다.
        R({ ...data, expanded, items: useLocal && !isGoogle ? nearFirst(data.items, priority.center, text) : data.items });
        setResultSeq((n) => n + 1);
      }
    } catch (err) {
      if (sequence === generation.current)
        E(
          err.name === "AbortError"
            ? "검색이 지연되고 있어요. 다시 시도해 주세요."
            : err.message || "검색에 연결하지 못했어요.",
        );
    } finally {
      clearTimeout(timeout);
      if (sequence === generation.current) B(false);
    }
  }

  const schedule = tab === "일정" ? trip.days.flatMap((d, i) =>
    d.items.filter(x => x.place?.trim()).map(x => ({
      ...x, name: x.place, dayIndex: i,
      category: [`${i + 1}일차`, x.time, x.type].filter(Boolean).join(" · "),
    }))
  ).sort((a, b) => Number(b.dayIndex === day) - Number(a.dayIndex === day)) : [];
  const savedMatches = nearFirst((tab === "일정" ? schedule : saved).filter((x) => {
    const q = savedQuery.trim().toLocaleLowerCase();
    if (!q) return true;
    return [x.name, x.type, x.address, x.memo].filter(Boolean).join(" ").toLocaleLowerCase().includes(q);
  }), priority.center, savedQuery);
  const savedCategoryGroups = (() => {
    const map = new Map();
    for (const x of savedMatches) {
      const cat = x.type || "기타";
      if (!map.has(cat)) map.set(cat, []);
      map.get(cat).push(x);
    }
    const ordered = [];
    for (const cat of SAVED_CATEGORY_ORDER) {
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
  const activeSavedCategory =
    savedCategory === "전체" || savedCategoryGroups.some((g) => g.category === savedCategory)
      ? savedCategory
      : "전체";
  const visibleSavedGroups =
    activeSavedCategory === "전체"
      ? savedCategoryGroups
      : savedCategoryGroups.filter((g) => g.category === activeSavedCategory);
  const items = tab === "검색" ? result?.items || [] : savedMatches;
  const isEdit = mode === "edit";
  const isSave = mode === "save";
  const showTabs = !isSave && (expense || saved.length > 0 || tab === "저장한 장소");
  const compactTabs = compact && showTabs;
  const manualButton = (!expense || (tab === "검색" && !!error)) && (
    <View style={{ borderTopWidth: 1, borderColor: theme.line, paddingTop: compact ? 6 : 13 }}>
      <TossButton title={expense ? "지출에 직접 입력" : "직접 입력"} icon="edit-2"
        onPress={() => manual((tab === "검색" ? query : savedQuery).trim())} />
    </View>
  );

  return (
    <Sheet
      handleTripBack
      visible={visible}
      swap={swap}
      onClose={close}
      onDismiss={close}
      dismissLabel="장소 검색창 닫기"
      bottom={mobile}
      keyboard={Platform.OS === "ios" ? "padding" : "height"}
      containerStyle={{ padding: mobile ? 0 : 16, paddingTop: mobile ? keyboardTop : 16, paddingBottom: mobile ? keyboardBottom : 16 }}
      panelStyle={{
        ...outline, backgroundColor: theme.surface,
        borderRadius: 18,
        width: "100%",
        maxWidth: 600,
        maxHeight: compact ? "100%" : "92%",
        padding: mobile ? 16 : 22,
        paddingBottom: compact ? 6 : mobile ? 16 : 22,
        gap: compact ? 6 : 12,
      }}
    >
          <View style={compactTabs ? { position: "absolute", top: 16, right: 10, zIndex: 1 } : row}>
            {!compactTabs && <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: "800",
                  color: theme.ink,
                  letterSpacing: -0.4,
                }}
              >
                {expense ? "지출 장소 선택" : isEdit ? "장소 변경" : isSave ? "장소 저장" : `${day + 1}일차 장소 추가`}
              </Text>
              {isEdit && <Text style={caption}>기존 메모는 유지됩니다.</Text>}
            </View>}
            <TossPressable
              accessibilityLabel="장소 검색 닫기"
              onPress={close}
              hoverBg={theme.bg}
              style={{
                width: 44,
                height: 44,
                borderRadius: 99,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="x" size={20} color={theme.inkSub} />
            </TossPressable>
          </View>

          {showTabs && (
            <View style={{ flexDirection: "row", gap: compactTabs ? 10 : 20, marginRight: compactTabs ? 42 : 0, borderBottomWidth: 1, borderColor: theme.line, position: "relative" }}>
              {activeTabSpot && (
                <TabIndicator
                  x={activeTabSpot.x}
                  width={activeTabSpot.width}
                  style={{ left: 0, bottom: -1, height: 2, backgroundColor: theme.greenDark }}
                />
              )}
              {(expense ? ["일정", "저장한 장소", "검색"] : ["저장한 장소", "검색"]).map((x) => {
                const active = tab === x;
                return (
                  <View
                    key={x}
                    {...measureTab(x)}
                  >
                    <TossPressable
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      scaleTo={0.97}
                      onPress={() => { if (expense && x !== tab) setSavedQuery(""); T(x); }}
                      style={{
                        minHeight: 44,
                        justifyContent: "center",
                        paddingVertical: 10,
                        borderBottomWidth: activeTabSpot ? 0 : 2,
                        borderColor: active ? theme.greenDark : "transparent",
                      }}
                    >
                      <Text
                        style={[
                          {
                            fontSize: 14,
                            fontWeight: "700",
                            color: active ? theme.greenDark : theme.gray,
                          },
                          webTransition("color", TIME.press),
                        ]}
                      >
                        {x}
                        {x === "저장한 장소" ? " (" + saved.length + ")" : ""}
                      </Text>
                    </TossPressable>
                  </View>
                );
              })}
            </View>
          )}

          <Field
            icon={tab === "검색" ? undefined : "search"}
            ref={input}
            accessibilityLabel="장소 검색어"
            clearLabel="장소 검색어 지우기"
            onClear={() => {
              if (tab === "검색") edit(""); else setSavedQuery("");
              input.current?.focus();
            }}
            placeholder={tab === "검색" ? providerLabel + "에서 장소 찾기" : "이름, 주소, 메모로 찾기"}
            value={tab === "검색" ? query : savedQuery}
            onChangeText={tab === "검색" ? edit : setSavedQuery}
            onSubmitEditing={tab === "검색" ? () => search() : undefined}
            returnKeyType="search"
            maxLength={100}
            autoCorrect={false}
            right={tab === "검색" ? (
              <TossPressable accessibilityLabel="장소 검색" disabled={loading} onPress={() => search()}
                style={{ width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: theme.greenDark, alignItems: "center", justifyContent: "center", opacity: loading ? 0.6 : 1 }}>
                  {loading ? <ActivityIndicator color="white" size="small" /> : <Icon name="search" size={19} color={theme.surface} />}
                </View>
              </TossPressable>
            ) : null}
          />

          <ScrollView
            key={tab}
            style={{ flexShrink: 1, minHeight: 0 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: compact ? 6 : 10, paddingBottom: 8 }}
          >
          {tab === "검색" && !!priorityLabel && (isGoogle || !query.trim() || localQuery(query.trim(), priority.area) !== query.trim()) && (
            <View style={{ ...row, flexWrap: "wrap", gap: 4 }}>
              <Text style={{ ...caption, flexShrink: 1 }}>
                {result?.expanded ? (isGoogle ? "결과가 없어 전체 지역에서 다시 찾았어요" : priority.area + " 결과가 없어 전국에서 찾았어요") :
                  local ? priorityLabel + " 우선 검색" : broadLabel}
              </Text>
              {!result?.expanded && <TossPressable disabled={loading} onPress={() => {
                setLocal(!local);
                if (result || (error && query.trim().length >= 2)) search(!local);
              }} style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 6 }}>
                <Text style={{ fontSize: 13, fontWeight: "700", color: theme.greenDark }}>
                  {local ? broadLabel : priorityLabel + " 우선"}
                </Text>
              </TossPressable>}
            </View>
          )}
          {tab === "검색" && !!error && (
            <PageIn trigger={error}>
              <View
                accessibilityRole="alert"
                style={{
                  backgroundColor: theme.warnSoft,
                  padding: 13,
                  borderRadius: 14,
                  gap: 8,
                }}
              >
                <Text style={{ ...caption, color: theme.warn }}>{error}</Text>
                {query.trim().length >= 2 && !!searchApiBase() && <TossButton small title="다시 시도" onPress={() => search()} />}
                {!!errorUrl && (
                  <TossPressable
                    accessibilityRole="link"
                    scaleTo={0.97}
                    hitSlop={6}
                    onPress={() => Linking.openURL(errorUrl)}
                    style={{ alignSelf: "flex-start" }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>
                      {isGoogle ? "Google 지도에서 직접 열기 ↗" : "네이버에서 직접 열기 ↗"}
                    </Text>
                  </TossPressable>
                )}
              </View>
            </PageIn>
          )}

          {tab === "저장한 장소" && savedCategoryGroups.length > 1 && (
            <ScrollView horizontal keyboardShouldPersistTaps="handled"
              style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={{ gap: 6, paddingBottom: 4 }}>
              <TossPressable
                accessibilityRole="button"
                accessibilityState={{ selected: activeSavedCategory === "전체" }}
                scaleTo={0.95}
                hoverBg={activeSavedCategory === "전체" ? theme.greenSoftHover : "#E8DAC0"}
                pressBg={activeSavedCategory === "전체" ? theme.greenSoftHover : "#E0D0B2"}
                onPress={() => setSavedCategory("전체")}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 5,
                  minHeight: 34,
                  paddingHorizontal: 12,
                  paddingVertical: 6,
                  borderRadius: 99,
                  backgroundColor: activeSavedCategory === "전체" ? theme.greenSoft : theme.inputBg,
                }}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: "700",
                    color: activeSavedCategory === "전체" ? theme.greenDark : theme.inkSub,
                  }}
                >
                  전체 {savedMatches.length}
                </Text>
              </TossPressable>
              {savedCategoryGroups.map((g) => {
                const active = activeSavedCategory === g.category;
                return (
                  <TossPressable
                    key={g.category}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    scaleTo={0.95}
                    hoverBg={active ? theme.greenSoftHover : "#E8DAC0"}
                    pressBg={active ? theme.greenSoftHover : "#E0D0B2"}
                    onPress={() => setSavedCategory(active ? "전체" : g.category)}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 5,
                      minHeight: 34,
                      paddingLeft: 7,
                      paddingRight: 11,
                      paddingVertical: 5,
                      borderRadius: 99,
                      backgroundColor: active ? theme.greenSoft : theme.inputBg,
                    }}
                  >
                    <CategoryBadge type={g.category} size={20} radius={7} />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: "700",
                        color: active ? theme.greenDark : theme.inkSub,
                      }}
                    >
                      {g.category} {g.items.length}
                    </Text>
                  </TossPressable>
                );
              })}
            </ScrollView>
          )}
            {/* 입력 중(query/savedQuery)에는 trigger를 바꾸지 않아 키 입력 방해를 막는다. */}
            <PageIn trigger={tab === "검색" ? `search-${resultSeq}` : `saved-${activeSavedCategory}`} skipFirst style={{ gap: 2 }}>
            {tab === "검색" && result && (
              <View style={{ ...row, paddingBottom: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: "800", color: theme.greenDark }}>
                  {result.source === "GOOGLE"
                    ? "Google 지도 검색 결과"
                    : "NAVER 검색 결과"}
                </Text>
                <TossPressable
                  accessibilityRole="link"
                  scaleTo={0.97}
                  hitSlop={6}
                  onPress={() => Linking.openURL(result.searchUrl)}
                >
                  <Text style={{ ...caption, color: theme.greenDark, fontWeight: "600" }}>
                    {result.source === "GOOGLE"
                      ? "Google 지도에서 더 보기 ↗"
                      : "네이버에서 더 보기 ↗"}
                  </Text>
                </TossPressable>
              </View>
            )}

            {tab === "저장한 장소"
              ? visibleSavedGroups.map((group) => (
                  <View key={group.category} style={{ marginTop: compact ? 0 : 6, marginBottom: 8 }}>
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 8,
                        paddingVertical: 6,
                        paddingHorizontal: 2,
                      }}
                    >
                      <CategoryBadge type={group.category} size={24} radius={8} />
                      <Text style={{ fontSize: 13.5, fontWeight: "800", color: theme.ink }}>
                        {group.category}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: "700",
                          color: theme.gray,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {group.items.length}
                      </Text>
                    </View>
                    {group.items.map((x, i) => (
                      <View
                        key={(x.savedPlaceKey || x.id) + "-" + i}
                        style={{
                          borderBottomWidth: i === group.items.length - 1 ? 0 : 1,
                          borderColor: theme.line,
                          paddingVertical: compact ? 6 : 12,
                          gap: 6,
                        }}
                      >
                        <TossPressable
                          accessibilityLabel={x.name + " 선택"}
                          onPress={() => onUsePlace(x)}
                          hoverBg="#FFF6DB"
                          pressBg="#F9EED7"
                          scaleTo={0.98}
                          style={{
                            ...row,
                            alignItems: "center",
                            paddingHorizontal: 6,
                            marginHorizontal: -6,
                            borderRadius: 12,
                          }}
                        >
                          <View style={{ flex: 1, gap: 3 }}>
                            <Text style={{ fontSize: 15.5, fontWeight: "700", color: theme.ink }}>
                              {x.name || "이름 없는 장소"}
                            </Text>
                            {!!x.address && <Text numberOfLines={1} style={caption}>{x.address}</Text>}
                            {!expense && !x.position && (
                              <Text style={{ ...caption, color: theme.warn }}>
                                지도 위치 없음
                              </Text>
                            )}
                          </View>
                          <View
                            style={{
                              width: 38,
                              height: 38,
                              backgroundColor: theme.greenSoft,
                              borderRadius: 12,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Icon
                              name={isEdit || expense ? "check" : "plus"}
                              size={18}
                              color={theme.greenDark}
                            />
                          </View>
                        </TossPressable>
                        {!!x.link && (
                          <TossPressable
                            accessibilityRole="link"
                            scaleTo={0.97}
                            hitSlop={6}
                            onPress={() => Linking.openURL(x.link)}
                            style={{ alignSelf: "flex-start", paddingVertical: 2 }}
                          >
                            <Text style={{ ...caption, color: theme.gray }}>
                              {x.source === "google" ? "Google 지도에서 보기 ↗" : "업체 제공 링크 ↗"}
                            </Text>
                          </TossPressable>
                        )}
                      </View>
                    ))}
                  </View>
                ))
              : items.map((x, i) => (
              <View
                key={x.id + "-" + i}
                style={{
                  borderBottomWidth: i === items.length - 1 ? 0 : 1,
                  borderColor: theme.line,
                  paddingVertical: 14,
                  gap: 6,
                }}
              >
                <TossPressable
                  accessibilityLabel={x.name + " 선택"}
                  onPress={() => onUsePlace(x)}
                  hoverBg="#FFF6DB"
                  pressBg="#F9EED7"
                  scaleTo={0.98}
                  style={{
                    ...row,
                    alignItems: "center",
                    paddingHorizontal: 6,
                    marginHorizontal: -6,
                    borderRadius: 12,
                  }}
                >
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>
                      {x.name || "이름 없는 장소"}
                    </Text>
                    <Text style={{ ...caption, color: theme.greenDark, fontWeight: "600" }}>
                      {x.category || x.type}
                    </Text>
                    {!!x.address && <Text style={caption}>{x.address}</Text>}
                    {!expense && !x.position && (
                      <Text style={{ ...caption, color: theme.warn }}>
                        지도 위치 없음
                      </Text>
                    )}
                  </View>
                  <View
                    style={{
                      width: 40,
                      height: 40,
                      backgroundColor: theme.greenSoft,
                      borderRadius: 12,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon
                      name={isEdit || expense ? "check" : "plus"}
                      size={18}
                      color={theme.greenDark}
                    />
                  </View>
                </TossPressable>
                {!!x.link && (
                  <TossPressable
                    accessibilityRole="link"
                    scaleTo={0.97}
                    hitSlop={6}
                    onPress={() => Linking.openURL(x.link)}
                    style={{ alignSelf: "flex-start", paddingVertical: 2 }}
                  >
                    <Text style={{ ...caption, color: theme.gray }}>
                      {x.source === "google" ? "Google 지도에서 보기 ↗" : "업체 제공 링크 ↗"}
                    </Text>
                  </TossPressable>
                )}
              </View>
            ))}

            {items.length === 0 && (tab !== "검색" || (!!result && !loading && !error)) && (
              <View style={{ alignItems: "center", gap: 8, paddingVertical: 24 }}>
                <Text style={{ fontSize: 14, fontWeight: "700", color: theme.inkSub }}>
                  {tab === "일정" && !schedule.length ? "일정에 장소가 없어요. 저장한 장소나 검색에서 골라 보세요." :
                    tab === "저장한 장소" && !saved.length ? "아직 저장한 장소가 없어요" : "검색 결과가 없어요"}
                </Text>
                {tab === "저장한 장소" && saved.length > 0 && (
                  <TossButton small title="저장한 장소 모두 보기" onPress={() => { setSavedQuery(""); setSavedCategory("전체"); }} />
                )}
              </View>
            )}
            </PageIn>
            {compact && manualButton}
          </ScrollView>
          {!compact && manualButton}
    </Sheet>
  );
}
