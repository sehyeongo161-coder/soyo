import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Linking,
  ActivityIndicator,
} from "react-native";
import { theme, TossButton, TossPressable, useWebKeyboardInset, AppIcon as Icon } from "./ui";
import { CategoryBadge } from "./CategoryIcon";
const { placeSearchProvider, placeSearchPath, savedPlaces } = require("./model");

const SAVED_CATEGORY_ORDER = ["관광", "식사", "카페", "산책", "숙소", "쇼핑", "이동", "기타"];

const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 10,
};
const caption = { fontSize: 13, color: theme.inkSub, lineHeight: 20 };

export default function PlaceSearch({
  visible,
  close,
  trip,
  day,
  manual,
  onUsePlace,
  initialQuery,
  mode = "add",
}) {
  const provider = placeSearchProvider(trip);
  const isGoogle = provider === "google";
  const providerLabel = isGoogle ? "Google Maps" : "네이버";
  const [query, Q] = useState(initialQuery ?? "");
  const [loading, B] = useState(false);
  const webKeyboardInset = useWebKeyboardInset(visible);
  const [result, R] = useState(null);
  const [error, E] = useState("");
  const [errorUrl, setErrorUrl] = useState("");
  const [tab, T] = useState("검색");
  const [savedCategory, setSavedCategory] = useState("전체");
  const request = useRef(null);
  const generation = useRef(0);

  useEffect(() => () => request.current?.abort(), []);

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

  async function search() {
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
      const base =
        Platform.OS === "web" &&
        typeof window !== "undefined" &&
        /^https?:$/.test(window.location.protocol)
          ? process.env.EXPO_PUBLIC_WEB_SEARCH_API_URL || window.location.origin
          : process.env.EXPO_PUBLIC_SEARCH_API_URL;
      if (!base) {
        E("검색에 연결할 수 없는 환경이에요. 직접 입력을 이용해 주세요.");
        return;
      }
      const response = await fetch(
        base.replace(/\/$/, "") + placeSearchPath(trip, text),
        {
          signal: controller.signal,
          ...(Platform.OS === "web" ? {} : { headers: { "X-Soyo-Client": "native" } }),
        },
      );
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
      if (sequence === generation.current) R(data);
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

  const savedMatches = saved.filter((x) => {
    const q = query.trim().toLocaleLowerCase();
    if (!q) return true;
    return [x.name, x.type, x.address, x.memo].filter(Boolean).join(" ").toLocaleLowerCase().includes(q);
  });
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

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{
          flex: 1,
          backgroundColor: "rgba(17, 25, 23, 0.45)",
          justifyContent: "center",
          alignItems: "center",
          padding: 16,
          paddingBottom: 16 + webKeyboardInset,
        }}
      >
        <View
          style={{
            backgroundColor: "white",
            borderRadius: 24,
            width: "100%",
            maxWidth: 600,
            maxHeight: "92%",
            padding: 22,
            gap: 14,
          }}
        >
          <View style={row}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text
                style={{
                  fontSize: 22,
                  fontWeight: "800",
                  color: theme.ink,
                  letterSpacing: -0.4,
                }}
              >
                {isEdit ? "장소 다시 검색하기" : isSave ? "가고 싶은 장소 추가" : `${day + 1}일차 장소 추가`}
              </Text>
              <Text style={caption}>
                {isEdit
                  ? `${providerLabel}에서 장소를 고르면 주소를 함께 불러와요. 시간과 메모는 유지돼요.`
                  : isSave ? "날짜는 나중에 정하고 장소부터 모아 보세요." : `${providerLabel} 장소 검색으로 장소와 주소를 함께 찾아요.`}
              </Text>
            </View>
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

          <View style={{ flexDirection: "row", gap: 20, borderBottomWidth: 1, borderColor: theme.line }}>
            {(isSave ? ["검색"] : ["검색", "저장한 장소"]).map((x) => (
              <Pressable
                accessibilityRole="tab"
                accessibilityState={{ selected: tab === x }}
                key={x}
                onPress={() => T(x)}
                style={{
                  minHeight: 44,
                  justifyContent: "center",
                  paddingVertical: 10,
                  borderBottomWidth: 2,
                  borderColor: tab === x ? theme.greenDark : "transparent",
                }}
              >
                <Text
                  style={{
                    fontSize: 14,
                    fontWeight: "700",
                    color: tab === x ? theme.greenDark : theme.gray,
                  }}
                >
                  {x}
                  {x === "저장한 장소" ? " (" + saved.length + ")" : ""}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
            <TextInput
              accessibilityLabel="장소 검색어"
              placeholder={
                isGoogle
                  ? "예: 도쿄 타워, 시부야 스카이, 방콕 왓아룬"
                  : "예: 구례 카페, 사성암"
              }
              placeholderTextColor={theme.gray}
              value={query}
              onChangeText={edit}
              onSubmitEditing={tab === "검색" ? search : undefined}
              returnKeyType="search"
              maxLength={100}
              autoCorrect={false}
              style={{
                flex: 1,
                minWidth: 0,
                backgroundColor: theme.inputBg,
                paddingHorizontal: 14,
                paddingVertical: 13,
                borderRadius: 14,
                minHeight: 48,
                fontSize: 16,
                color: theme.ink,
              }}
            />
            {tab === "검색" && (
              <TossPressable
                accessibilityLabel="장소 검색"
                disabled={loading}
                onPress={search}
                hoverBg="#21642C"
                style={{
                  backgroundColor: theme.greenDark,
                  borderRadius: 14,
                  paddingHorizontal: 18,
                  minHeight: 48,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: loading ? 0.6 : 1,
                }}
              >
                {loading ? (
                  <ActivityIndicator color="white" size="small" />
                ) : (
                  <Text style={{ fontSize: 14, fontWeight: "700", color: "white" }}>
                    검색
                  </Text>
                )}
              </TossPressable>
            )}
          </View>

          {tab === "검색" && !!error && (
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
              {!!errorUrl && (
                <Pressable
                  accessibilityRole="link"
                  onPress={() => Linking.openURL(errorUrl)}
                  style={{ alignSelf: "flex-start" }}
                >
                  <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>
                    {isGoogle ? "구글 지도에서 직접 열기 ↗" : "네이버에서 직접 열기 ↗"}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {tab === "저장한 장소" && savedCategoryGroups.length > 1 && (
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                gap: 6,
                flexShrink: 0,
              }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: activeSavedCategory === "전체" }}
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
              </Pressable>
              {savedCategoryGroups.map((g) => {
                const active = activeSavedCategory === g.category;
                return (
                  <Pressable
                    key={g.category}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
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
                  </Pressable>
                );
              })}
            </View>
          )}

          <ScrollView
            style={{ flexShrink: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 2, paddingBottom: 8 }}
          >
            {tab === "검색" && result && (
              <View style={{ ...row, paddingBottom: 10 }}>
                <Text style={{ fontSize: 12, fontWeight: "800", color: theme.greenDark }}>
                  {result.source === "GOOGLE"
                    ? "Google Maps 검색 결과"
                    : "NAVER 검색 결과"}
                </Text>
                <Pressable
                  accessibilityRole="link"
                  onPress={() => Linking.openURL(result.searchUrl)}
                >
                  <Text style={{ ...caption, color: theme.greenDark, fontWeight: "600" }}>
                    {result.source === "GOOGLE"
                      ? "구글 지도에서 더 보기 ↗"
                      : "네이버에서 더 보기 ↗"}
                  </Text>
                </Pressable>
              </View>
            )}

            {tab === "저장한 장소"
              ? visibleSavedGroups.map((group) => (
                  <View key={group.category} style={{ marginTop: 6, marginBottom: 8 }}>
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
                          paddingVertical: 12,
                          gap: 6,
                        }}
                      >
                        <TossPressable
                          accessibilityLabel={x.name + " 선택"}
                          onPress={() => onUsePlace(x)}
                          hoverBg="#F5FBF1"
                          scaleTo={0.99}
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
                            <Text numberOfLines={1} style={caption}>
                              {x.address || "주소 정보 없음"}
                            </Text>
                            {!x.position && (
                              <Text style={{ ...caption, color: theme.warn }}>
                                이 장소는 지도 표시용 위치 정보가 없어요.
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
                              name={isEdit ? "check" : "plus"}
                              size={18}
                              color={theme.greenDark}
                            />
                          </View>
                        </TossPressable>
                        {!!x.link && (
                          <Pressable
                            accessibilityRole="link"
                            onPress={() => Linking.openURL(x.link)}
                            style={{ alignSelf: "flex-start", paddingVertical: 2 }}
                          >
                            <Text style={{ ...caption, color: theme.gray }}>
                              {x.source === "google" ? "구글 지도에서 보기 ↗" : "업체 제공 링크 ↗"}
                            </Text>
                          </Pressable>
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
                  hoverBg="#F5FBF1"
                  scaleTo={0.99}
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
                    <Text style={caption}>{x.address || "주소 정보 없음"}</Text>
                    {!x.position && (
                      <Text style={{ ...caption, color: theme.warn }}>
                        이 장소는 지도 표시용 위치 정보가 없어요.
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
                      name={isEdit ? "check" : "plus"}
                      size={18}
                      color={theme.greenDark}
                    />
                  </View>
                </TossPressable>
                {!!x.link && (
                  <Pressable
                    accessibilityRole="link"
                    onPress={() => Linking.openURL(x.link)}
                    style={{ alignSelf: "flex-start", paddingVertical: 2 }}
                  >
                    <Text style={{ ...caption, color: theme.gray }}>
                      {x.source === "google" ? "구글 지도에서 보기 ↗" : "업체 제공 링크 ↗"}
                    </Text>
                  </Pressable>
                )}
              </View>
            ))}

            {!loading && items.length === 0 && (
              <View style={{ alignItems: "center", gap: 9, paddingVertical: 28 }}>
                <Icon name="search" size={25} color={theme.gray} />
                <Text style={{ fontSize: 14, fontWeight: "700", color: theme.inkSub }}>
                  {tab === "저장한 장소"
                    ? "저장한 장소가 아직 없어요."
                    : result
                      ? "검색 결과가 보이지 않아요."
                      : isGoogle
                        ? "해외 장소나 도시 이름을 검색해 보세요."
                        : "지역과 장소 이름을 검색해 보세요."}
                </Text>
                <Text style={{ ...caption, textAlign: "center" }}>
                  {tab === "검색"
                    ? isGoogle
                      ? "예: 도쿄 타워, 오사카 도톤보리, 파리 에펠탑"
                      : "예: 구례 카페, 하동 쌍계사"
                    : "장소 탭에 저장해 둔 장소를 일정에 추가할 수 있어요."}
                </Text>
              </View>
            )}
          </ScrollView>

          <View style={{ borderTopWidth: 1, borderColor: theme.line, paddingTop: 13 }}>
            <TossButton
              title={isEdit ? "직접 수정으로 돌아가기" : "검색 없이 직접 추가하기"}
              icon="edit-2"
              onPress={manual}
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
