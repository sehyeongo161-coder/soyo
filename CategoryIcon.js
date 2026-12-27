import React from "react";
import { View } from "react-native";
import Svg, { Path, Rect, Circle } from "react-native-svg";
import { AppIcon as Icon } from "./ui";

const { resolveCategoryKey, getCategoryStyle, glyphParts } = require("./categoryArt");

export { resolveCategoryKey, getCategoryStyle };

export function CategoryGlyph({ type, size = 18, inverted = false }) {
  const elements = { Path, Rect, Circle };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {glyphParts(type, inverted).map(([tag, props], i) => React.createElement(elements[tag], { ...props, key: i }))}
    </Svg>
  );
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
    ? "#EDE3CC"
    : selected
      ? selectedColor || style.fg
      : style.bg;
  const glyphSize = Math.round(size * 0.81);

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: bg,
        borderWidth: selected ? 1.5 : size >= 30 ? 1.2 : 0,
        borderColor: style.border,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {completed ? (
        <Icon name="check" size={glyphSize} color="#665645" />
      ) : (
        <CategoryGlyph type={type} size={glyphSize} inverted={selected} />
      )}
    </View>
  );
}
