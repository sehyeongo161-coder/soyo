import { useContext } from "react";
import { usePreventRemove } from "expo-router";
import { ActiveSheet } from "../../motion";

export default function Screen() {
  const sheet = useContext(ActiveSheet);
  usePreventRemove(!!sheet, () => sheet?.current?.());
  return null;
}
