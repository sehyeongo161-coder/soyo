import React, { useContext, useState } from "react";
import { Image, View, Text, Platform } from "react-native";
import { theme, TossPressable } from "./ui";
import { CategoryBadge, CategoryGlyph, getCategoryStyle } from "./CategoryIcon";
import { usePhotoUrl } from "./usePhotoUrl";
import { DragPress } from "./SortableItinerary";

const wrapText = Platform.OS === "web" ? { overflowWrap: "anywhere", wordBreak: "normal" } : null;
const fill = { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 };

// 사진을 못 읽었거나 읽는 중이면 아래에 깔린 분류 그림이 보인다.
function CoverPhoto({ id, online }) {
  const { url } = usePhotoUrl(id, "thumb", online);
  const [broken, setBroken] = useState("");
  if (!url || broken === url) return null;
  return <Image source={{ uri: url }} resizeMode="cover" onError={() => setBroken(url)} style={[fill, { width: "100%", height: "100%" }]} />;
}

export default function ItineraryRow({
  item, index, color, selected, state, coverId, photosOnline, onInspect,
}) {
  const press = useContext(DragPress);
  const memoText = item.memo == null ? "" : String(item.memo).trim();
  const timeText = typeof item.time === "string" ? item.time.trim() : item.time;
  const place = item.place || "이름 없는 장소";
  const detail = memoText || String(item.address || "").trim();
  const faded = !!state;
  return (
    <TossPressable
      {...press}
      accessibilityLabel={[
        `${index + 1}번째, ${place}`, timeText || "시간 미정", state, item.address,
        memoText ? `메모: ${memoText}` : "", "장소 정보 보기",
      ].filter(Boolean).join(". ")}
      onPress={onInspect}
      scaleTo={0.985}
      hoverBg={selected ? "#FCE08D" : "#FFF6DB"}
      pressBg={selected ? "#F6D77B" : "#F9EED7"}
      style={{
        flexDirection: "row", alignItems: "center", gap: 11, minHeight: 84,
        paddingVertical: 6, paddingLeft: 7, paddingRight: 12,
        borderWidth: 1, borderColor: selected ? color : theme.line, borderRadius: 12,
        backgroundColor: selected ? "#FFE7A0" : faded ? theme.inputBg : theme.surface,
      }}
    >
      <View pointerEvents="none" style={{ width: 70, height: 70 }}>
        <View style={{
          width: 70, height: 70, borderRadius: 13, borderWidth: 1.5, borderColor: theme.ink, overflow: "hidden",
          alignItems: "center", justifyContent: "center", backgroundColor: getCategoryStyle(item.type).bg, opacity: faded ? 0.6 : 1,
        }}>
          <CategoryGlyph type={item.type} size={38} />
          {!!coverId && <CoverPhoto id={coverId} online={photosOnline} />}
        </View>
        <View style={{ position: "absolute", left: -3, top: -3, minWidth: 24, minHeight: 24, paddingHorizontal: 3, borderRadius: 12, borderWidth: 1.5, borderColor: theme.ink, backgroundColor: theme.gold, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontSize: 12, fontWeight: "800", color: theme.ink }}>{index + 1}</Text>
        </View>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: 13, lineHeight: 20, fontWeight: "700", color: timeText ? theme.greenDark : theme.inkSub, fontVariant: ["tabular-nums"] }}>
            {timeText || "시간 미정"}
          </Text>
          <CategoryBadge type={item.type} size={20} radius={7} selected={selected} selectedColor={color} />
        </View>
        <Text numberOfLines={2} style={[{ fontSize: 16, lineHeight: 22, fontWeight: "700", letterSpacing: -0.3, color: faded ? theme.gray : theme.ink }, wrapText]}>{place}</Text>
        {!!detail && <Text numberOfLines={1} style={[{ fontSize: 12.5, lineHeight: 18, color: theme.inkSub }, wrapText]}>{detail}</Text>}
      </View>
    </TossPressable>
  );
}
