import React, { useEffect, useRef, useState } from "react";
import Constants from "expo-constants";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Image,
  Keyboard,
  Linking,
  Platform,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { CategoryBadge } from "./CategoryIcon";
import { AppIcon as Icon, TossButton, TossPressable, Field, floatShadow, theme, useWebKeyboardInsets } from "./ui";
import { reducedMotion, Sheet } from "./motion";
import GooglePhoto, { useGooglePhoto } from "./GooglePhoto";
import { searchApiBase, searchApiHeaders } from "./PlaceSearch";

const { naverImageQuery, placeSearchProvider } = require("./model");
const { naverDirections, naverAppLink, egoNaverLink } = require("./mapRegion");

function iosNaver(trip) {
  if (placeSearchProvider(trip) !== "naver") return false;
  return Platform.OS === "ios" || (Platform.OS === "web" && typeof navigator !== "undefined" &&
    /iPhone|iPad|iPod/i.test(navigator.userAgent));
}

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
    return `https://www.google.com/maps/dir/?api=1${origin}&destination=${dest}&travelmode=walking`;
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
      return `https://map.naver.com/p/directions/${startPart}/${endPart}/-/car`;
    }
    return `https://map.naver.com/p/directions/${startPart}/-/-/car?search=${encoded}`;
  }

  // 네이버 모바일 웹의 pathType은 0이 자동차, 1이 대중교통이다.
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
        return (host === "google.com" || host.endsWith(".google.com") || host === "google.co.kr" || host.endsWith(".google.co.kr")) || host === "goo.gl" || host === "maps.app.goo.gl";
      }
      return (host === "map.naver.com" || host.endsWith(".map.naver.com")) || (host === "place.naver.com" || host.endsWith(".place.naver.com")) || host === "naver.me";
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

  // 사진이 없거나 조회에 실패했을 때 사용할 외부 검색 링크.
  const imageUrl = isGoogle ? `https://www.google.com/search?udm=2&q=${encodeURIComponent([trip?.name, name].filter(Boolean).join(" "))}` : null;

  return {
    isGoogle,
    imageUrl,
    mapLabel: isGoogle ? "구글 지도" : "네이버 지도",
    mapUrl,
    directionUrl,
    reviewUrl,
  };
}

function openUrl(url) {
  if (!url) return;
  if (Platform.OS === "web" && typeof window !== "undefined") {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  Linking.openURL(url).catch(() => {});
}

function openWebDirections(trip, place, isDesktop, currentPos, onPosition) {
  if (
    !currentPos &&
    Platform.OS === "web" &&
    typeof window !== "undefined" &&
    typeof navigator !== "undefined" &&
    navigator.geolocation
  ) {
    // 동기 클릭 시점에 새 탭을 먼저 열어 브라우저 팝업 차단을 방지한다.
    const pending = window.open("", "_blank");
    if (pending) pending.opener = null;
    let settled = false;
    const finish = (pos) => {
      if (settled) return;
      settled = true;
      const url = buildDirectionUrl(trip, place, isDesktop, pos);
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
        if (coords) onPosition?.(coords);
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
  openUrl(buildDirectionUrl(trip, place, isDesktop, currentPos));
}

// 장소 팝업과 다음 일정 카드에서 동일한 방식으로 앱을 호출한다.
export function useDirections(trip, place, isDesktop, currentPos, onPosition) {
  const [fallbackFor, setFallbackFor] = useState(null);
  const stop = useRef(null);
  const placeId = place?.id;
  useEffect(() => () => stop.current?.(), [trip?.id, placeId]);

  const web = Platform.OS === "web";
  const android = web ? typeof navigator !== "undefined" && /Android/i.test(navigator.userAgent) : Platform.OS === "android";
  const appName = () => web ? window.location.origin + window.location.pathname :
    (android ? Constants.expoConfig?.android?.package : Constants.expoConfig?.ios?.bundleIdentifier) ||
    (Constants.executionEnvironment === "storeClient" ? "host.exp.Exponent" : "");
  const launch = (url, mapUrl, ego = false) => {
    stop.current?.();
    setFallbackFor(null);
    let active = true;
    let timer;
    const cancel = () => {
      active = false;
      clearTimeout(timer);
      if (web) {
        window.removeEventListener("pagehide", cancel);
        document.removeEventListener("visibilitychange", checkHidden);
      }
    };
    const checkHidden = () => { if (document.hidden) cancel(); };
    const failed = () => {
      if (active) setFallbackFor({ placeId, mapUrl, ego });
      cancel();
    };
    stop.current = cancel;
    if (!web) {
      Linking.openURL(url).catch(failed);
      return;
    }
    // 사용자 탭 안에서 즉시 실행한다. 웹에서는 설치 여부를 알 수 없어 강제로 다른 페이지로 보내지 않는다.
    window.addEventListener("pagehide", cancel);
    document.addEventListener("visibilitychange", checkHidden);
    timer = setTimeout(failed, 1800);
    try { window.location.assign(url); } catch { failed(); }
  };

  const open = () => {
    const url = iosNaver(trip) && naverDirections(trip, place, appName());
    if (url) return launch(url);
    return openWebDirections(trip, place, isDesktop, currentPos, onPosition);
  };
  const openMap = (mapUrl) => {
    const ego = web && placeSearchProvider(trip) === "naver" && egoNaverLink(mapUrl, navigator.userAgent);
    if (ego) return launch(ego, mapUrl, true);
    const url = (iosNaver(trip) || android) && naverAppLink(trip, place, appName());
    if (url) return launch(url, mapUrl);
    openUrl(mapUrl);
  };
  const fallback = fallbackFor && fallbackFor.placeId === placeId && (
    <View style={{ backgroundColor: theme.surfaceTint, borderRadius: 12, padding: 10, gap: 6 }}>
      <Text style={{ fontSize: 13, color: theme.inkSub }}>{fallbackFor.ego ? "ego (lite)가 열리지 않나요?" : "네이버 지도 앱이 열리지 않나요?"}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TossButton small title={fallbackFor.mapUrl ? "웹 지도" : "웹 길찾기"} onPress={() => openUrl(fallbackFor.mapUrl || buildDirectionUrl(trip, place, false, null))} style={{ flex: 1 }} />
        {!fallbackFor.ego && <TossButton small title="앱 설치" onPress={() => openUrl(android ? "https://play.google.com/store/apps/details?id=com.nhn.android.nmap" : "https://apps.apple.com/kr/app/id311867728")} style={{ flex: 1 }} />}
      </View>
    </View>
  );
  return { open, openMap, fallback };
}

function NaverThumbnail({ item, number, searchUrl }) {
  const [failed, setFailed] = useState(false);
  const label = item.title || "검색 사진";
  return (
    <TossPressable accessibilityRole="link" accessibilityLabel={`네이버 사진 ${number} 열기, ${label}`}
      onPress={() => openUrl(item.link || searchUrl)}
      style={{ flex: 1, minWidth: 0, aspectRatio: 1, borderRadius: 12, overflow: "hidden",
        backgroundColor: theme.inputBg, justifyContent: "center", alignItems: "center" }}>
      {item.thumbnail && !failed
        ? <Image source={{ uri: item.thumbnail }} resizeMode="contain" onError={() => setFailed(true)}
            style={{ width: "100%", height: "100%" }} />
        : <Text style={{ color: theme.greenDark, fontSize: 12 }}>{item.link ? "원본 보기" : "검색 보기"}</Text>}
    </TossPressable>
  );
}

function NaverPhotos({ query }) {
  const [start, setStart] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  const searchUrl = "https://search.naver.com/search.naver?where=image&query=" + encodeURIComponent(query);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 12000);
    async function load() {
      try {
        const base = searchApiBase();
        if (!base) throw Error();
        const path = "/api/places/search?provider=naver&images=1&start=" + start + "&q=" + encodeURIComponent(query);
        const response = await fetch(base + path, { ...searchApiHeaders(), signal: controller.signal });
        const data = await response.json();
        if (active && response.status === 503 && data.code === "NAVER_IMAGE_ACCESS") {
          setResult({ error: data.message, accessDenied: true });
          return;
        }
        if (!response.ok || !Array.isArray(data.items) || typeof data.hasNext !== "boolean") {
          if (active) setResult({ error: response.status === 429 ? data.message : "사진을 불러오지 못했어요." });
          return;
        }
        if (active) setResult(data);
      } catch {
        if (active) setResult({ error: "사진을 불러오지 못했어요." });
      } finally {
        clearTimeout(timer);
      }
    }
    load();
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [query, start, attempt]);
  const change = next => {
    setResult(null);
    setStart(next);
    if (next === start) setAttempt(n => n + 1);
  };
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Text style={{ fontSize: 13, fontWeight: "700", color: theme.ink }}>네이버 이미지 검색</Text>
        {!result?.error && <TossPressable accessibilityRole="link" onPress={() => openUrl(searchUrl)} hitSlop={6} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>네이버에서 보기 ↗</Text>
        </TossPressable>}
      </View>
      {!result ? <ActivityIndicator accessibilityLabel="네이버 사진 불러오는 중" color={theme.greenDark} style={{ height: 96 }} />
        : result.items?.length ? (
          <View style={{ flexDirection: "row", gap: 6 }}>
            {result.items.map((item, i) => <NaverThumbnail key={start + i} item={item} number={start + i} searchUrl={searchUrl} />)}
            {result.items.length < 3 && <View style={{ flex: 3 - result.items.length }} />}
          </View>
        ) : <Text accessibilityLiveRegion="polite" style={{ color: theme.inkSub, fontSize: 13 }}>
          {result.error || "검색된 사진이 없어요."}
        </Text>}
      {result && (start > 1 || result.hasNext || result.error) && (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {start > 1 && <TossButton small title="이전 사진" onPress={() => change(start - 3)} style={{ flex: 1, minWidth: 90 }} />}
          {result.error ? <>
            {!result.accessDenied && <TossButton small title="다시 시도" onPress={() => change(start)} style={{ flex: 1, minWidth: 92 }} />}
            <TossButton small solid title="사진 검색 열기" onPress={() => openUrl(searchUrl)} style={{ flex: 1.5, minWidth: 120 }} />
          </>
            : result.hasNext && <TossButton small title="다음 3장" onPress={() => change(start + 3)} style={{ flex: 1 }} />}
        </View>
      )}
    </View>
  );
}

export default function PlaceInfoPopup({
  visible,
  swap,
  target,
  trip,
  day,
  onClose,
  onFocusMap,
  onEdit,
  onAddToSchedule,
  onToggleComplete,
  onSaveMemo,
  onMove,
  autoPhoto,
  photoPlace,
  photoState,
  onPhotoData,
}) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 900;
  const { top, bottom } = useWebKeyboardInsets(visible && !isDesktop);
  const [copied, setCopied] = useState(false);
  const [editingMemo, setEditingMemo] = useState(false);
  const [discardMemo, setDiscardMemo] = useState(false);
  const compactMemo = editingMemo && !isDesktop;
  const [currentPos, setCurrentPos] = useState(null);
  const memoScroll = useRef(null);
  // null이면 자동 표시 설정을 따르고, 직접 펼치거나 접은 뒤에는 그 선택을 유지한다.
  const [photoOpen, setPhotoOpen] = useState(null);
  const [naverOpen, setNaverOpen] = useState(false);
  const [fullName, setFullName] = useState(false);
  const auto = photoOpen === null && !!autoPhoto;
  const { result: photoResult, used: photoUsed, shown: photoShown, fail: failPhoto, retry: retryPhoto } = useGooglePhoto({
    trip, place: photoPlace, open: auto || !!photoOpen, auto, visible, state: photoState, onData: onPhotoData,
  });

  const data = target?.data || null;
  const directions = useDirections(trip, data, isDesktop, currentPos, setCurrentPos);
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
    const scrollToMemo = () => memoScroll.current?.scrollToEnd({ animated: !reducedMotion() });
    const timer = setTimeout(scrollToMemo, 100);
    const subscription = Keyboard.addListener("keyboardDidShow", scrollToMemo);
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [visible, editingMemo, isDesktop, top, bottom]);

  if (!data) return null;

  const name = data.place || data.name || "장소";
  const type = data.type || "관광";
  const address = data.address || "";
  const assignedDays = target?.assignedDays || [];
  const hasPin = !!target?.hasPin;
  const { isGoogle, mapLabel, mapUrl, reviewUrl, imageUrl } = buildExternalUrls(
    trip,
    data,
    isDesktop,
    currentPos,
  );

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

  const move = (delta) => {
    onMove(delta);
    if (Platform.OS !== "web") AccessibilityInfo.announceForAccessibility(`${name}, 전체 ${target.count}개 중 ${target.index + delta + 1}번째로 이동했어요.`);
  };

  const handleSaveMemo = () => {
    onSaveMemo?.(memoDraft.trim());
    setEditingMemo(false);
  };
  const cancelMemo = () => {
    if (memoDraft !== memoText) setDiscardMemo(true);
    else setEditingMemo(false);
    return false;
  };
  const dismiss = () => {
    if (!editingMemo) return onClose();
    if (discardMemo) setDiscardMemo(false);
    else cancelMemo();
    return false;
  };

  const subtitleParts = isItem
    ? [
        `${day + 1}일차${target?.index != null ? ` ${target.index + 1}번째` : ""}`,
        data.time || "시간 미정",
        type,
      ]
    : assignedDays.length
      ? [type, assignedDays.map((n) => `${n}일차`).join(", ") + " 일정에 추가됨"]
      : [type];

  const imageQuery = naverImageQuery(trip, data);
  const quickActions = [
    {
      key: "naver",
      label: mapLabel,
      icon: "external-link",
      accent: true,
      onPress: () => directions.openMap(mapUrl),
    },
    {
      key: "dir",
      label: "길찾기",
      icon: "navigation",
      onPress: directions.open,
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
    ...(isGoogle ? [{
      key: "gphoto",
      label: "구글 사진",
      icon: "image",
      state: { expanded: photoShown },
      onPress: () => setPhotoOpen(!photoShown),
    }] : imageQuery ? [{
      key: "naver-photo",
      label: "네이버 사진",
      icon: "image",
      state: { expanded: naverOpen },
      onPress: () => setNaverOpen(open => !open),
    }] : []),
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
  // PC에서 6개를 한 줄에 두면 글자가 잘려 3개씩 두 줄로 놓는다.
  const wrapActions = !isDesktop || quickActions.length > 5;

  return (
    <Sheet
      handleTripBack
      visible={visible}
      swap={swap}
      onClose={dismiss}
      onDismiss={dismiss}
      dismissLabel="장소 정보 닫기"
      bottom={!isDesktop}
      keyboard={isDesktop || Platform.OS === "web" ? null : Platform.OS === "ios" ? "padding" : "height"}
      containerStyle={{
        padding: isDesktop ? 24 : 0,
        paddingTop: isDesktop ? 24 : top,
        paddingBottom: isDesktop ? 24 : bottom,
      }}
      panelStyle={{
        width: "100%",
        maxWidth: isDesktop ? 460 : 540,
        maxHeight: isDesktop ? "84%" : compactMemo ? "100%" : "86%",
        backgroundColor: theme.surface,
        borderRadius: isDesktop ? 24 : 0,
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        overflow: "hidden",
        ...floatShadow,
      }}
    >
          {/* 휴대폰에서는 Sheet가 그리는 손잡이 자리를 비워 둔다. */}
          {!isDesktop && <View style={{ height: 16 }} />}

          {/* 헤더: 카테고리 배지 + 장소명 + 닫기 */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "flex-start",
              gap: 12,
              paddingHorizontal: isDesktop ? 22 : 16,
              paddingTop: isDesktop ? 22 : compactMemo ? 0 : 14,
              paddingBottom: compactMemo ? 4 : 16,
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
                  numberOfLines={compactMemo ? 1 : isDesktop || fullName ? undefined : 2}
                  onPress={!isDesktop && name.length > 12 ? () => setFullName(v => !v) : undefined}
                  style={{
                    flexShrink: 1,
                    fontSize: isDesktop ? 20 : 17,
                    fontWeight: "800",
                    color: theme.ink,
                    letterSpacing: -0.5,
                  }}
                >
                  {name}
                </Text>
                {!compactMemo && isItem && data.completed && (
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
              <Text numberOfLines={compactMemo ? 1 : 2} style={{ fontSize: 13, fontWeight: "600", color: theme.greenDark }}>
                {subtitleParts.join(" / ")}
              </Text>
            </View>
            <TossPressable
              accessibilityLabel="닫기"
              hitSlop={8}
              onPress={dismiss}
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

          <ScrollView
            ref={memoScroll}
            keyboardShouldPersistTaps="handled"
            onLayout={() => {
              if (editingMemo && !isDesktop) memoScroll.current?.scrollToEnd({ animated: !reducedMotion() });
            }}
            onContentSizeChange={() => {
              if (editingMemo && !isDesktop) memoScroll.current?.scrollToEnd({ animated: !reducedMotion() });
            }}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{
              paddingHorizontal: isDesktop ? 22 : 16,
              paddingTop: 16,
              paddingBottom: isDesktop ? 22 : compactMemo ? 6 : 28,
              gap: 16,
            }}
          >
            {/* 네이버지도 스타일 퀵 액션 버튼 바 */}
            <View style={{ flexDirection: "row", flexWrap: wrapActions ? "wrap" : "nowrap", gap: 8 }}>
              {quickActions.map((act) => (
                <TossPressable
                  key={act.key}
                  disabled={editingMemo && (act.key === "map" || act.key === "edit")}
                  accessibilityLabel={act.label}
                  accessibilityState={act.state}
                  onPress={act.onPress}
                  hoverBg={act.accent ? theme.greenSoftHover : "#EDDEBD"}
                  style={{
                    flexGrow: 1,
                    flexBasis: wrapActions ? "30%" : 0,
                    minWidth: wrapActions ? 80 : 0,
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

            {directions.fallback}
            {visible && !!imageQuery && naverOpen && <NaverPhotos key={imageQuery} query={imageQuery} />}
            {isGoogle && photoShown && (
              <GooglePhoto result={photoResult} used={photoUsed} onImageError={failPhoto} onRetry={retryPhoto} searchUrl={imageUrl} openUrl={openUrl} />
            )}

            {/* 장소 정보 상세 리스트 (주소, 시간, 위치) */}
            <View
              style={{
                backgroundColor: theme.surfaceTint,
                borderRadius: 16,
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
                    hoverBg="#EDDEBD"
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 5,
                      minHeight: 44, minWidth: 44, justifyContent: "center",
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
                    ? `${data.time || "방문 시간 미정"}${data.duration ? ` (${data.duration})` : ""}`
                    : `${type} (${hasPin ? "지도에 표시됨" : "위치 미정"})`}
                </Text>
              </View>
            </View>

            {isItem && onMove && target.count > 1 && (
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8 }}>
                <View style={{ flex: 1, minWidth: 96 }}>
                  <Text style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub }}>방문 순서</Text>
                  <Text accessibilityLiveRegion="polite" style={{ fontSize: 12, color: theme.gray }}>
                    {`${target.count}곳 중 ${target.index + 1}번째`}
                  </Text>
                </View>
                {[{ delta: -1, icon: "chevron-up", text: "위로", end: 0 }, { delta: 1, icon: "chevron-down", text: "아래로", end: target.count - 1 }].map(({ delta, icon, text, end }) => (
                  <TossPressable
                    key={delta}
                    accessibilityLabel={`${name} 방문 순서 ${text}`}
                    disabled={target.index === end}
                    onPress={() => move(delta)}
                    hoverBg="#EDDEBD"
                    style={{
                      minWidth: 76, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4,
                      paddingHorizontal: 10, borderRadius: 12, backgroundColor: theme.inputBg, opacity: target.index === end ? 0.45 : 1,
                    }}
                  >
                    <Icon name={icon} size={15} color={theme.ink} />
                    <Text style={{ fontSize: 13, fontWeight: "700", color: theme.ink }}>{text}</Text>
                  </TossPressable>
                ))}
              </View>
            )}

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
                    hoverBg="#EDDEBD"
                    style={{
                      paddingHorizontal: 9,
                      paddingVertical: 4,
                      minHeight: 44, minWidth: 44, justifyContent: "center",
                      borderRadius: 8,
                    }}
                  >
                    <Text style={{ fontSize: 12, fontWeight: "700", color: theme.greenDark }}>
                      {memoText.trim() ? "수정" : "작성"}
                    </Text>
                  </TossPressable>
                )}
              </View>

              {discardMemo ? (
                <View style={{ gap: 8 }}>
                  <Text accessibilityRole="alert" style={{ color: theme.ink }}>수정한 메모를 버릴까요?</Text>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    <TossButton small title="계속 편집" onPress={() => setDiscardMemo(false)} style={{ flex: 1 }} />
                    <TossButton small danger title="버리기" onPress={() => {
                      setMemoDraft(memoText);
                      setDiscardMemo(false);
                      setEditingMemo(false);
                    }} style={{ flex: 1 }} />
                  </View>
                </View>
              ) : editingMemo ? (
                <View style={{ gap: 10 }}>
                  <Field
                    accessibilityLabel="장소 메모 입력"
                    value={memoDraft}
                    onChangeText={setMemoDraft}
                    placeholder="영업시간, 예약 번호, 먹고 싶은 메뉴"
                    multiline
                    autoFocus
                    style={{ minHeight: 82 }}
                  />
                  <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
                    <TossPressable
                      onPress={cancelMemo}
                      style={{
                        paddingHorizontal: 12,
                        minHeight: 44,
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
                        minHeight: 44,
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
                  {memoText.trim() || "아직 메모가 없어요."}
                </Text>
              )}
            </View>

            {/* 하단 주요 CTA */}
            {!editingMemo && (isItem ? (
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
                  title={`${mapLabel} 열기`}
                  icon="external-link"
                  onPress={() => directions.openMap(mapUrl)}
                  style={{ flex: 1.25, minHeight: 48, borderRadius: 14, paddingHorizontal: 10 }}
                />
              </View>
            ) : (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <TossButton
                  title={`${mapLabel} 보기`}
                  icon="external-link"
                  onPress={() => directions.openMap(mapUrl)}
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
                    style={{ flex: 1.25, minHeight: 48, borderRadius: 14, paddingHorizontal: 10 }}
                  />
                )}
              </View>
            ))}
          </ScrollView>
    </Sheet>
  );
}
