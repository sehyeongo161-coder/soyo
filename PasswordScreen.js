import React, { useState } from "react";
import { Suitcase } from "./TravelArt";
import { View, Text, TextInput, ScrollView, useWindowDimensions } from "react-native";
import { TossButton, theme, cardShadow } from "./ui";
const { signInMessage } = require("./syncLogic");

export default function PasswordScreen({ login }) {
  const { width }=useWindowDimensions();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const submit = async () => {
    if (busy) return;
    if (!password) {
      setMessage("비밀번호를 입력해 주세요.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      await login(password);
    } catch (error) {
      setMessage(signInMessage(error));
      setBusy(false);
    }
  };
  return (
    <ScrollView style={{backgroundColor:theme.sky}} keyboardShouldPersistTaps="handled" contentContainerStyle={{flexGrow:1,padding:18,alignItems:"center",justifyContent:"center",gap:20}}>
      <Suitcase width={Math.min(460,width-36)} />
      <View style={{ width: "100%", maxWidth: 380, gap: 14, padding: 22, borderRadius: 14, backgroundColor: theme.surface, ...cardShadow }}>
        <Text style={{ fontSize: 14, lineHeight: 21, color: theme.inkSub, textAlign: "center" }}>
          우리 여행 비밀번호를 입력해 주세요.{"\n"}이 기기에서는 한 번만 입력하면 돼요.
        </Text>
        <TextInput
          accessibilityLabel="우리 여행 비밀번호"
          secureTextEntry
          autoFocus
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
          placeholder="비밀번호"
          placeholderTextColor={theme.gray}
          style={{ fontSize: 16, color: theme.ink, backgroundColor: theme.inputBg, borderRadius: 14, paddingHorizontal: 16, minHeight: 52 }}
        />
        <TossButton solid title={busy ? "확인 중…" : "들어가기"} onPress={submit} />
        {!!message && <Text accessibilityRole="alert" style={{ fontSize: 13, lineHeight: 20, color: theme.danger, textAlign: "center" }}>{message}</Text>}
      </View>
    </ScrollView>
  );
}
