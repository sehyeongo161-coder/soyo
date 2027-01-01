import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Image, Platform, ScrollView, Text, View, useWindowDimensions } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Svg, { G, Path } from "react-native-svg";
import { theme, outline, cardShadow, CategoryStrip, SegmentedControl, useWebKeyboardInsets, TossPressable, Field, AppIcon as Icon } from "./ui";
import { Strip, display } from "./TravelArt";
import { CategoryBadge } from "./CategoryIcon";
import { KeepWhileClosing, PageIn, Sheet, reducedMotion } from "./motion";
import { usePhotoUrl } from "./usePhotoUrl";
import { reverseGeocode } from "./photoStore";
const { NO_PLACE, photoReference, nearestFirst, photoRoute, photoPlaces, itineraryPhotoPlaces, filterPhotoPlaces, stopPrints, resolveRouteTarget, nextPhotoIdAfterMove, distanceText, spotKey } = require("./routeStops");
const { placeCategoryOrder } = require("./model");
const { PHOTO_OWNERS, ALL_PHOTOS, photoOwner } = require("./photos");

const WEB = Platform.OS === "web";
const ROW = 176, TOP = 78, PRINT = 104;
// 둘의 사진은 스크랩북에 툭 놓은 것처럼 위아래로 어긋나고 살짝 겹치게 둔다(앞이 위, 뒤가 아래이면서 위에 덮인다).
const PAIR_OVERLAP = 8, PAIR_STAGGER = 13, PAIR_TILT = ["-5deg", "4deg"];
// 팝업 아래 사진 목록의 한 칸 크기와 간격.
const STRIP = 52, STRIP_GAP = 8;
const print = {
  backgroundColor: "#FFFEF9", ...outline, borderRadius: 4,
  ...(Platform.OS === "web" ? { boxShadow: "2px 3px 0 #4A382B" } : { elevation: 3 }),
};
const text = (fontSize, color = theme.ink, fontWeight = "700") => ({ fontSize, color, fontWeight });
const clockOf = photo => String(photo?.takenAt || "").slice(11, 16);
const LOOKING = "장소 이름 확인 중";
const nameOf = stop => stop.name || (stop.looking ? LOOKING : "사진 찍은 곳");
const timeOf = photos => {
  const times = photos.map(clockOf).filter(Boolean);
  return !times.length ? "" : times[0] === times[times.length - 1] ? times[0] : `${times[0]}~${times[times.length - 1]}`;
};

function tapeVisual(owner) {
  const second = owner === PHOTO_OWNERS[1];
  return {
    rotate: second ? "4deg" : "-4deg",
    fill: !owner ? theme.gold : second ? "#FFAB97" : theme.mint,
  };
}

function RouteTape({ owner, width = 44, height = 13, top = -7 }) {
  const { rotate, fill } = tapeVisual(owner);
  return <View pointerEvents="none" style={{
    position: "absolute", top, alignSelf: "center", transform: [{ rotate }],
  }}>
    <Svg width={width} height={height} viewBox="0 0 62 18" aria-hidden>
      <G opacity={0.94}>
        <Path d="M1 1H61L59 5L61 9L59 13L61 17H1L3 13L1 9L3 5Z"
          fill={fill} stroke="#685237" strokeWidth={1} />
        <Path d="M5 16L14 2M16 16L25 2M27 16L36 2M38 16L47 2M49 16L58 2"
          fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={3} />
      </G>
    </Svg>
  </View>;
}

function TapeLegendItem({ owner, label }) {
  const { fill } = tapeVisual(owner);
  return <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
    <Svg width={20} height={8} viewBox="0 0 62 18" aria-hidden>
      <G opacity={0.94}>
        <Path d="M1 1H61L59 5L61 9L59 13L61 17H1L3 13L1 9L3 5Z"
          fill={fill} stroke="#685237" strokeWidth={1.6} />
        <Path d="M5 16L14 2M16 16L25 2M27 16L36 2M38 16L47 2M49 16L58 2"
          fill="none" stroke="white" strokeOpacity={0.55} strokeWidth={4} />
      </G>
    </Svg>
    <Text style={text(11.5, theme.inkSub, "700")}>{label}</Text>
  </View>;
}

const NAMES_KEY = "soyo.spot-names.v2";
const readNames = () => AsyncStorage.getItem(NAMES_KEY).then(raw => JSON.parse(raw)).catch(() => null)
  .then(saved => saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {});
// 일정에 없는 지점의 이름은 볼 때 찾아 이 기기에만 기억한다. 공동 기록에 나중에 써넣으면 그사이 상대가 지운 사진이 되살아난다.
// 찾은 이름은 메모리에도 남겨 경로를 다시 열 때 바로 보여 준다.
const knownNames = new Map();
// 값이 없으면 찾는 중, 빈 문자열이면 찾지 못한 것이다.
function useSpotNames(sections) {
  const [names, setNames] = useState(() => Object.fromEntries(knownNames));
  const wanted = sections.flatMap(x => x.stops).filter(x => !x.name && x.p).map(x => spotKey(x.p)).join("|");
  useEffect(() => {
    if (!wanted) return undefined;
    let alive = true;
    (async () => {
      // 다른 탭이 먼저 찾아 둔 이름도 화면에 반영한다.
      const known = await readNames();
      for (const [spot, name] of Object.entries(known)) if (name) knownNames.set(spot, name);
      if (!alive) return;
      setNames(prev => ({ ...prev, ...Object.fromEntries(knownNames) }));
      for (const spot of new Set(wanted.split("|"))) {
        if (knownNames.has(spot)) {
          // 먼저 떠난 화면의 조회가 그사이 찾아 둔 이름일 수 있다.
          setNames(prev => ({ ...prev, [spot]: knownNames.get(spot) }));
          continue;
        }
        let result = "";
        try { result = await reverseGeocode(spot.split(",").map(Number), { detailed: true }); } catch {}
        const name = (typeof result === "string" ? result : result?.temporary) || "";
        // 임시 이름은 남기지 않아야 다음에 열 때 정확한 이름을 다시 찾는다.
        if (name && typeof result === "string") knownNames.set(spot, name);
        if (!alive) return;
        setNames(prev => ({ ...prev, [spot]: name }));
        if (!name || typeof result !== "string") continue;
        known[spot] = name;
        await AsyncStorage.setItem(NAMES_KEY, JSON.stringify(known)).catch(() => {});
      }
    })();
    return () => { alive = false; };
  }, [wanted]);
  return names;
}

// 글자 없이 이름 한 줄과 같은 높이를 차지하는 자리 표시.
function NameSkeleton({ style, align = "flex-start" }) {
  return <View accessibilityLabel={LOOKING} style={{ alignSelf: "stretch", justifyContent: "center", alignItems: align }}>
    <Text aria-hidden style={style}>{"\u00a0"}</Text>
    <View style={{ position: "absolute", width: 88, maxWidth: "100%", height: 12, borderRadius: 6, backgroundColor: theme.line }} />
  </View>;
}

function Thumb({ id, canDownload, fit = "cover" }) {
  const { url, missing } = usePhotoUrl(id, "thumb", canDownload);
  if (url) return <Image source={{ uri: url }} resizeMode={fit} style={{ width: "100%", height: "100%" }} />;
  return missing ? <Icon name="cloud-offline-outline" size={20} color={theme.gray} /> : <ActivityIndicator size="small" color={theme.gray} />;
}

// 지점은 왼쪽과 오른쪽에 번갈아 놓고, 그 사이를 구불구불한 길로 잇는다.
function Road({ stops, width, canDownload, onOpen }) {
  // 둘의 사진이 섞인 지점은 두 장을 놓는다. 좁은 화면에서는 이름 자리를 남기려고 줄인다.
  const pairSize = Math.max(64, Math.min(PRINT, Math.floor((width - 128) / 2.3)));
  const shape = stop => {
    const prints = stopPrints(stop.photos), pair = prints.length > 1, size = pair ? pairSize : PRINT;
    return { prints, pair, size, box: pair ? size * 2 - PAIR_OVERLAP : size };
  };
  const at = i => {
    const edge = shape(stops[i]).box / 2 + 14;
    return { x: stops.length === 1 ? width / 2 : i % 2 ? width - edge : edge, y: TOP + i * ROW };
  };
  const height = TOP + (stops.length - 1) * ROW + 84;
  const road = stops.map((_, i) => {
    const b = at(i);
    if (!i) return `M${b.x} ${b.y}`;
    const a = at(i - 1), bend = ROW * 0.62;
    return `C${a.x} ${a.y + bend} ${b.x} ${b.y - bend} ${b.x} ${b.y}`;
  }).join(" ");
  // 지점이 하나면 이름을 사진 아래에 두므로 그만큼 높이를 늘린다.
  const aloneExtra = stops.length === 1 ? 56 + (shape(stops[0]).pair ? PAIR_STAGGER : 0) : 0;
  return <View style={{ height: height + aloneExtra }}>
    <Svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }} aria-hidden>
      <Path d={road} fill="none" stroke={theme.ink} strokeWidth={19} strokeLinecap="round" />
      <Path d={road} fill="none" stroke={theme.gold} strokeWidth={15} strokeLinecap="round" />
      <Path d={road} fill="none" stroke="#FFFEF9" strokeWidth={2.5} strokeLinecap="round" strokeDasharray="9 10" />
    </Svg>
    {stops.map((stop, i) => {
      const { x, y } = at(i), right = i % 2 === 1, alone = stops.length === 1;
      const count = stop.photos.length, time = timeOf(stop.photos), { prints, pair, size, box } = shape(stop);
      return <React.Fragment key={stop.key}>
        {i > 0 && stop.km !== null && stop.km >= 0.01 && <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: y - ROW / 2 - 12, alignItems: "center" }}>
          <View style={{ backgroundColor: theme.surface, borderWidth: 1.4, borderColor: theme.ink, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 3 }}>
            <Text style={text(11.5)}>{distanceText(stop.km)}</Text>
          </View>
        </View>}
        {prints.map((group, n) => <TossPressable key={group.owner} accessibilityLabel={`${nameOf(stop)}, ${group.owner ? group.owner + " " : ""}사진 ${group.photos.length}장 보기`} onPress={() => onOpen(stop, group.photos[0].id)} scaleTo={0.95}
          style={{ position: "absolute", left: x - box / 2 + n * (size - PAIR_OVERLAP), top: y - size / 2 + (pair ? (n ? PAIR_STAGGER : -PAIR_STAGGER) : 0), width: size, height: size + 6 }}>
          {group.photos.length > 1 && <View style={{ ...print, position: "absolute", width: size, height: size, transform: [{ rotate: (pair ? n : right) ? "-7deg" : "7deg" }] }} />}
          <View style={{ ...print, width: size, height: size, padding: 6, transform: [{ rotate: pair ? PAIR_TILT[n] : right ? "2deg" : "-2deg" }] }}>
            <View style={{ flex: 1, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}>
              <Thumb id={group.photos[0].id} canDownload={canDownload} />
            </View>
          </View>
          <RouteTape owner={group.owner} width={44} height={13} top={-7} />
        </TossPressable>)}
        <TossPressable accessibilityLabel={`${nameOf(stop)} 사진 ${count}장 열기`} onPress={() => onOpen(stop)} scaleTo={0.98}
          style={alone
            ? { position: "absolute", left: 12, right: 12, top: y + PRINT / 2 + (pair ? PAIR_STAGGER : 0) + 14, alignItems: "center", gap: 2 }
            : { position: "absolute", top: y - 32, ...(right ? { left: 6, right: box + (pair ? 26 : 36), alignItems: "flex-end" } : { left: box + (pair ? 26 : 36), right: 6 }), gap: 2 }}>
          {stop.looking ? <NameSkeleton align={alone ? "center" : right ? "flex-end" : "flex-start"} style={{ ...text(15, theme.ink, "800"), lineHeight: 20 }} />
            : <Text numberOfLines={2} style={{ ...text(15, theme.ink, "800"), lineHeight: 20, textAlign: alone ? "center" : right ? "right" : "left", backgroundColor: theme.bg, borderRadius: 6, paddingHorizontal: 4 }}>{nameOf(stop)}</Text>}
          <Text style={{ ...text(12, theme.inkSub), paddingHorizontal: 4 }}>{[time, `${count}장`].filter(Boolean).join(", ")}</Text>
          {stop.guess && <Text style={{ ...text(11, theme.gray, "600"), paddingHorizontal: 4 }}>일정 시간으로 짐작했어요</Text>}
        </TossPressable>
      </React.Fragment>;
    })}
  </View>;
}

// 여행을 마무리하는 자리. 콜라주가 잘리지 않게 사진 전체를 크게 보여 준다.
function Keepsakes({ photos, width, canDownload, onOpen }) {
  const gap = 18, columns = Math.min(photos.length, width >= 700 ? 4 : width >= 520 ? 3 : 2);
  const size = Math.min(photos.length === 1 ? 280 : 230, Math.floor((width - 12 - gap * (columns - 1)) / columns));
  return <View style={{ gap: 18 }}>
    <Strip title="여행 조각" code="MEMORIES" icon="camera" color={theme.mint} />
    <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap, paddingBottom: 8 }}>
      {photos.map((photo, i) => {
        const who = photoOwner(photo);
        return <TossPressable key={photo.id} accessibilityLabel={`${who ? who + " " : ""}여행 조각 ${i + 1} 보기`} onPress={() => onOpen(photo.id)} scaleTo={0.97}
          style={{ width: size, height: size + 8 }}>
          <View style={{ ...print, width: size, height: size, padding: 8, transform: [{ rotate: i % 2 ? "1.5deg" : "-1.5deg" }] }}>
            <View style={{ flex: 1, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}>
              <Thumb id={photo.id} canDownload={canDownload} fit="contain" />
            </View>
          </View>
          <RouteTape owner={who} width={58} height={17} top={-9} />
        </TossPressable>;
      })}
    </View>
  </View>;
}

// 창이 닫히면 함께 사라져 큰 사진을 계속 들고 있지 않는다.
function PopupPhoto({ id, canDownload }) {
  const { url, missing } = usePhotoUrl(id, "full", canDownload);
  const small = usePhotoUrl(id, "thumb", canDownload);
  const src = url || small.url;
  // 다른 사진으로 넘기거나 사진이 처음 보일 때만 움직인다. 작은 사진이 큰 사진으로 바뀔 때는 그대로 둔다.
  return <PageIn trigger={id + (src ? ":shown" : "")} style={{ width: "100%", height: "100%", alignItems: "center", justifyContent: "center" }}>
    {src ? <Image key={id} accessibilityLabel="여행 사진" source={{ uri: src }} resizeMode="contain" style={{ width: "100%", height: "100%" }} />
      : missing ? <Text style={{ ...text(13, theme.gray), textAlign: "center" }}>아직 사진을 가져오지 못했어요.</Text> : <ActivityIndicator color={theme.gray} />}
  </PageIn>;
}

export function PhotoPlacePicker({ trip, photo, day, onPick, onCancel, batch, bottom = false, chromeOffset = 0 }) {
  const { height } = useWindowDimensions();
  const [source, setSource] = useState("장소");
  const [query, setQuery] = useState("");
  const insets = useWebKeyboardInsets();
  // 웹에서 visualViewport가 있으면 useWindowDimensions().height가 이미 키보드를 뺀 가시 높이다.
  const hasVisualViewport = WEB && typeof window !== "undefined" && !!window.visualViewport;
  const available = hasVisualViewport ? height : height - insets.top - insets.bottom;
  const schedule = source === "일정";
  const [category, setCategory] = useState("전체");
  const count = batch?.length;
  const mixed = batch?.some(p => p.stop !== photo.stop);
  const { gps, borrowed } = useMemo(() => photoReference(trip, batch || [photo]), [trip, batch, photo]);
  const choices = useMemo(() => nearestFirst(photoPlaces(trip, day, photo.stop), gps), [trip, day, gps, photo.stop]);
  const categories = placeCategoryOrder.filter(type => choices.some(p => p.category === type));
  const current = !schedule && categories.length > 1 && categories.includes(category) ? category : "전체";
  const items = useMemo(() => schedule ? itineraryPhotoPlaces(trip) : [], [trip, schedule]);
  const visible = filterPhotoPlaces(schedule ? items : choices, query, current);
  const searching = !!query.trim();
  const showTypes = !schedule && categories.length > 1 && (available >= 450 || current !== "전체");
  const orderHint = schedule || !choices.length ? "" : borrowed ? "비슷한 시간 사진에서 가까운 순" : gps ? (count > 1 ? "위치가 있는 첫 사진에서 가까운 순" : "사진 찍은 곳에서 가까운 순") : "위치 정보가 없는 사진이에요";
  const hint = [count > 1 ? `사진 ${count}장` : "", orderHint].filter(Boolean).join(", ");
  const showHint = !!hint && available >= 450;
  const chrome = (bottom ? 216 : 196) + chromeOffset + (showTypes ? 52 : 0) + (showHint ? 22 : 0);
  const picked = choices.find(x => x.key === photo.stop || x.itemIds?.includes(photo.stop));
  return <View style={{ backgroundColor: theme.surface, borderRadius: 14, padding: 10, gap: 6,
    ...(bottom && insets.bottom ? { transform: [{ translateY: -insets.bottom }] } : null) }}>
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
      <SegmentedControl options={["일정", "장소"]} value={source} onChange={setSource} style={{ flex: 1, marginRight: 8 }} />
      <TossPressable accessibilityLabel="장소 선택 취소" onPress={onCancel} style={{ minHeight: 44, minWidth: 44, justifyContent: "center" }}>
        <Text style={text(14, theme.greenDark)}>취소</Text>
      </TossPressable>
    </View>
    <Field icon="search" accessibilityLabel="장소명, 주소, 메모 검색" placeholder="장소명, 주소, 메모 검색"
      value={query} onChangeText={setQuery} autoCorrect={false} returnKeyType="search"
      onClear={() => setQuery("")} clearLabel="검색어 지우기" />
    {showHint && <Text numberOfLines={1} style={text(12, theme.inkSub)}>{hint}</Text>}
    {showTypes && <CategoryStrip gap={6}>
      {["전체", ...categories].map(type => <TossPressable key={type} accessibilityLabel={type + " 장소 보기"}
        accessibilityState={{ selected: current === type }} onPress={() => setCategory(type)}
        style={{ minHeight: 42, justifyContent: "center", paddingHorizontal: 13, borderRadius: 20,
          backgroundColor: current === type ? theme.gold : theme.surfaceTint }}>
        <Text style={text(13, current === type ? theme.ink : theme.inkSub)}>{type}</Text>
      </TossPressable>)}
    </CategoryStrip>}
    <ScrollView key={source + current + query} keyboardShouldPersistTaps="handled"
      style={{ maxHeight: Math.max(64, Math.min(360, available - chrome)) }} nestedScrollEnabled>
      {!searching && !schedule && <View style={{ flexDirection: "row", gap: 8, paddingBottom: 6 }}>
        {[["", "자동으로 찾기", "locate"], [NO_PLACE, "장소 없음", "images-outline"]].map(([key, name, icon]) => {
          const active = !mixed && key === (picked?.key || photo.stop || "");
          return <TossPressable key={name} accessibilityLabel={name} accessibilityState={{ selected: active }} onPress={() => onPick(key || undefined, name)}
            style={{ flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 44, borderRadius: 12,
              backgroundColor: active ? theme.greenSoft : theme.surfaceTint }}>
            <Icon name={active ? "check-circle" : icon} size={17} color={theme.greenDark} />
            <Text numberOfLines={1} style={text(13, active ? theme.greenDark : theme.inkSub)}>{name}</Text>
          </TossPressable>;
        })}
      </View>}
      {visible.map(place => {
        const active = !mixed && place.key === (picked?.key || photo.stop || "");
        const distance = Number.isFinite(place.km) ? (place.km < 0.01 ? "10m 이내" : distanceText(place.km)) : "";
        return <TossPressable key={place.row || place.key} accessibilityState={{ selected: active }}
          accessibilityLabel={[place.when, place.category, place.name, place.memo, place.address, distance].filter(Boolean).join(" ")}
          onPress={() => onPick(place.key, place.name)}
          style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 54, paddingHorizontal: 10, paddingVertical: 9, borderRadius: 12,
            backgroundColor: active ? theme.greenSoft : theme.surface }}>
          <CategoryBadge type={place.category || "기타"} size={32} radius={10} />
          <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
            {!!place.when && <Text style={text(11.5, theme.greenDark)}>{place.when}</Text>}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Text numberOfLines={1} style={{ ...text(14), flexShrink: 1 }}>{place.name}</Text>
              {!!place.category && (
                <Text style={text(11, theme.gray, "600")}>{place.category}</Text>
              )}
            </View>
            {!!place.memo && <Text numberOfLines={2} style={{ ...text(12.5, theme.inkSub, "600"), lineHeight: 17 }}>{place.memo}</Text>}
            {!!place.address && <Text numberOfLines={1} style={text(11.5, theme.gray, "500")}>{place.address}</Text>}
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexShrink: 0 }}>
            {!!distance && <Text style={text(12, theme.inkSub)}>{distance}</Text>}
            {active && <Icon name="check-circle" size={18} color={theme.greenDark} />}
          </View>
        </TossPressable>;
      })}
      {!visible.length && <Text style={{ ...text(13, theme.gray), padding: 10 }}>{searching ? "검색 결과가 없어요." : schedule ? "일정에 등록한 장소가 없어요." : "장소 탭에 저장한 곳이 여기에 표시돼요."}</Text>}
    </ScrollView>
  </View>;
}

function Popup(props) {
  return props.group && props.group.photos.length > 0 ? <PopupBody {...props} /> : null;
}

function ownerChipStyle(who) {
  if (who === PHOTO_OWNERS[0]) return { bg: "#DFF3EC", border: "#9CDECA", fg: theme.greenDark };
  if (who === PHOTO_OWNERS[1]) return { bg: "#FFE8DF", border: "#FFAB97", fg: "#9A3D2C" };
  return { bg: theme.surfaceTint, border: theme.line, fg: theme.inkSub };
}

// 지점을 누르면 그 장소의 사진들만 폴라로이드 스크랩북처럼 펼쳐 본다.
function PopupBody({ visible, group, photoId, canDownload, onSelectPhoto, onClose, onExpand, trip, onChange }) {
  const [editing, setEditing] = useState("");
  const { width, height } = useWindowDimensions();
  const { section, stop, photos } = group;
  const found = photos.findIndex(p => p.id === photoId);
  const index = found >= 0 ? found : 0;
  const photo = photos[index];
  const who = photoOwner(photo);
  const chip = ownerChipStyle(who);
  const picking = editing === photo.id;
  const insets = useWebKeyboardInsets(visible && picking);
  const w = Math.min(width - 28, 440);
  const multi = photos.length > 1;
  const side = Math.max(140, Math.min(w - 50, height - (multi ? 330 : 265)));
  const tilt = who === PHOTO_OWNERS[1] ? "1.1deg" : who === PHOTO_OWNERS[0] ? "-1.1deg" : "0deg";

  useEffect(() => {
    if (!WEB || !visible || picking || !multi) return;
    const onKey = (event) => {
      if (event.key === "ArrowLeft" && index > 0) {
        event.preventDefault();
        onSelectPhoto(photos[index - 1].id);
      } else if (event.key === "ArrowRight" && index < photos.length - 1) {
        event.preventDefault();
        onSelectPhoto(photos[index + 1].id);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [visible, picking, multi, index, photos, onSelectPhoto]);

  // 사진을 넘기면 아래 목록도 지금 사진이 가운데 오게 따라간다. 처음 열 때는 움직임 없이 맞춘다.
  const strip = useRef(null);
  const stripShown = useRef(false);
  useLayoutEffect(() => {
    if (picking || !multi) { stripShown.current = false; return; }
    const step = STRIP + STRIP_GAP, view = w - 34;
    const end = Math.max(0, photos.length * step - STRIP_GAP + 8 - view);
    const x = Math.max(0, Math.min(end, 4 + index * step + STRIP / 2 - view / 2));
    strip.current?.scrollTo({ x, y: 0, animated: stripShown.current && !reducedMotion() });
    stripShown.current = true;
  }, [index, photos.length, picking, multi, w]);

  const back = picking ? () => setEditing("") : onClose;
  const navArrow = (label, icon, next, posStyle) => (
    <TossPressable
      accessibilityLabel={label}
      disabled={!photos[next]}
      onPress={() => onSelectPhoto(photos[next].id)}
      hoverBg="#FFF3CE"
      scaleTo={0.92}
      style={{
        position: "absolute",
        top: "44%",
        width: 38,
        height: 38,
        borderRadius: 19,
        ...outline,
        backgroundColor: "rgba(255,254,249,0.95)",
        alignItems: "center",
        justifyContent: "center",
        opacity: photos[next] ? 1 : 0.28,
        zIndex: 5,
        ...(WEB ? { boxShadow: "0 2px 8px rgba(57,47,38,0.18)" } : { elevation: 4 }),
        ...posStyle,
      }}
    >
      <Icon name={icon} size={18} color={theme.ink} />
    </TossPressable>
  );

  return <Sheet visible={visible} onClose={back} onDismiss={back} dismissLabel={picking ? "장소 목록 닫기" : "사진 팝업 바깥 눌러 닫기"}
    containerStyle={picking && (insets.top || insets.bottom) ? { paddingTop: insets.top, paddingBottom: insets.bottom } : undefined}
    panelStyle={{
      width: w,
      backgroundColor: "#F8F0DF",
      borderWidth: 2,
      borderColor: theme.ink,
      borderRadius: 20,
      padding: 15,
      gap: 12,
      ...(WEB ? { boxShadow: "0 14px 34px rgba(38,29,21,0.34)" } : { elevation: 8 }),
    }}>
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
        {stop?.looking ? <NameSkeleton style={{ ...display, fontSize: 19 }} />
          : <Text numberOfLines={2} style={{ ...display, fontSize: 19 }}>{stop ? nameOf(stop) : section.keepsake ? "여행 조각" : "위치를 모르는 사진"}</Text>}
        <Text numberOfLines={1} style={text(12, theme.inkSub, "600")}>
          {[section.keepsake ? "" : section.label, stop ? `이 장소 사진 ${photos.length}장` : `${photos.length}장`].filter(Boolean).join(" / ")}
        </Text>
      </View>
      <TossPressable accessibilityLabel="사진 팝업 닫기" onPress={onClose} hoverBg="#E3D4B6"
        style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: "#EDE0C5", alignItems: "center", justifyContent: "center" }}>
        <Icon name="x" size={18} color={theme.ink} />
      </TossPressable>
    </View>

    {picking ? <PhotoPlacePicker chromeOffset={92} trip={trip} photo={photo} day={section.day} onCancel={() => setEditing("")}
      onPick={value => {
        const nextId = nextPhotoIdAfterMove(photos, photo.id);
        setEditing("");
        onChange(photo.id, { stop: value });
        if (nextId && nextId !== photo.id) onSelectPhoto(nextId);
      }} /> : <>
      <View style={{ position: "relative", paddingTop: 10, paddingHorizontal: multi ? 6 : 2 }}>
        {multi && navArrow("이전 사진", "chevron-left", index - 1, { left: -4 })}
        <View style={{
          ...print,
          padding: 9,
          paddingBottom: 11,
          gap: 9,
          transform: [{ rotate: tilt }],
          ...(WEB ? { boxShadow: "3px 5px 0 rgba(74,56,43,0.24)" } : { elevation: 4 }),
        }}>
          <RouteTape owner={who} width={58} height={17} top={-10} />
          <TossPressable
            accessibilityLabel="사진 전체 화면으로 보기"
            onPress={() => onExpand(photo.id)}
            scaleTo={0.99}
            style={{ height: side, borderRadius: 2, overflow: "hidden", backgroundColor: "#F2E9D8", alignItems: "center", justifyContent: "center" }}
          >
            <PopupPhoto id={photo.id} canDownload={canDownload} />
          </TossPressable>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingHorizontal: 2 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 7, flex: 1, minWidth: 0 }}>
              {!!who && (
                <View style={{ backgroundColor: chip.bg, borderWidth: 1, borderColor: chip.border, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 }}>
                  <Text style={text(11.5, chip.fg, "800")}>{who}</Text>
                </View>
              )}
              {!!clockOf(photo) && (
                <Text style={{ ...text(12.5, theme.inkSub, "700"), fontVariant: ["tabular-nums"] }}>{clockOf(photo)}</Text>
              )}
            </View>
            {multi && (
              <Text style={{ ...text(12, theme.inkSub, "800"), fontVariant: ["tabular-nums"] }}>{index + 1} / {photos.length}</Text>
            )}
          </View>
        </View>
        {multi && navArrow("다음 사진", "chevron-right", index + 1, { right: -4 })}
      </View>

      {multi && (
        <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ flexGrow: 1, justifyContent: "center", gap: STRIP_GAP, paddingTop: 6, paddingBottom: 4, paddingHorizontal: 4 }}>
          {photos.map((p, i) => {
            const active = i === index;
            const pOwner = photoOwner(p);
            const pFill = tapeVisual(pOwner).fill;
            return (
              <TossPressable
                key={p.id}
                accessibilityLabel={`${pOwner ? pOwner + " " : ""}사진 ${i + 1} 보기`}
                accessibilityState={{ selected: active }}
                onPress={() => onSelectPhoto(p.id)}
                scaleTo={0.94}
                style={{
                  width: STRIP,
                  height: STRIP,
                  borderRadius: 6,
                  backgroundColor: "#FFFEF9",
                  borderWidth: active ? 2 : 1.3,
                  borderColor: active ? theme.ink : "#C5B498",
                  padding: 3,
                  transform: [{ translateY: active ? -3 : 0 }],
                  ...(WEB && active ? { boxShadow: "0 3px 0 #FBD76E" } : null),
                }}
              >
                <View pointerEvents="none" style={{
                  position: "absolute",
                  top: -4,
                  alignSelf: "center",
                  width: 18,
                  height: 5,
                  borderRadius: 2,
                  backgroundColor: pFill,
                  borderWidth: 0.8,
                  borderColor: "#685237",
                  zIndex: 2,
                }} />
                <View style={{ flex: 1, borderRadius: 3, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}>
                  <Thumb id={p.id} canDownload={canDownload} />
                </View>
              </TossPressable>
            );
          })}
        </ScrollView>
      )}

      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, paddingTop: 2 }}>
        <TossPressable
          accessibilityLabel={stop ? "장소 변경" : "장소 지정"}
          onPress={() => setEditing(photo.id)}
          hoverBg="#F4EAD4"
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 40,
            paddingHorizontal: 12,
            borderRadius: 11,
            backgroundColor: "#FFFEF9",
            borderWidth: 1.2,
            borderColor: "#D7C7A9",
          }}
        >
          <Icon name="map-pin" size={15} color={theme.inkSub} />
          <Text style={text(12.5, theme.inkSub, "700")}>{stop ? "장소 변경" : "장소 지정"}</Text>
        </TossPressable>
        <TossPressable
          accessibilityLabel="전체 화면으로 보기"
          onPress={() => onExpand(photo.id)}
          hoverBg={theme.greenSoftHover}
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 5,
            minHeight: 40,
            paddingHorizontal: 13,
            borderRadius: 11,
            backgroundColor: theme.greenSoft,
            borderWidth: 1.2,
            borderColor: "#9CDECA",
          }}
        >
          <Icon name="maximize" size={14} color={theme.greenDark} />
          <Text style={text(12.5, theme.greenDark, "800")}>전체 화면</Text>
        </TossPressable>
      </View>
    </>}
  </Sheet>;
}

// 위치를 모르는 사진 상자의 오른쪽 위 작은 버튼.
function BoxButton({ label, icon, title, onPress }) {
  return <TossPressable accessibilityLabel={label} onPress={onPress} hoverBg="#EDDEBD"
    style={{ flexDirection: "row", alignItems: "center", gap: 5, minHeight: 34, paddingHorizontal: 10, borderRadius: 10, backgroundColor: theme.inputBg, borderWidth: 1, borderColor: theme.line }}>
    {!!icon && <Icon name={icon} size={14} color={theme.inkSub} />}
    <Text style={text(12, theme.inkSub)}>{title}</Text>
  </TossPressable>;
}

export default function PhotoRoute({ trip, owner, view, width, canDownload, onExpand, onChange, selecting, selectedIds, onTogglePhoto, onToggleGroup, onStartBatch }) {
  const route = useMemo(() => photoRoute(trip, owner, view), [trip, owner, view]);
  const names = useSpotNames(route);
  const sections = useMemo(() => route.map(section => ({
    ...section, stops: section.stops.map(stop => {
      if (stop.name || !stop.p) return stop;
      const name = names[spotKey(stop.p)];
      return { ...stop, name: name || "", looking: name === undefined };
    }),
  })), [route, names]);
  const [openTarget, setOpenTarget] = useState(null);
  const activeGroup = useMemo(() => resolveRouteTarget(sections, openTarget), [sections, openTarget]);
  const totalPhotos = sections.reduce((sum, s) => sum + s.stops.reduce((n, st) => n + st.photos.length, 0) + s.unplaced.length, 0);
  const days = sections.filter(s => !s.keepsake).length;
  const roadWidth = Math.min(width, 520);
  const totalStops = sections.reduce((sum, s) => sum + s.stops.length, 0);
  const totalKm = sections.reduce((sum, s) => sum + s.stops.reduce((d, st) => d + (st.km || 0), 0), 0);
  const routeSummary = [
    days ? `${days}일 기록` : "",
    totalStops ? `${totalStops}곳 발자취` : "",
    totalPhotos ? `사진 ${totalPhotos}장` : "",
    totalKm >= 0.01 ? `직선 ${distanceText(totalKm)}` : "",
  ].filter(Boolean).join(", ");
  const legendItems = owner === ALL_PHOTOS
    ? [
        { owner: PHOTO_OWNERS[0], label: PHOTO_OWNERS[0] },
        { owner: PHOTO_OWNERS[1], label: PHOTO_OWNERS[1] },
      ]
    : [{ owner, label: owner }];
  return <View style={{ gap: 22 }}>
    <View style={{ gap: 10 }}>
      <Strip title="여행 경로" code="PHOTO ROUTE" icon="compass" color={theme.gold} />
      {!!routeSummary && (
        <View style={{ ...cardShadow, backgroundColor: theme.surface, borderRadius: 13, paddingHorizontal: 14, paddingVertical: 11, gap: 8 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Icon name="map-pin" size={16} color={theme.greenDark} />
            <Text style={{ ...text(13, theme.inkSub), flex: 1, fontVariant: ["tabular-nums"] }}>{routeSummary}</Text>
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, paddingTop: 6, borderTopWidth: 1, borderColor: theme.line }}>
            <Text style={text(11.5, theme.gray, "600")}>테이프 구분</Text>
            {legendItems.map(item => <TapeLegendItem key={item.label} owner={item.owner} label={item.label} />)}
          </View>
        </View>
      )}
    </View>
    {sections.map(section => {
      if (section.keepsake) return <Keepsakes key={section.key} photos={section.unplaced} width={width} canDownload={canDownload}
        onOpen={photoId => setOpenTarget({ kind: "unplaced", sectionKey: section.key, photoId })} />;
      const km = section.stops.reduce((sum, s) => sum + (s.km || 0), 0);
      const allSelected = selecting && section.unplaced.every(p => selectedIds.has(p.id));
      return <View key={section.key} style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 2 }}>
          <Text style={{ ...display, fontSize: 18 }}>{section.label}</Text>
          <Text style={{ ...text(12.5, theme.inkSub), flex: 1 }}>{[section.stops.length ? `${section.stops.length}곳` : "", km >= 0.01 ? `직선으로 ${distanceText(km)}` : ""].filter(Boolean).join(", ")}</Text>
        </View>
        {section.stops.length > 0 && <View style={{ width: roadWidth, alignSelf: "center" }}>
          <Road stops={section.stops} width={roadWidth} canDownload={canDownload}
            onOpen={(stop, photoId = stop.photos[0].id) => setOpenTarget({ kind: "stop", sectionKey: section.key, stopKey: stop.key, photoId })} />
        </View>}
        {section.unplaced.length > 0 && <View style={{ borderWidth: 1.5, borderStyle: "dashed", borderColor: theme.gray, borderRadius: 12, padding: 12, gap: 10 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={{ ...text(13.5), flex: 1 }}>위치를 모르는 사진 {section.unplaced.length}장</Text>
            {selecting
              ? <BoxButton label={`${section.label} 위치를 모르는 사진 전체 ${allSelected ? "해제" : "선택"}`} title={allSelected ? "전체 해제" : "전체 선택"}
                onPress={() => onToggleGroup(section.unplaced.map(p => p.id), allSelected)} />
              : <BoxButton label="위치를 모르는 사진 여러 장 선택" icon="square-outline" title="선택" onPress={onStartBatch} />}
          </View>
          <Text style={{ ...text(12.5, theme.inkSub, "600"), lineHeight: 18 }}>{selecting ? "사진을 고른 뒤 아래 ‘장소 지정’을 눌러 주세요." : "사진을 눌러 찍은 장소를 고를 수 있어요. 콜라주나 기념사진은 ‘장소 없음’을 골라 주세요."}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, paddingTop: 6 }}>
            {section.unplaced.map((photo, i) => {
              const who = photoOwner(photo);
              const selected = selecting ? selectedIds.has(photo.id) : undefined;
              return <TossPressable key={photo.id} accessibilityLabel={`${who ? who + " " : ""}위치를 모르는 사진 ${i + 1} ${selecting ? "선택" : "보기"}`}
                accessibilityState={selecting ? { selected } : undefined}
                onPress={() => selecting ? onTogglePhoto(photo.id) : setOpenTarget({ kind: "unplaced", sectionKey: section.key, photoId: photo.id })}
                style={{ width: 68, height: 68, borderRadius: 4, borderWidth: 1.4, borderColor: theme.ink, backgroundColor: "#FFFEF9", padding: 4, alignItems: "center", justifyContent: "center" }}>
                <View style={{ width: "100%", height: "100%", overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: theme.surfaceTint }}>
                  <Thumb id={photo.id} canDownload={canDownload} />
                </View>
                <RouteTape owner={who} width={30} height={9} top={-5} />
                {selecting && <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 3, borderWidth: selected ? 3 : 0,
                  borderColor: theme.greenDark, backgroundColor: selected ? "rgba(23,84,76,0.18)" : "transparent", zIndex: 3 }}>
                  <View style={{ position: "absolute", right: 3, top: 3, width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center",
                    backgroundColor: selected ? theme.greenDark : "rgba(0,0,0,0.26)", borderColor: "#fff", borderWidth: 2 }}>
                    {selected && <Icon name="check" size={12} color="#fff" />}
                  </View>
                </View>}
              </TossPressable>;
            })}
          </View>
        </View>}
      </View>;
    })}
    {(WEB || !!activeGroup) && <KeepWhileClosing visible={!!activeGroup}><Popup visible={!!activeGroup} group={activeGroup} photoId={openTarget?.photoId} trip={trip} onChange={onChange} canDownload={canDownload}
      onSelectPhoto={id => setOpenTarget(prev => prev ? { ...prev, photoId: id } : prev)}
      onClose={() => setOpenTarget(null)}
      onExpand={id => {
        const order = activeGroup ? activeGroup.photos.map(p => p.id) : [id];
        setOpenTarget(null);
        onExpand(id, order);
      }} /></KeepWhileClosing>}
  </View>;
}
