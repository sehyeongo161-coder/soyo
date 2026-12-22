import React from "react";
import { View } from "react-native";
import Svg, { Path, Rect, Circle } from "react-native-svg";
import { AppIcon as Icon } from "./ui";

const PALETTE = {
  식사: { bg: "#FFF1E6", fg: "#E86A17", accent: "#FFB47E", border: "#FFD8BD" },
  카페: { bg: "#F6EFE8", fg: "#9A5B2C", accent: "#D9A77C", border: "#E8D4C1" },
  관광: { bg: "#EAF5FF", fg: "#1D84E5", accent: "#8FC9FF", border: "#C5E3FF" },
  산책: { bg: "#EEF9E6", fg: "#389928", accent: "#9AE07A", border: "#CBEEC0" },
  숙소: { bg: "#F2EEFF", fg: "#6D4AE6", accent: "#BFB0FA", border: "#DDD4FC" },
  이동: { bg: "#EDF2FF", fg: "#3B62EB", accent: "#A3B8FC", border: "#CEDBFF" },
  쇼핑: { bg: "#FFF0F4", fg: "#E5467A", accent: "#FFA8C5", border: "#FFD1E0" },
  기타: { bg: "#F1F3F6", fg: "#63707D", accent: "#B9C2CC", border: "#DFE4EA" },
  도보: { bg: "#E7F8F1", fg: "#1C9B6E", accent: "#8BE0C0", border: "#BFEFD9" },
  자동차: { bg: "#EDF2FF", fg: "#3B62EB", accent: "#A3B8FC", border: "#CEDBFF" },
  대중교통: { bg: "#E9F4FF", fg: "#1D7BE0", accent: "#94C8FA", border: "#C4E1FF" },
  택시: { bg: "#FFF7DF", fg: "#D48800", accent: "#FFD45C", border: "#FFE69C" },
  자전거: { bg: "#E6F8F5", fg: "#159A8B", accent: "#85DFD4", border: "#BDECE6" },
  기차: { bg: "#EEF0FF", fg: "#4D5CE6", accent: "#AEB7FA", border: "#D0D6FF" },
  항공: { bg: "#EBF6FF", fg: "#0E8CE6", accent: "#8BD0FF", border: "#C2E5FF" },
};

const ALIAS = {
  식비: "식사",
  교통: "이동",
  숙박: "숙소",
};

export function resolveCategoryKey(type) {
  const mapped = ALIAS[type] || type;
  return PALETTE[mapped] ? mapped : "기타";
}

export function getCategoryStyle(type) {
  return PALETTE[resolveCategoryKey(type)];
}

export function CategoryGlyph({ type, size = 18, inverted = false }) {
  const key = resolveCategoryKey(type);
  const style = PALETTE[key];
  const fg = inverted ? "#FFFFFF" : style.fg;
  const ac = inverted ? "rgba(255,255,255,0.55)" : style.accent;

  switch (key) {
    case "식사":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4.5 13.5C4.5 17.6 7.8 20.5 12 20.5C16.2 20.5 19.5 17.6 19.5 13.5H4.5Z" fill={fg} />
          <Rect x="3.5" y="11.5" width="17" height="2.4" rx="1.2" fill={ac} />
          <Path d="M9 5.5C9 4.7 9.7 4 10.5 4C11.3 4 12 4.7 12 5.5V9.5H9V5.5Z" fill={ac} />
          <Path d="M13.5 6.8C13.5 6 14.2 5.3 15 5.3C15.8 5.3 16.5 6 16.5 6.8V9.5H13.5V6.8Z" fill={fg} />
        </Svg>
      );
    case "카페":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M5 10H16V15.5C16 18 14 19.8 11.5 19.8H9.5C7 19.8 5 18 5 15.5V10Z" fill={fg} />
          <Path d="M16 11.2H17.6C18.9 11.2 19.9 12.2 19.9 13.5C19.9 14.8 18.9 15.8 17.6 15.8H16V14.1H17.4C17.8 14.1 18.1 13.8 18.1 13.5C18.1 13.1 17.8 12.8 17.4 12.8H16V11.2Z" fill={ac} />
          <Rect x="4.5" y="8.2" width="12" height="2.2" rx="1.1" fill={ac} />
          <Path d="M8.5 5.8C8.5 4.9 9.2 4.4 9.2 3.8M12 5.8C12 4.9 12.7 4.4 12.7 3.8" stroke={ac} strokeWidth="1.8" strokeLinecap="round" />
        </Svg>
      );
    case "관광":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M8.2 5.5H15.8L17.1 7.6H19C20.4 7.6 21.5 8.7 21.5 10.1V17.4C21.5 18.8 20.4 19.9 19 19.9H5C3.6 19.9 2.5 18.8 2.5 17.4V10.1C2.5 8.7 3.6 7.6 5 7.6H6.9L8.2 5.5Z" fill={fg} />
          <Circle cx="12" cy="13.6" r="3.6" fill={ac} />
          <Circle cx="12" cy="13.6" r="1.7" fill={inverted ? "#1D84E5" : "#FFFFFF"} />
          <Circle cx="17.8" cy="10.4" r="1" fill={ac} />
        </Svg>
      );
    case "산책":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="10.2" r="5.6" fill={fg} />
          <Circle cx="16.2" cy="11.8" r="3.4" fill={ac} />
          <Circle cx="7.8" cy="11.8" r="3.4" fill={ac} />
          <Rect x="10.9" y="14.5" width="2.2" height="5.5" rx="1.1" fill={fg} />
        </Svg>
      );
    case "숙소":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="11" width="18" height="6.2" rx="2.2" fill={fg} />
          <Rect x="4.5" y="7.2" width="6.2" height="3.8" rx="1.6" fill={ac} />
          <Path d="M11.6 8.2C11.6 7.5 12.2 7 12.9 7H17.8C19.3 7 20.5 8.2 20.5 9.7V11H11.6V8.2Z" fill={ac} />
          <Rect x="4.2" y="16.8" width="2.2" height="2.8" rx="1" fill={fg} />
          <Rect x="17.6" y="16.8" width="2.2" height="2.8" rx="1" fill={fg} />
        </Svg>
      );
    case "이동":
    case "자동차":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M6.2 7.2C6.6 6.2 7.6 5.5 8.7 5.5H15.3C16.4 5.5 17.4 6.2 17.8 7.2L19.4 11H4.6L6.2 7.2Z" fill={ac} />
          <Rect x="3" y="10.5" width="18" height="6.8" rx="2.5" fill={fg} />
          <Circle cx="7.2" cy="14" r="1.2" fill="#FFFFFF" />
          <Circle cx="16.8" cy="14" r="1.2" fill="#FFFFFF" />
          <Rect x="5.2" y="16.8" width="2.8" height="2.4" rx="1" fill={fg} />
          <Rect x="16" y="16.8" width="2.8" height="2.4" rx="1" fill={fg} />
        </Svg>
      );
    case "쇼핑":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M8.5 8.5V7C8.5 5.1 10.1 3.5 12 3.5C13.9 3.5 15.5 5.1 15.5 7V8.5" stroke={ac} strokeWidth="2.2" strokeLinecap="round" />
          <Path d="M4.8 8.5H19.2L20 18.2C20.1 19.5 19.1 20.5 17.8 20.5H6.2C4.9 20.5 3.9 19.5 4 18.2L4.8 8.5Z" fill={fg} />
          <Circle cx="9.2" cy="12" r="1.1" fill={ac} />
          <Circle cx="14.8" cy="12" r="1.1" fill={ac} />
        </Svg>
      );
    case "도보":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M7.5 11.2C7.5 8.6 8.8 6.8 10.2 6.8C11.6 6.8 12.2 8.2 12 10.2C11.8 11.8 10.8 13.4 9.5 13.4C8.2 13.4 7.5 12.5 7.5 11.2Z" fill={fg} />
          <Circle cx="9.2" cy="15.4" r="1.5" fill={ac} />
          <Path d="M13 14.2C13 11.8 14.3 10.2 15.7 10.2C17.1 10.2 17.6 11.6 17.4 13.4C17.2 15 16.2 16.4 14.9 16.4C13.7 16.4 13 15.5 13 14.2Z" fill={fg} />
          <Circle cx="14.6" cy="18.3" r="1.5" fill={ac} />
        </Svg>
      );
    case "대중교통":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="4.5" y="4" width="15" height="14.2" rx="3.2" fill={fg} />
          <Rect x="6.5" y="6.6" width="11" height="5.4" rx="1.5" fill={ac} />
          <Circle cx="8" cy="15" r="1.2" fill="#FFFFFF" />
          <Circle cx="16" cy="15" r="1.2" fill="#FFFFFF" />
          <Rect x="6.2" y="17.8" width="2.6" height="2.2" rx="1" fill={fg} />
          <Rect x="15.2" y="17.8" width="2.6" height="2.2" rx="1" fill={fg} />
        </Svg>
      );
    case "택시":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="9.2" y="4" width="5.6" height="2.4" rx="1" fill={fg} />
          <Path d="M6.2 7.8C6.6 6.8 7.6 6.2 8.7 6.2H15.3C16.4 6.2 17.4 6.8 17.8 7.8L19.2 11H4.8L6.2 7.8Z" fill={ac} />
          <Rect x="3" y="10.6" width="18" height="6.8" rx="2.4" fill={fg} />
          <Circle cx="7.2" cy="14" r="1.2" fill="#FFFFFF" />
          <Circle cx="16.8" cy="14" r="1.2" fill="#FFFFFF" />
          <Rect x="5.4" y="17" width="2.6" height="2.2" rx="1" fill={fg} />
          <Rect x="16" y="17" width="2.6" height="2.2" rx="1" fill={fg} />
        </Svg>
      );
    case "자전거":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="6.8" cy="15.8" r="3.4" stroke={fg} strokeWidth="2.1" fill={ac} />
          <Circle cx="17.2" cy="15.8" r="3.4" stroke={fg} strokeWidth="2.1" fill={ac} />
          <Path d="M6.8 15.8L10.4 9.5H14.8L17.2 15.8M10.4 9.5L12.6 15.8M8.6 9.5H11.6M14.2 7.5H16.5" stroke={fg} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case "기차":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="5.5" y="3.8" width="13" height="14.2" rx="3.8" fill={fg} />
          <Rect x="7.5" y="6.4" width="9" height="4.8" rx="1.5" fill={ac} />
          <Circle cx="8.8" cy="14.6" r="1.1" fill="#FFFFFF" />
          <Circle cx="15.2" cy="14.6" r="1.1" fill="#FFFFFF" />
          <Path d="M7.5 19.8L9.2 18M16.5 19.8L14.8 18" stroke={ac} strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case "항공":
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M20.2 4.2C20.8 4.8 20.6 6 19.6 7L15.4 11.2L17.6 18.4L15.6 20.2L12.2 14.4L8.6 18L8.9 20.4L7.3 21.6L5.7 18.3L2.4 16.7L3.6 15.1L6 15.4L9.6 11.8L3.8 8.4L5.6 6.4L12.8 8.6L17 4.4C18 3.4 19.6 3.6 20.2 4.2Z" fill={fg} />
          <Path d="M12.8 8.6L5.6 6.4L3.8 8.4L9.6 11.8L12.8 8.6Z" fill={ac} />
        </Svg>
      );
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 4L14.2 9.8L20 12L14.2 14.2L12 20L9.8 14.2L4 12L9.8 9.8L12 4Z" fill={fg} />
          <Circle cx="17.8" cy="6.2" r="1.8" fill={ac} />
        </Svg>
      );
  }
}

export function CategoryBadge({
  type,
  size = 34,
  radius = 11,
  completed = false,
  selected = false,
  selectedColor,
}) {
  const style = getCategoryStyle(type);
  const bg = completed
    ? "#E5E8EB"
    : selected
      ? selectedColor || style.fg
      : style.bg;
  const glyphSize = Math.round(size * 0.56);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {completed ? (
        <Icon name="check" size={glyphSize} color="#7B8591" />
      ) : (
        <CategoryGlyph type={type} size={glyphSize} inverted={selected} />
      )}
    </View>
  );
}
