import React, { useState } from "react";
import { Suitcase } from "./TravelArt";
import { PageIn } from "./motion";
import { Pressable, View, Text, TextInput, ScrollView, useWindowDimensions } from "react-native";
import { AppIcon, TossButton, theme, cardShadow, useWebKeyboardInsets } from "./ui";
const { signInMessage } = require("./syncLogic");
const loginBrand = "소요(逍遙)";

export default function PasswordScreen({ login }) {
  // 웹의 useWindowDimensions는 키보드를 제외한 visualViewport 높이를 반환한다.
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useWebKeyboardInsets();
  const compact = height < 480;
  const minimal = height < 260;
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const submit = async () => {
    if (busy) return;
    if (!password) {
      setMessage("비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    setVisible(false);
    setMessage("");
    try {
      await login(password);
    } catch (error) {
      setMessage(signInMessage(error));
      setBusy(false);
    }
  };
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: theme.sky, marginTop: top, marginBottom: bottom }}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{
        flexGrow: 1, paddingHorizontal: 18, paddingVertical: minimal ? 6 : 14,
        alignItems: "center", justifyContent: "center", gap: 20,
      }}
    >
      {!compact && <Suitcase brand={loginBrand} width={Math.min(460, width - 36, (height - 310) * 2)} />}
      <View style={{
        width: "100%", maxWidth: 380, gap: compact ? 10 : 14,
        paddingHorizontal: width < 360 ? 14 : 22, paddingVertical: minimal ? 8 : compact ? 14 : 22,
        borderRadius: 14, backgroundColor: theme.surface, ...cardShadow,
      }}>
        {compact && !minimal && <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink, textAlign: "center" }}>{loginBrand}</Text>}
        {!minimal && <Text style={{ fontSize: 14, lineHeight: 21, color: theme.inkSub, textAlign: "center" }}>
          둘이 쓰는 비밀번호를 입력해 주세요.
        </Text>}
        <View
          nativeID="soyo-password-field"
          style={{ flexDirection: "row", alignItems: "center", backgroundColor: theme.inputBg, borderRadius: 14 }}
        >
          <TextInput
            accessibilityLabel="우리 여행 비밀번호"
            secureTextEntry={!visible}
            autoFocus
            autoCapitalize="none"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="current-password"
            editable={!busy}
            value={password}
            onChangeText={value => {
              setPassword(value);
              setMessage("");
            }}
            onSubmitEditing={submit}
            placeholder="비밀번호"
            placeholderTextColor={theme.gray}
            style={{
              flex: 1, minWidth: 0, minHeight: 52, paddingLeft: 16, paddingRight: 6,
              fontSize: 16, color: theme.ink, backgroundColor: theme.inputBg, borderRadius: 14,
            }}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? "비밀번호 숨기기" : "비밀번호 보기"}
            disabled={busy}
            onMouseDown={event => event.preventDefault()}
            onPress={() => setVisible(value => !value)}
            style={({ pressed }) => ({
              width: 48, height: 48, alignItems: "center", justifyContent: "center",
              borderRadius: 14, backgroundColor: pressed ? theme.greenSoft : "transparent",
            })}
          >
            <AppIcon name={visible ? "eye-off-outline" : "eye-outline"} size={22} color={theme.greenDark} />
          </Pressable>
        </View>
        <TossButton solid disabled={busy} title={busy ? "확인 중…" : "들어가기"} onPress={submit} />
        {!!message && <PageIn trigger={message}><Text accessibilityRole="alert" style={{ fontSize: 13, lineHeight: 20, color: theme.danger, textAlign: "center" }}>{message}</Text></PageIn>}
      </View>
    </ScrollView>
  );
}
