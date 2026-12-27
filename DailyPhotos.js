import React, { useEffect, useState } from "react";
import { Image, ScrollView, Text, TextInput, View } from "react-native";
import { Strip, display } from "./TravelArt";
import { theme as c, cardShadow, AppIcon as Icon, TossButton, TossPressable } from "./ui";
import { usePhotoUrl } from "./PhotoAlbum";
import { pickPhotos, cancelPicking, addPhoto, removePhotos } from "./photoStore";
const { photoIds, MAX_PHOTOS } = require("./photos");

const pad = n => String(n).padStart(2, "0");
const localDay = (d = new Date()) => [d.getFullYear(), pad(d.getMonth()+1), pad(d.getDate())].join("-");
const row = { flexDirection: "row", alignItems: "center", gap: 8 };
const card = { backgroundColor: c.surface, borderRadius: 14, padding: 14, gap: 14, ...cardShadow };
const label = (fontSize, color = c.ink) => ({ fontSize, color, fontWeight: "700" });
const center = { alignItems: "center", justifyContent: "center" };

function Picture({ id, canDownload, large }) {
  const { url, missing } = usePhotoUrl(id, large ? "full" : "thumb", canDownload);
  if (!url) return <Text style={label(12, c.gray)}>{missing && large ? "사진을 기다리고 있어요. 연결을 확인해 주세요." : "…"}</Text>;
  return <Image source={{ uri: url }} resizeMode={large ? "contain" : "cover"}
    style={{ width: "100%", height: "100%" }} />;
}

function DayCard({ date, entry, canDownload, getData, onChange, today }) {
  const [note, setNote] = useState(entry?.note || "");
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [, m, d] = date.split("-").map(Number);
  const save = async () => {
    setBusy("pick");
    setError("");
    try {
      const [file] = await pickPhotos(() => {}, false);
      if (!file) return;
      if (!entry && photoIds(getData()).size >= MAX_PHOTOS) {
        setError("사진 보관 한도에 도달했어요. 사진을 정리해 주세요.");
        return;
      }
      setBusy("save");
      const { id } = await addPhoto(file);
      const latest = getData().dailyPhotos?.[date];
      if (entry?.id !== latest?.id || entry?.note !== latest?.note) {
        await removePhotos([id]);
        return;
      }
      onChange(date, { id, note: note.trim() });
      if (entry) removePhotos([entry.id]).catch(() => {});
    } catch {
      setError("사진을 담지 못했어요. 저장 공간을 확인하거나 다른 사진으로 다시 시도해 주세요.");
    } finally {
      setBusy("");
    }
  };
  return <View style={card}>
    <View style={row}>
      <Text style={{...display,fontSize:21,paddingTop:4}}>{m}월 {d}일</Text>
      {today && <Text style={label(13, c.greenDark)}>오늘</Text>}
      <View style={{ flex: 1 }} />
      {entry && !busy && <TossPressable onPress={() => setConfirm(!confirm)} hitSlop={10}>
        <Text style={label(13, c.inkSub)}>{confirm ? "취소" : "삭제"}</Text>
      </TossPressable>}
    </View>
    {entry && <View style={{ ...center, aspectRatio: 1.2, width: "100%", borderRadius: 16, overflow: "hidden", backgroundColor: c.surfaceTint }}>
      <Picture id={entry.id} large canDownload={canDownload} />
    </View>}
    {confirm ? <TossButton danger title="이날의 사진과 메모 삭제" onPress={() => {
      onChange(date, null);
      removePhotos([entry.id]).catch(() => {});
    }} /> : <>
      <TextInput accessibilityLabel="하루 메모" placeholder="이날은 어떤 일이 있었나요?" placeholderTextColor={c.gray}
        value={note} editable={!busy} onChangeText={setNote} maxLength={100} multiline
        style={{ backgroundColor: c.surfaceTint,borderWidth:1,borderColor:c.line, padding: 14, borderRadius: 14, color: c.ink, fontSize: 15, lineHeight: 22 }} />
      {busy === "pick" ? <TossButton title="사진 선택 취소" onPress={cancelPicking} /> :
        <View style={row}>
          <TossButton style={{ flex: 1 }} icon="camera" solid={!entry} disabled={!!busy} onPress={save}
            title={busy ? "담는 중…" : entry ? "사진 바꾸기" : today ? "오늘의 한 장 남기기" : "사진 한 장 남기기"} />
          {entry && note !== entry.note && <TossButton style={{ flex: 1 }} solid disabled={!!busy}
            title="메모 저장" onPress={() => onChange(date, { ...entry, note: note.trim() })} />}
        </View>}
      {!!error && <Text accessibilityRole="alert" style={label(13, c.danger)}>{error}</Text>}
    </>}
  </View>;
}

export default function DailyPhotos({ entries, canDownload, uploads, getData, onChange }) {
  const [today, setToday] = useState(() => localDay());
  const [date, select] = useState(today);
  const [recap, setRecap] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setToday(localDay()), 30000);
    return () => clearInterval(timer);
  }, []);
  const [year, month] = date.split("-").map(Number);
  const prefix = date.slice(0, 7);
  const start = new Date(year, month-1, 1).getDay();
  const length = new Date(year, month, 0).getDate();
  const dates = Array.from({ length }, (_, i) => prefix + "-" + pad(i+1));
  const photos = dates.filter(day => entries[day]);
  const current = prefix === today.slice(0, 7);
  const move = delta => {
    const first = localDay(new Date(year, month-1+delta, 1));
    const target = first.slice(0, 7);
    select(target === today.slice(0, 7) ? today : Object.keys(entries).filter(k => k.startsWith(target)).sort().pop() || first);
  };
  const open = day => { select(day); setRecap(false); };
  const entry = entries[date];
  return <ScrollView style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={{ padding: 16, paddingBottom: 70 }}>
    <View style={{ width: "100%", maxWidth: 540, alignSelf: "center", gap: 18 }}>
      <Strip title={recap?"이달의 사진":"우리의 사진일기"} code="PHOTO DIARY" icon="camera" color={c.coral}/>
      <View style={card}>
        <View style={row}>
          <TossPressable accessibilityLabel="이전 달" onPress={() => move(-1)} style={{ ...center, width: 38, height: 44 }}>
            <Icon name="chevron-left" size={19} color={c.ink} />
          </TossPressable>
          <Text style={{...display,fontSize:21,paddingTop:4}}>{year}년 {month}월</Text>
          <TossPressable accessibilityLabel="다음 달" disabled={current} onPress={() => move(1)} style={{ ...center, width: 38, height: 44 }}>
            <Icon name="chevron-right" size={19} color={current ? c.line : c.ink} />
          </TossPressable>
          <View style={{ flex: 1 }} />
          <TossPressable onPress={() => open(today)} hitSlop={8}><Text style={label(14, c.greenDark)}>오늘</Text></TossPressable>
        </View>
        <View style={{ ...row, justifyContent: "space-between" }}>
          <Text style={label(14, c.inkSub)}>우리의 {month}월 · {photos.length}일 기록</Text>
          <TossButton small title={recap ? "달력 보기" : "월간 결산"} onPress={() => setRecap(!recap)} />
        </View>
        {recap ? <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {!photos.length && <Text style={label(14, c.gray)}>아직 사진이 없어요. 달력에서 첫 장을 남겨 보세요.</Text>}
          {photos.map(day => <TossPressable key={day} style={{ width: "50%", padding: 4, gap: 6, marginBottom: 10 }} onPress={() => open(day)}>
            <View style={{ ...center, width: "100%", aspectRatio: 1, borderRadius: 14, overflow: "hidden", backgroundColor: c.bg }}>
              <Picture id={entries[day].id} canDownload={canDownload} />
            </View>
            <Text style={label(13, c.greenDark)}>{Number(day.slice(-2))}일</Text>
            {!!entries[day].note && <Text numberOfLines={3} style={{ fontSize: 14, lineHeight: 20, color: c.ink }}>{entries[day].note}</Text>}
          </TossPressable>)}
        </View> : <>
          <View style={{ flexDirection: "row" }}>
            {[..."일월화수목금토"].map((w,i) => <Text key={w} style={{ ...label(12, i ? c.gray : c.danger), flex: 1, textAlign: "center" }}>{w}</Text>)}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
            {Array.from({ length: start }, (_, i) => <View key={i} style={{ width: "14.2857%" }} />)}
            {dates.map((day,i) => {
              const item = entries[day], selected = day === date;
              return <TossPressable key={day} accessibilityLabel={day + (item ? " 사진 있음" : "")}
                accessibilityState={{ selected }} disabled={day > today} onPress={() => open(day)} style={{ width: "14.2857%", padding: 1 }}>
                <View style={{ ...center, width: "100%", aspectRatio: 1, backgroundColor: selected ? c.gold : day === today ? c.greenSoft : c.surfaceTint,
                  borderRadius: 8, borderWidth: selected ? 2 : 0, borderColor: c.ink, overflow: "hidden" }}>
                  {item && <Picture id={item.id} canDownload={canDownload} />}
                  <Text style={item ? { ...label(11, "white"), position: "absolute", bottom: 1, right: 2, backgroundColor: "#0008", paddingHorizontal: 4, borderRadius: 6 }
                    : label(14, day > today ? "#B5A78B" : selected || day === today ? c.greenDark : c.inkSub)}>{i+1}</Text>
                </View>
              </TossPressable>;
            })}
          </View>
        </>}
      </View>
      {!recap && <DayCard key={JSON.stringify([date, entry])} {...{ date, entry, canDownload, getData, onChange }} today={today === date} />}
      {!!(uploads.error || uploads.pending) && <Text style={label(13, c.inkSub)}>{uploads.error || "사진 동기화 중…"}</Text>}
    </View>
  </ScrollView>;
}
