import React, { useState, useEffect } from "react";
import { View, Text, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TossButton, theme } from "./ui";

const { recoveryState, RECOVERY_KEYS } = require("./backup");
const { createInitialState } = require("./seed");

export default function RecoveryScreen({ storageKeys, onRetry }) {
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState("");
  const web = Platform.OS === "web" && typeof window !== "undefined";
  const reopen = () => {
    if (web) window.location.reload();
    else if (onRetry) onRetry();
    else setMessage("앱을 완전히 닫았다가 다시 열어 주세요.");
  };
  const [backup, setBackup] = useState(null);
  useEffect(() => {
    let active = true;
    (async () => {
      for (const k of RECOVERY_KEYS) {
        try {
          const raw = await AsyncStorage.getItem(k);
          const state = recoveryState(raw, createInitialState());
          if (active) setBackup(state);
          return;
        } catch {}
      }
    })();
    return () => { active = false; };
  }, []);
  const preserve = async () => {
    const originals = {};
    for (const k of storageKeys) originals[k] = await AsyncStorage.getItem(k);
    await AsyncStorage.setItem("soyo.local.corrupt." + Date.now(), JSON.stringify(originals));
  };
  const restore = async () => {
    try {
      await preserve().catch(() => {});
      await AsyncStorage.setItem(storageKeys[0], JSON.stringify(backup));
      // 과거 백업이 기존 동기화 기준(META_KEY)으로 자동 업로드돼 최신 클라우드를 덮어쓰지 않도록 기준을 초기화한다.
      // 따로 적어 둔 두 번째 사진도 지워 과거 백업에 섞이지 않게 한다.
      for (const k of storageKeys.slice(2)) await AsyncStorage.removeItem(k);
      reopen();
    } catch { setMessage("백업을 복원하지 못했어요. 다시 시도해 주세요."); }
  };
  const reset = async () => {
    try {
      await preserve().catch(() => {});
      await Promise.all(storageKeys.map((k) => AsyncStorage.removeItem(k)));
      reopen();
    } catch {
      setMessage("초기화하지 못했어요. 다시 시도해 주세요.");
    }
  };
  const body = { fontSize: 14, lineHeight: 21, color: theme.inkSub, textAlign: "center" };
  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24, backgroundColor: theme.bg }}>
      <View style={{ width: "100%", maxWidth: 420, gap: 12 }}>
        <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: "800", color: theme.ink, textAlign: "center" }}>
          여행을 불러오지 못했어요
        </Text>
        <Text style={body}>
          {confirm
            ? "이 기기에 저장된 여행을 지우고 처음부터 다시 열어요. 공동 저장본이 있으면 자동으로 다시 가져와요. 아직 동기화되지 않은 수정은 사라져요."
            : "다시 열어도 같은 화면이 나오면 이 기기의 저장 내용을 초기화해 주세요."}
        </Text>
        {backup && <TossButton solid title="직전 백업으로 복구" onPress={restore} />}
        {confirm ? (
          <>
            <TossButton danger solid title="초기화하고 다시 열기" onPress={reset} />
            <TossButton title="취소" onPress={() => setConfirm(false)} />
          </>
        ) : (
          <>
            <TossButton solid title="다시 열기" onPress={reopen} />
            <TossButton title="이 기기 초기화" onPress={() => setConfirm(true)} />
          </>
        )}
        {!!message && <Text accessibilityRole="alert" style={body}>{message}</Text>}
      </View>
    </View>
  );
}
