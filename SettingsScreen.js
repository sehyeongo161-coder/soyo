import React, { useState } from "react";
import { Platform, ScrollView, Text, View } from "react-native";
import { AppIcon as Icon, TossButton, TossPressable, floatShadow, theme } from "./ui";
import { Sheet } from "./motion";

const CONFIRMS = {
  pull: {
    title: "클라우드 내용으로 바꿀까요?",
    body: "클라우드에 저장된 여행으로 이 기기를 맞춰요. 이 기기에서 고치고 아직 동기화하지 않은 내용은 사라져요.",
    action: "가져오기",
  },
  push: {
    title: "이 기기 내용으로 덮어쓸까요?",
    body: "클라우드의 여행·발자취·경비가 모두 이 기기 내용으로 바뀌고, 다른 기기도 여기에 맞춰져요.",
    action: "덮어쓰기",
    danger: true,
  },
  lock: {
    title: "이 기기를 잠글까요?",
    body: "다시 열려면 공용 비밀번호가 필요해요. 저장된 여행은 지워지지 않아요.",
    action: "잠그기",
  },
};

function Group({ title, note, children }) {
  const rows = React.Children.toArray(children);
  return (
    <View style={{ gap: 8 }}>
      {!!title && <Text accessibilityRole="header" style={{ fontSize: 13, fontWeight: "700", color: theme.inkSub, paddingHorizontal: 6 }}>{title}</Text>}
      <View style={{ backgroundColor: theme.surface, borderRadius: 18, overflow: "hidden" }}>
        {rows.map((row, i) => (
          <View key={row.key} style={i ? { borderTopWidth: 1, borderColor: theme.line } : null}>{row}</View>
        ))}
      </View>
      {!!note && <Text style={{ fontSize: 12, lineHeight: 18, color: theme.gray, paddingHorizontal: 6 }}>{note}</Text>}
    </View>
  );
}

function Row({ icon, label, detail, value, tone, trailing = "chevron-right", onPress, disabled, ...rest }) {
  const color = tone === "warn" ? theme.warn : tone === "good" ? theme.greenDark : theme.gray;
  return (
    <TossPressable accessibilityLabel={value ? `${label}, ${value}` : label} onPress={onPress} disabled={disabled} hoverBg="#FAFBFC" pressBg="#F2F4F6" scaleTo={1}
      style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingHorizontal: 16, paddingVertical: 10, opacity: disabled ? 0.5 : 1 }} {...rest}>
      <Icon name={icon} size={19} color={theme.inkSub} />
      <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
        <Text style={{ fontSize: 15, fontWeight: "600", color: theme.ink }}>{label}</Text>
        {!!detail && <Text accessibilityRole={tone === "warn" ? "alert" : undefined} style={{ fontSize: 12.5, lineHeight: 18, color: tone === "warn" ? theme.warn : theme.gray }}>{detail}</Text>}
      </View>
      {!!value && <Text style={{ fontSize: 13.5, fontWeight: "600", color }}>{value}</Text>}
      {!!trailing && <Icon name={trailing} size={16} color="#B0B8C1" />}
    </TossPressable>
  );
}

export default function SettingsScreen({ cloud, download, downloadKitakyushu, busy }) {
  const { supported, status, sync } = cloud;
  const [confirm, setConfirm] = useState("");
  const [fixOpen, setFixOpen] = useState(false);
  const [checking, setChecking] = useState(false);
  const linked = status.kind === "linked";
  const stuck = ["start", "choose", "conflict", "error"].includes(status.kind);
  const showFix = stuck || fixOpen;
  const checkNow = async () => {
    setChecking(true);
    // 금방 끝나도 확인했다는 것이 보이게 한다.
    await Promise.all([sync(), new Promise((done) => setTimeout(done, 600))]);
    setChecking(false);
  };
  const run = () => {
    const action = confirm;
    setConfirm("");
    if (action === "lock") cloud.logout().catch(() => {});
    else sync(action + "-force");
  };
  const ask = CONFIRMS[confirm];

  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 20, paddingBottom: 48, maxWidth: 600, width: "100%", alignSelf: "center", gap: 26 }}>
      {supported ? (
        <Group title="동기화">
          <Row icon="sync" label="지금 동기화" trailing="" onPress={checkNow} disabled={checking}
            detail={stuck ? status.text : "다른 기기와 자동으로 맞춰져요"}
            value={checking ? "확인 중…" : linked ? "연동됨" : stuck ? "확인 필요" : "확인 중…"}
            tone={stuck ? "warn" : linked ? "good" : undefined} />
          {!stuck && <Row icon="build-outline" label="동기화 문제 해결" trailing={fixOpen ? "chevron-up" : "chevron-down"} accessibilityState={{ expanded: fixOpen }} onPress={() => setFixOpen(!fixOpen)} />}
          {showFix && <Row icon="cloud-download-outline" label="클라우드에서 가져오기" detail="이 기기를 클라우드 내용으로 맞춰요" onPress={() => setConfirm("pull")} />}
          {showFix && <Row icon="cloud-upload-outline" label="이 기기 내용으로 덮어쓰기" detail="다른 기기도 이 기기 내용으로 맞춰요" onPress={() => setConfirm("push")} />}
        </Group>
      ) : (
        <Group title="동기화" note="여행은 이 기기에만 저장돼요.">
          <Row icon="sync" label="동기화" value="사용 안 함" trailing="" disabled />
        </Group>
      )}

      <Group title="예전 앱에서 가져오기" note="이미 있는 여행은 그대로 둬요.">
        <Row icon="download-outline" label="구례 여행" value={busy ? "가져오는 중…" : ""} disabled={busy} onPress={download} />
        <Row icon="download-outline" label="기타큐슈 여행" value={busy ? "가져오는 중…" : ""} disabled={busy} onPress={downloadKitakyushu} />
      </Group>

      {(supported || Platform.OS === "web") && (
        <Group title="앱">
          {Platform.OS === "web" && <Row icon="refresh" label="앱 새로고침" detail="최신 버전을 불러와요" trailing="" onPress={() => window.location.reload()} />}
          {supported && <Row icon="lock-closed-outline" label="이 기기 잠그기" onPress={() => setConfirm("lock")} />}
        </Group>
      )}

      <Sheet visible={!!ask} onClose={() => setConfirm("")} onDismiss={() => setConfirm("")} dismissLabel="확인 창 닫기" containerStyle={{ padding: 20 }}
        panelStyle={{ width: "100%", maxWidth: 380, backgroundColor: theme.surface, borderRadius: 24, padding: 22, gap: 10, ...floatShadow }}>
        {ask && <>
          <Text accessibilityRole="header" style={{ fontSize: 18, fontWeight: "800", color: theme.ink, letterSpacing: -0.4 }}>{ask.title}</Text>
          <Text style={{ fontSize: 14, lineHeight: 21, color: theme.inkSub }}>{ask.body}</Text>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
            <TossButton title="취소" onPress={() => setConfirm("")} style={{ flex: 1, backgroundColor: theme.inputBg }} />
            <TossButton solid={!ask.danger} danger={ask.danger} title={ask.action} onPress={run} style={{ flex: 1 }} />
          </View>
        </>}
      </Sheet>
    </ScrollView>
  );
}
