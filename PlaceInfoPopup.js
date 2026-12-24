import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import { CategoryBadge } from "./CategoryIcon";
import { AppIcon as Icon, TossButton, TossPressable, floatShadow, theme, useWebKeyboardInset } from "./ui";

const { placeSearchProvider } = require("./model");

function latLngToMercator(lat, lng) {
  const x = (lng * 20037508.34) / 180;
  const y =
    (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180)) *
    (20037508.34 / 180);
  return { x: x.toFixed(6), y: y.toFixed(6) };
}

function buildDirectionUrl(trip, place, isDesktop, currentPos) {
  const isGoogle = placeSearchProvider(trip) === "google";
  const name = (place?.place || place?.name || "").trim();
  const address = (place?.address || "").trim();
  const query = [name, address].filter(Boolean).join(" ").trim() || trip?.name || "";
  const encoded = encodeURIComponent(query);
  const pos = Array.isArray(place?.position) && place.position.length >= 2 ? place.position : null;

  if (isGoogle) {
    const dest = pos ? `${pos[0]},${pos[1]}` : encoded;
    const origin = currentPos ? `&origin=${currentPos[0]},${currentPos[1]}` : "";
    return `https://www.google.com/maps/dir/?api=1${origin}&destination=${dest}`;
  }

  if (isDesktop) {
    const startPart = currentPos
      ? (() => {
          const m = latLngToMercator(currentPos[0], currentPos[1]);
          return `${m.x},${m.y},${encodeURIComponent("내 위치")},`;
        })()
      : "-";
    if (pos) {
      const m = latLngToMercator(pos[0], pos[1]);
      const endPart = `${m.x},${m.y},${encodeURIComponent(name || query)},`;
      return `https://map.naver.com/p/directions/${startPart}/${endPart}/-/transit`;
    }
    return `https://map.naver.com/p/directions/${startPart}/-/-/transit?search=${encoded}`;
  }

  const params = ["menu=route", "pathType=0", "showMap=true"];
  if (currentPos) {
    params.push(`sname=${encodeURIComponent("내 위치")}`);
    params.push(`sx=${currentPos[1]}`);
    params.push(`sy=${currentPos[0]}`);
  }
  params.push(`ename=${encodeURIComponent(name || query)}`);
  if (pos) {
    params.push(`ex=${pos[1]}`);
    params.push(`ey=${pos[0]}`);
  }
  return `https://m.map.naver.com/route.nhn?${params.join("&")}`;
}

function buildExternalUrls(trip, place, isDesktop, currentPos) {
  const isGoogle = placeSearchProvider(trip) === "google";
  const name = (place?.place || place?.name || "").trim();
  const address = (place?.address || "").trim();
  const regionHint = address ? address.split(/\s+/).slice(0, 2).join(" ") : trip?.name || "";
  const query = [name, address].filter(Boolean).join(" ").trim() || trip?.name || "";
  const reviewQuery = [regionHint, name, "후기"].filter(Boolean).join(" ").trim() || query;
  const encoded = encodeURIComponent(query);
  const encodedReview = encodeURIComponent(reviewQuery);

  const isOfficialMapLink = (url) => {
    if (!url || !/^https?:\/\//.test(url)) return false;
    try {
      const host = new URL(url).hostname.toLowerCase();
      if (isGoogle) {
        return host.includes("google.") || host === "goo.gl" || host === "maps.app.goo.gl";
      }
      return host.endsWith("map.naver.com") || host.endsWith("place.naver.com") || host === "naver.me";
    } catch {
      return false;
    }
  };

  const officialLink = [place?.sourceLink, place?.link].find(isOfficialMapLink);
  const mapUrl = officialLink
    ? officialLink
    : isGoogle
      ? `https://www.google.com/maps/search/?api=1&query=${encoded}`
      : isDesktop
        ? `https://map.naver.com/p/search/${encoded}`
        : `https://m.map.naver.com/search2/search.naver?query=${encoded}`;

  const directionUrl = buildDirectionUrl(trip, place, isDesktop, currentPos);

  const reviewUrl = isGoogle
    ? null
    : isDesktop
      ? `https://search.naver.com/search.naver?ssc=tab.blog.all&sm=tab_jum&query=${encodedReview}`
      : `https://m.search.naver.com/search.naver?ssc=tab.m_blog.all&sm=mtb_jum&query=${encodedReview}`;

  return {
    isGoogle,
    mapLabel: isGoogle ? "구글 지도" : "네이버 지도",
    mapUrl,
    directionUrl,
    reviewUrl,
  };
}

export default function PlaceInfoPopup({
  visible,
  target,
  trip,
  day,
  onClose,
  onFocusMap,
  onEdit,
  onAddToSchedule,
  onToggleComplete,
  onSaveMemo,
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const webKeyboardInset = useWebKeyboardInset(visible && !isDesktop);
  const [anim] = useState(() => new Animated.Value(0));
  const [copied, setCopied] = useState(false);
  const [editingMemo, setEditingMemo] = useState(false);
  const [currentPos, setCurrentPos] = useState(null);
  const memoScroll = useRef(null);

  const data = target?.data || null;
  const isItem = target?.kind === "item";
  const memoText =
    typeof data?.memo === "string"
      ? data.memo
      : data?.memo == null
        ? ""
        : String(data.memo);
  const [memoDraft, setMemoDraft] = useState(memoText);

  useEffect(() => {
    if (!visible || !editingMemo || isDesktop) return;
    const scrollToMemo = () => memoScroll.current?.scrollToEnd({ animated: true });
    const timer = setTimeout(scrollToMemo, 100);
    const subscription = Keyboard.addListener("keyboardDidShow", scrollToMemo);
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [visible, editingMemo, isDesktop, webKeyboardInset]);

  useEffect(() => {
    if (visible && data) {
      anim.setValue(0);
      Animated.spring(anim, {
        toValue: 1,
        tension: 82,
        friction: 12,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    }
  }, [visible, data, anim]);

  // 팝업이 열릴 때 미리 현재 위치를 확보해 길찾기 클릭 시 팝업 차단 없이 출발지를 자동 입력한다.
  useEffect(() => {
    if (!visible || Platform.OS !== "web" || typeof navigator === "undefined" || !navigator.geolocation) return;
    let active = true;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (active && pos?.coords) {
          setCurrentPos([pos.coords.latitude, pos.coords.longitude]);
        }
      },
      () => {},
      { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 },
    );
    return () => {
      active = false;
    };
  }, [visible]);

  if (!visible || !data) return null;

  const name = data.place || data.name || "장소";
  const type = data.type || "관광";
  const address = data.address || "";
  const assignedDays = target?.assignedDays || [];
  const hasPin = !!target?.hasPin;
  const { mapLabel, mapUrl, directionUrl, reviewUrl } = buildExternalUrls(
    trip,
    data,
    isDesktop,
    currentPos,
  );

  const openUrl = (url) => {
    if (!url) return;
    if (Platform.OS === "web" && typeof window !== "undefined") {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    Linking.openURL(url).catch(() => {});
  };

  const openDirections = () => {
    if (
      !currentPos &&
      Platform.OS === "web" &&
      typeof window !== "undefined" &&
      typeof navigator !== "undefined" &&
      navigator.geolocation
    ) {
      // 동기 클릭 시점에 새 탭을 먼저 열어 브라우저 팝업 차단을 방지한다.
      const pending = window.open("", "_blank");
      let settled = false;
      const finish = (pos) => {
        if (settled) return;
        settled = true;
        const url = buildDirectionUrl(trip, data, isDesktop, pos);
        if (pending && !pending.closed) {
          pending.location.href = url;
        } else {
          openUrl(url);
        }
      };
      const timer = setTimeout(() => finish(null), 2500);
      navigator.geolocation.getCurrentPosition(
        (p) => {
          clearTimeout(timer);
          const coords = p?.coords ? [p.coords.latitude, p.coords.longitude] : null;
          if (coords) setCurrentPos(coords);
          finish(coords);
        },
        () => {
          clearTimeout(timer);
          finish(null);
        },
        { enableHighAccuracy: false, timeout: 2500, maximumAge: 60000 },
      );
      return;
    }
    openUrl(directionUrl);
  };

  const copyAddress = async () => {
    const text = address || name;
    if (!text) return;
    try {
      if (Platform.OS === "web" && typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1800);
      }
    } catch {}
  };

  const handleSaveMemo = () => {
    onSaveMemo?.(memoDraft.trim());
    setEditingMemo(false);
  };

  const cardTransform = isDesktop
    ? [
        {
          scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.95, 1] }),
        },
        {
          translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }),
        },
      ]
    : [
        {
          translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [56, 0] }),
        },
      ];

  const subtitleParts = isItem
    ? [
        `${day + 1}일차${target?.index != null ? ` · ${target.index + 1}번째` : ""}`,
        data.time || "시간 미정",
        type,
      ]
    : [
        type,
        assignedDays.length
          ? assignedDays.map((n) => `${n}일차`).join(", ") + " 일정에 추가됨"
          : "후보 장소",
      ];

  const quickActions = [
    {
      key: "naver",
      label: mapLabel,
      icon: "external-link",
      accent: true,
      onPress: () => openUrl(mapUrl),
    },
    {
      key: "dir",
      label: "길찾기",
      icon: "navigation",
      onPress: openDirections,
    },
    ...(reviewUrl
      ? [
          {
            key: "review",
            label: "블로그 후기",
            icon: "search",
            onPress: () => openUrl(reviewUrl),
          },
        ]
      : []),
    ...(hasPin && onFocusMap
      ? [
          {
            key: "map",
            label: "지도 보기",
            icon: "map-pin",
            onPress: () => {
              onClose?.();
              onFocusMap();
            },
          },
        ]
      : []),
    ...(onEdit
      ? [
          {
            key: "edit",
            label: "수정",
            icon: "edit-2",
            onPress: () => {
              onClose?.();
              onEdit();
            },
          },
        ]
      : []),
  ];

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        enabled={!isDesktop && Platform.OS !== "web"}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{
          flex: 1,
          backgroundColor: "rgba(17, 25, 23, 0.42)",
          justifyContent: isDesktop ? "center" : "flex-end",
          alignItems: "center",
          padding: isDesktop ? 24 : 0,
          paddingBottom: isDesktop ? 24 : webKeyboardInset,
        }}
      >
        <Pressable
          accessibilityLabel="장소 정보 닫기"
          style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
          onPress={onClose}
        />

        <Animated.View
          style={{
            width: "100%",
            maxWidth: isDesktop ? 460 : 540,
            maxHeight: isDesktop ? "84%" : "86%",
            backgroundColor: theme.surface,
            borderRadius: isDesktop ? 24 : 0,
            borderTopLeftRadius: 26,
            borderTopRightRadius: 26,
            overflow: "hidden",
            opacity: anim,
            transform: cardTransform,
            ...floatShadow,
          }}
        >
          {/* 모바일 상단 핸들 바 */}
          {!isDesktop && (
            <View style={{ alignItems: "center", paddingTop: 10, paddingBottom: 2 }}>
              <View
                style={{
                  width: 38,
                  height: 4,
                  borderRadius: 99,
                  backgroundColor: "#D8DDD9",
                }}
              />
            </View>
          )}

          {/* 헤더: 카테고리 배지 + 장소명 + 닫기 */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 12,
              paddingHorizontal: 22,
              paddingTop: isDesktop ? 22 : 14,
              paddingBottom: 16,
              borderBottomWidth: 1,
              borderColor: theme.line,
            }}
          >
            <CategoryBadge
              type={type}
              size={44}
              radius={14}
            />
            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                <Text
                  style={{
                    fontSize: 20,
                    fontWeight: "800",
                    color: theme.ink,
                    letterSpacing: -0.5,
                  }}
                >
                  {name}
                </Text>
                {isItem && data.completed && (
                  <View
                    style={{
                      backgroundColor: theme.greenSoft,
                      paddingHorizontal: 8,
                      paddingVertical: 3,
                      borderRadius: 99,
                    }}
                  >
                    <Text style={{ fontSize: 11, fontWeight: "700", color: theme.greenDark }}>
                      방문 완료
                    </Text>
                  </View>
                )}
              </View>
              <Text style={{ fontSize: 13, fontWeight: "600", color: theme.greenDark }}>
                {subtitleParts.join(" · ")}
              </Text>
            </View>
            <TossPressable
              accessibilityLabel="닫기"
              hitSlop={8}
              onPress={onClose}
              hoverBg={theme.bg}
              style={{
                width: 34,
                height: 34,
                borderRadius: 99,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Icon name="x" size={20} color={theme.inkSub} />
            </TossPressable>
          </View>

          <ScrollView
            ref={memoScroll}
            keyboardShouldPersistTaps="handled"
            onLayout={() => {
              if (editingMemo && !isDesktop) memoScroll.current?.scrollToEnd({ animated: true });
            }}
            onContentSizeChange={() => {
              if (editingMemo && !isDesktop) memoScroll.current?.scrollToEnd({ animated: true });
            }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: 22,
              paddingTop: 16,
              paddingBottom: isDesktop ? 22 : 28,
              gap: 16,
            }}
          >
            {/* 네이버지도 스타일 퀵 액션 버튼 바 */}
            <View style={{ flexDirection: "row", flexWrap: isDesktop ? "nowrap" : "wrap", gap: 8 }}>
              {quickActions.map((act) => (
                <TossPressable
                  key={act.key}
                  accessibilityLabel={act.label}
                  onPress={act.onPress}
                  hoverBg={act.accent ? theme.greenSoftHover : "#EAECE9"}
                  scaleTo={0.96}
                  style={{
                    flexGrow: 1,
                    flexBasis: isDesktop ? 0 : "30%",
                    minWidth: isDesktop ? 0 : 90,
                    paddingVertical: 11,
                    paddingHorizontal: 6,
                    borderRadius: 14,
                    backgroundColor: act.accent ? theme.greenSoft : theme.inputBg,
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 5,
                  }}
                >
                  <Icon
                    name={act.icon}
                    size={17}
                    color={act.accent ? theme.greenDark : theme.ink}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      fontSize: 11.5,
                      fontWeight: "700",
                      color: act.accent ? theme.greenDark : theme.ink,
                    }}
                  >
                    {act.label}
                  </Text>
                </TossPressable>
              ))}
            </View>

            {/* 장소 정보 상세 리스트 (주소 · 시간 · 위치) */}
            <View
              style={{
                backgroundColor: theme.surfaceTint,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.line,
                paddingHorizontal: 16,
                paddingVertical: 6,
              }}
            >
              {/* 주소 행 */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingVertical: 12,
                  borderBottomWidth: 1,
                  borderColor: theme.line,
                }}
              >
                <Icon name="map-pin" size={16} color={theme.inkSub} />
                <Text
                  style={{
                    flex: 1,
                    fontSize: 13.5,
                    lineHeight: 20,
                    color: address ? theme.ink : theme.gray,
                  }}
                >
                  {address || "등록된 주소가 없어요"}
                </Text>
                {!!address && Platform.OS === "web" && (
                  <TossPressable
                    accessibilityLabel="주소 복사"
                    onPress={copyAddress}
                    hoverBg="#E4ECE5"
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      borderRadius: 8,
                      backgroundColor: copied ? theme.greenSoft : theme.surface,
                      borderWidth: 1,
                      borderColor: copied ? "#CFE7D2" : theme.line,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: "700",
                        color: copied ? theme.greenDark : theme.inkSub,
                      }}
                    >
                      {copied ? "복사됨" : "복사"}
                    </Text>
                  </TossPressable>
                )}
              </View>

              {/* 시간 / 분류 행 */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 10,
                  paddingVertical: 12,
                }}
              >
                <Icon name={isItem ? "clock" : "tag"} size={16} color={theme.inkSub} />
                <Text style={{ flex: 1, fontSize: 13.5, color: theme.ink }}>
                  {isItem
                    ? `${data.time || "방문 시간 미정"}${data.duration ? ` · ${data.duration}` : ""}`
                    : `${type} · ${hasPin ? "지도 핀 등록됨" : "지도 위치 미지정"}`}
                </Text>
              </View>
            </View>

            {/* 메모 섹션 (인라인 확인 및 바로 편집) */}
            <View
              style={{
                backgroundColor: theme.surfaceTint,
                borderRadius: 16,
                borderWidth: 1,
                borderColor: theme.line,
                padding: 16,
                gap: 10,
              }}
            >
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Icon name="file-text" size={15} color={theme.inkSub} />
                  <Text style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub }}>
                    메모
                  </Text>
                </View>
                {onSaveMemo && !editingMemo && (
                  <TossPressable
                    accessibilityLabel="메모 편집"
                    onPress={() => {
                      setMemoDraft(memoText);
                      setEditingMemo(true);
                    }}
                    hoverBg="#E5ECE6"
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>
                      {memoText.trim() ? "수정" : "작성"}
                    </Text>
                  </TossPressable>
                )}
              </View>

              {editingMemo ? (
                <View style={{ gap: 10 }}>
                  <TextInput
                    accessibilityLabel="장소 메모 입력"
                    value={memoDraft}
                    onChangeText={setMemoDraft}
                    placeholder="영업시간, 예약 번호, 추천 메뉴 등을 적어 두세요."
                    placeholderTextColor={theme.gray}
                    multiline
                    autoFocus
                    textAlignVertical="top"
                    style={{
                      minHeight: 82,
                      paddingHorizontal: 12,
                      paddingVertical: 10,
                      borderRadius: 12,
                      backgroundColor: "#FFFFFF",
                      borderWidth: 1,
                      borderColor: "#CFE7D2",
                      fontSize: 13.5,
                      lineHeight: 20,
                      color: theme.ink,
                    }}
                  />
                  <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                    <TossPressable
                      onPress={() => {
                        setMemoDraft(memoText);
                        setEditingMemo(false);
                      }}
                      style={{
                        paddingHorizontal: 12,
                        minHeight: 34,
                        borderRadius: 9,
                        backgroundColor: theme.inputBg,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "600", color: theme.inkSub }}>
                        닫기
                      </Text>
                    </TossPressable>
                    <TossPressable
                      onPress={handleSaveMemo}
                      style={{
                        paddingHorizontal: 14,
                        minHeight: 34,
                        borderRadius: 9,
                        backgroundColor: theme.green,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: "700", color: "#FFFFFF" }}>
                        저장
                      </Text>
                    </TossPressable>
                  </View>
                </View>
              ) : (
                <Text
                  style={{
                    fontSize: 13.5,
                    lineHeight: 21,
                    color: memoText.trim() ? theme.ink : theme.gray,
                  }}
                >
                  {memoText.trim() || "메모를 남기면 이곳에 보여요."}
                </Text>
              )}
            </View>

            {/* 하단 주요 CTA */}
            {isItem ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {onToggleComplete && (
                  <TossButton
                    title={data.completed ? "방문 해제" : "다녀왔어요"}
                    icon={data.completed ? "circle" : "check"}
                    onPress={onToggleComplete}
                    style={{ flex: 1, minHeight: 48, borderRadius: 14 }}
                  />
                )}
                <TossButton
                  solid
                  title={`${mapLabel}에서 자세히`}
                  icon="external-link"
                  onPress={() => openUrl(mapUrl)}
                  style={{ flex: 1.25, minHeight: 48, borderRadius: 14 }}
                />
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TossButton
                  title={`${mapLabel} 보기`}
                  icon="external-link"
                  onPress={() => openUrl(mapUrl)}
                  style={{ flex: 1, minHeight: 48, borderRadius: 14 }}
                />
                {onAddToSchedule && (
                  <TossButton
                    solid
                    title="일정에 추가하기"
                    icon="plus"
                    onPress={() => {
                      onClose?.();
                      onAddToSchedule();
                    }}
                    style={{ flex: 1.25, minHeight: 48, borderRadius: 14 }}
                  />
                )}
              </View>
            )}
          </ScrollView>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
