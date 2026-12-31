import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";
import { TossButton, TossPressable, theme } from "./ui";
import { searchApiBase, searchApiHeaders } from "./PlaceSearch";

const { placePhotoPath } = require("./model");

const caption = { fontSize: 12, color: theme.inkSub };
const linkText = { fontSize: 12, fontWeight: "700", color: theme.greenDark };
const linkStyle = { minHeight: 36, flexDirection: "row", alignItems: "center", gap: 6 };

// 해외 장소의 구글 사진 1장. 처음 펼칠 때 만들어져 한 번만 요청하고, 결과는 저장하지 않는다.
export default function GooglePhoto({ trip, place, open, searchUrl, openUrl }) {
  const [path] = useState(() => placePhotoPath(trip, place));
  const [result, setResult] = useState({ status: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    // 서버는 장소 찾기와 사진 받기에 각각 10초까지 쓴다. 먼저 끊으면 사진 횟수만 줄어든다.
    const timeout = setTimeout(() => controller.abort(), 22000);
    let alive = true;
    (async () => {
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
        if (!response.ok) throw Error(data.message || "사진을 불러오지 못했어요.");
        if (alive)
          setResult(data.photo ? { status: "done", photo: data.photo, name: data.name } : { status: "empty" });
      } catch (err) {
        if (alive)
          setResult({
            status: "error",
            message:
              err.name === "AbortError"
                ? "사진을 불러오는 게 지연되고 있어요."
                : err.message || "사진을 불러오지 못했어요.",
          });
      } finally {
        clearTimeout(timeout);
      }
    })();
    return () => {
      alive = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [path]);

  if (!open) return null;

  if (result.status === "loading")
    return (
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 20 }}>
        <ActivityIndicator color={theme.greenDark} />
        <Text accessibilityLiveRegion="polite" style={caption}>구글 사진을 찾고 있어요.</Text>
      </View>
    );

  if (result.status !== "done")
    return (
      <View style={{ backgroundColor: theme.surfaceTint, borderRadius: 16, padding: 16, gap: 10 }}>
        <Text accessibilityLiveRegion="polite" style={{ fontSize: 13, color: theme.inkSub, lineHeight: 20 }}>
          {result.status === "empty" ? "구글에서 사진을 찾지 못했어요." : result.message}
        </Text>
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
        onError={() => setResult({ status: "error", message: "사진을 불러오지 못했어요." })}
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
    </View>
  );
}
