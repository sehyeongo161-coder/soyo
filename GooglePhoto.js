import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TossButton, TossPressable, theme } from "./ui";
import { searchApiBase, searchApiHeaders } from "./PlaceSearch";

const { placePhotoPath, googlePlaceKey, isOverseasTrip } = require("./model");
const { GOOGLE_PHOTO_MONTHLY_LIMIT, photoMonth, nextPhotoMonth, ownPhotoUse, photoUsed } = require("./googlePhotoUse");

const caption = { fontSize: 12, color: theme.inkSub };
const linkText = { fontSize: 12, fontWeight: "700", color: theme.greenDark };
const linkStyle = { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6 };

// 앱이 켜진 동안만 두는 요청과 결과(여행 id + 장소 지문). 디스크에는 저장하지 않는다.
// 실패(error)와 한도(limit)는 화면에 알리려고 남기고, 다시 펼치거나 창을 다시 열면 지우고 다시 시도한다.
const cache = new Map();
const listeners = new Set();
let pending = 0;
const notify = () => listeners.forEach(listener => listener());
const subscribe = listener => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const put = (id, result) => {
  cache.set(id, result);
  notify();
};

const DEVICE_KEY = "soyo.device.v1";
let device;
// 횟수를 기기별로 세기 위한 무작위 번호. 한 번 만들어 두고 계속 쓴다.
function photoDeviceId() {
  device ||= (async () => {
    try {
      const saved = await AsyncStorage.getItem(DEVICE_KEY);
      if (/^[a-z0-9]+$/.test(saved || "")) return saved;
    } catch {}
    const made = Math.random().toString(36).slice(2, 12) || "device";
    try {
      await AsyncStorage.setItem(DEVICE_KEY, made);
    } catch {}
    return made;
  })();
  return device;
}

// 이 기기 횟수는 여행과 별도로 기기 저장소에도 둔다. 처음 쓸 때 읽어 메모리에 채운다.
const USE_KEY = "soyo.googlePhotos.v1";
let local = null, localLoad, writes = Promise.resolve();
async function savedUse() {
  try {
    return JSON.parse(await AsyncStorage.getItem(USE_KEY));
  } catch {
    return null;
  }
}
function loadPhotoUse() {
  localLoad ||= (async () => {
    const deviceId = await photoDeviceId();
    const saved = await savedUse();
    local = { deviceId, month: saved?.month, count: saved?.count };
    notify();
  })();
  return localLoad;
}
const usedNow = state => local ? photoUsed(state, local.deviceId, photoMonth(), local) : 0;
// 1장을 더 세고 여행에 기록할 값을 돌려준다. 저장소의 읽고 쓰기는 한 번에 하나씩 한다.
export function countPhoto(getState) {
  const done = writes.then(async () => {
    await loadPhotoUse();
    const saved = await savedUse();
    const month = photoMonth(), { deviceId } = local;
    const own = ownPhotoUse(getState(), deviceId, month, saved, local) + 1;
    local = { deviceId, month, count: own };
    notify();
    try {
      await AsyncStorage.setItem(USE_KEY, JSON.stringify({ month, count: own }));
    } catch {}
    return { deviceId, month, own };
  });
  writes = done.catch(() => {});
  return done;
}

// 창을 닫아도 중단하지 않는다. 구글 횟수는 이미 쓰이므로 끝까지 받아 센다.
async function load(id, path, onData) {
  pending++;
  put(id, { status: "loading" });
  const controller = new AbortController();
  // 서버는 번호 조회, 장소 찾기, 사진 받기에 각각 10초까지 쓴다. 먼저 끊으면 사진 횟수만 줄어든다.
  const timeout = setTimeout(() => controller.abort(), 32000);
  let result, report;
  try {
    const base = searchApiBase();
    if (!base) throw Error("여기서는 사진을 볼 수 없어요.");
    const response = await fetch(base + path, {
      signal: controller.signal,
      ...searchApiHeaders(),
    });
    let data;
    try {
      data = await response.json();
    } catch {
      throw Error("사진 서버에 연결하지 못했어요.");
    }
    if (response.ok || data.counted) report = data;
    if (!response.ok) throw Error(data.message || "사진을 불러오지 못했어요.");
    result = data.photo ? { status: "done", photo: data.photo, name: data.name } : { status: "empty" };
  } catch (err) {
    // 시간이 넘은 요청은 서버가 이미 사진을 받았을 수 있어 센다.
    if (controller.signal.aborted) report = { counted: true };
    result = {
      status: "error",
      message: controller.signal.aborted
        ? "사진을 불러오는 게 지연되고 있어요."
        : err.message || "사진을 불러오지 못했어요.",
    };
  }
  clearTimeout(timeout);
  // 횟수 기록이 실패해도 받은 사진은 보여 준다. pending을 줄이기 전에 센다.
  try {
    if (report) await onData?.(report);
  } catch {}
  pending--;
  put(id, result);
}

// 펼쳐진(open) 창(visible)이면 요청한다. 자동 표시(auto)는 0.4초 안에 닫으면 요청하지 않는다.
export function useGooglePhoto({ trip, place, open, auto, visible, state, onData }) {
  const [attempt, setAttempt] = useState(0);
  const id = place && isOverseasTrip(trip) ? trip.id + "|" + googlePlaceKey(trip, place) : "";
  const result = useSyncExternalStore(subscribe, () => cache.get(id), () => undefined);
  const ready = !!useSyncExternalStore(subscribe, () => local, () => null);
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { trip, place, state, onData };
  });
  const wanted = !!id && open && visible;
  useEffect(() => {
    if (!wanted || ["loading", "done", "empty"].includes(cache.get(id)?.status)) return;
    // 이 기기 횟수를 읽기 전에는 요청하지 않는다.
    if (!ready) {
      loadPhotoUse();
      return;
    }
    const full = () => usedNow(latest.current.state) + pending >= GOOGLE_PHOTO_MONTHLY_LIMIT;
    if (full()) {
      put(id, { status: "limit" });
      return;
    }
    cache.delete(id);
    notify();
    const timer = setTimeout(() => {
      if (cache.get(id)?.status === "loading") return;
      if (full()) put(id, { status: "limit" });
      else load(id, placePhotoPath(latest.current.trip, latest.current.place), latest.current.onData);
    }, auto ? 400 : 0);
    return () => clearTimeout(timer);
  }, [wanted, id, auto, ready, attempt]);
  return {
    result,
    used: place ? usedNow(state) : 0,
    shown: !!id && open && !(auto && result?.status === "empty"),
    retry: () => setAttempt(n => n + 1),
    fail: () => put(id, { status: "error", message: "사진을 불러오지 못했어요." }),
  };
}

// 장소 정보에서 보여 줄 구글 사진 1장.
export default function GooglePhoto({ result, used, onImageError, onRetry, searchUrl, openUrl }) {
  if (!result || result.status === "loading")
    return (
      <View style={{ width: "100%", aspectRatio: 4 / 3, alignItems: "center", justifyContent: "center", gap: 8, borderRadius: 16, backgroundColor: theme.surfaceTint }}>
        <ActivityIndicator color={theme.greenDark} />
        <Text accessibilityLiveRegion="polite" style={caption}>구글 사진을 찾고 있어요.</Text>
      </View>
    );

  if (result.status !== "done")
    return (
      <View style={{ backgroundColor: theme.surfaceTint, borderRadius: 16, padding: 16, gap: 10 }}>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: theme.inkSub, lineHeight: 20 }}>
          {result.status === "empty" ? "구글에서 사진을 찾지 못했어요."
            : result.status === "limit" ? `이번 달 구글 사진을 다 봤어요. ${nextPhotoMonth(photoMonth())}월에 다시 볼 수 있어요.`
            : result.message}
        </Text>
        {result.status === "error" && <TossButton small title="사진 다시 시도" onPress={onRetry} />}
        <TossButton small title="구글에서 찾아보기" icon="external-link" onPress={() => openUrl(searchUrl)} />
      </View>
    );

  const { photo, name } = result;
  const ratio = photo.width / photo.height;
  return (
    <View style={{ gap: 6 }}>
      {!!name && <Text style={caption}>{name}</Text>}
      <Image
        source={{ uri: photo.uri }}
        resizeMode="cover"
        accessibilityLabel={`${name || "장소"} 구글 사진`}
        onError={onImageError}
        style={{
          width: "100%",
          aspectRatio: ratio > 0 ? Math.min(1.8, Math.max(1, ratio)) : 4 / 3,
          borderRadius: 16,
          backgroundColor: theme.inputBg,
        }}
      />
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 }}>
        {photo.authors.map((author, i) => (
          <TossPressable
            key={i}
            accessibilityRole="link"
            accessibilityLabel={`사진 작성자 ${author.name}`}
            disabled={!author.uri}
            onPress={() => openUrl(author.uri)}
            style={linkStyle}
          >
            {!!author.avatar && (
              <Image source={{ uri: author.avatar }} style={{ width: 20, height: 20, borderRadius: 10 }} />
            )}
            <Text style={caption}>사진: {author.name}</Text>
          </TossPressable>
        ))}
        <Text style={caption}>Google Maps</Text>
        {!!photo.link && (
          <TossPressable
            accessibilityRole="link"
            accessibilityLabel="구글 지도에서 원본 보기"
            onPress={() => openUrl(photo.link)}
            style={linkStyle}
          >
            <Text style={linkText}>구글 지도에서 원본 보기</Text>
          </TossPressable>
        )}
      </View>
      <Text style={{ fontSize: 11, color: theme.gray }}>{`이번 달 구글 사진 ${used} / ${GOOGLE_PHOTO_MONTHLY_LIMIT}장`}</Text>
    </View>
  );
}
