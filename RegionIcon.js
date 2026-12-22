import React from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { artworkFor } from "./regionArtwork";

export default function RegionIcon({ trip, size = 44 }) {
  const { d, label, color } = artworkFor(trip);
  return (
    <View
      accessible
      accessibilityLabel={label + " 아이콘"}
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.28),
        backgroundColor: "#F0F3ED",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <Svg width={size * 0.62} height={size * 0.62} viewBox="0 0 24 24" aria-hidden>
        <Path
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
