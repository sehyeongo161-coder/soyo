import React from "react";
import Svg, {
  Path,
  Circle,
  Defs,
  LinearGradient,
  Stop,
  Rect,
  G,
} from "react-native-svg";
export default function Valley() {
  return (
    <Svg
      width="100%"
      height="100%"
      viewBox="0 0 400 300"
      preserveAspectRatio="xMidYMid slice"
    >
      <Defs>
        <LinearGradient id="sky" x2="0%" y2="100%">
          <Stop stopColor="#a9dbdf" />
          <Stop offset=".53" stopColor="#ffedbf" />
          <Stop offset="1" stopColor="#f6bc80" />
        </LinearGradient>
      </Defs>
      <Rect width="400" height="300" fill="url(#sky)" />
      <Circle cx="285" cy="99" r="39" fill="#ff8351" />
      <Path
        fill="#fff6d9"
        d="M215 107h117q-13-6-31-5q-20-17-45-2q-32-2-41 7M74 51h97q-14-5-22-4q-19-13-37 0Z"
      />
      <Path
        fill="#90bcb0"
        d="M0 121L57 103 96 114 155 93 180 108 206 103 274 135 338 106 400 89V200H0Z"
      />
      <Path
        fill="#5b9e94"
        d="M0 107Q48 93 118 132T240 150L311 134Q354 94 400 100V204H0Z"
      />
      <Path
        fill="#337c74"
        d="M0 120Q58 119 116 151T260 169L315 150 400 118V202H0Z"
      />
      <Path fill="#ffe8b0" d="M0 183L400 169V300H0Z" />
      <Path
        fill="#60afab"
        d="M0 185L282 177Q179 187 286 193T317 222Q216 255 400 270V300H0Z"
      />
      <Path
        fill="#247164"
        d="M0 150Q87 145 138 183Q240 187 250 194Q155 202 114 216L0 239ZM400 149Q310 150 263 181L400 193Z"
      />
      <Path fill="#a9bf66" d="M400 197Q264 216 226 261L400 274Z" />
      <Path
        fill="#124e49"
        d="M0 172Q116 181 164 224Q248 257 338 239L400 215V300H0Z"
      />
      <Path fill="#0c3534" d="M0 198Q91 209 189 260T400 236V300H0Z" />
      {[
        [307, 225, 1],
        [353, 216, 0.73],
        [377, 214, 0.55],
      ].map(([x, y, s]) => (
        <G
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + s + ")"}
        >
          <Rect x="-15" y="-14" width="30" height="15" fill="#fff0cd" />
          <Path
            fill="#1a393a"
            d="M-24-13Q-12-14-8-23H8Q12-14 24-13Q20-9 0-10Q-20-9-24-13M-5 1V-8H4V1Z"
          />
        </G>
      ))}
      {[
        [390, 231, 74],
        [365, 237, 39],
        [266, 254, 48],
        [285, 255, 36],
        [22, 201, 80],
        [47, 216, 57],
        [70, 219, 47],
        [6, 221, 74],
        [341, 263, 25],
      ].map(([x, y, h]) => (
        <Path
          key={x}
          transform={"translate(" + x + " " + y + ") scale(" + h / 80 + ")"}
          d="M0-80L-14-40H-9L-19-20H-12L-23 0H23L12-20H19L9-40H14Z"
          fill="#103f39"
        />
      ))}
      <Path
        stroke="#184c49"
        strokeWidth="1.7"
        fill="none"
        d="M190 71q6-1 10 4q2-6 9-7M211 59q5 0 8 4q2-5 7-6"
      />
    </Svg>
  );
}
