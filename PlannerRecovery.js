import React from "react";
import { ScrollView, Text, View } from "react-native";
import { theme, TossButton } from "./ui";

const knownSources = [
  "RouteMap", "RouteView", "NaverMap", "GoogleMap", "MapHome", "RegionIcon",
  "ItineraryRow", "SortableItinerary", "TransferRow", "TripTabs", "PhotoAlbum",
  "ExpensePanel", "PlaceInfoPopup", "TripThumb", "KoreaCityMap", "TripList", "PlannerScreen",
];
const sourcePattern = new RegExp("(?:^|\\n)\\s*(?:(?:at|in)\\s+)?(" + knownSources.join("|") + ")(?:[\\s@(:]|$)");
const textValue = value => typeof value === "string" ? value
  : typeof value === "number" && Number.isFinite(value) ? String(value) : "";
const body = { fontSize: 14, color: theme.inkSub, lineHeight: 21 };

// 표시할 내용만 읽으며 저장 데이터의 복구·초기화·다시 불러오기는 하지 않는다.
function ReadOnlyDays({ trip }) {
  const days = Array.isArray(trip?.days) ? trip.days : [];
  return <>
    <Text style={{ fontSize: 17, fontWeight: "700", color: theme.ink }}>{textValue(trip?.name) || "여행"} 일정</Text>
    {!days.length && <Text style={body}>표시할 수 있는 날짜별 일정이 없어요.</Text>}
    {days.map((day, i) => {
      const items = Array.isArray(day?.items) ? day.items : [];
      return <View key={i} style={{ padding: 16, borderRadius: 14, backgroundColor: theme.surface, gap: 12 }}>
        <Text style={{ fontSize: 16, fontWeight: "700", color: theme.ink }}>{i + 1}일차</Text>
        {!items.length && <Text style={body}>{Array.isArray(day?.items) ? "등록된 일정이 없어요." : "이 날짜의 일정을 표시하지 못했어요."}</Text>}
        {items.map((item, j) => {
          const label = [textValue(item?.time), textValue(item?.place)].filter(Boolean).join("  ");
          const memo = textValue(item?.memo);
          return <View key={j} style={{ gap: 4 }}>
            <Text selectable style={{ fontSize: 15, fontWeight: "700", color: theme.ink }}>{label || "표시할 수 없는 일정이에요."}</Text>
            {!!memo && <Text selectable style={body}>{memo}</Text>}
          </View>;
        })}
      </View>;
    })}
  </>;
}

export default class PlannerErrorBoundary extends React.Component {
  state = { failed: false, code: "" };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(error, info) {
    // 메시지, URL, ID, props, 전체 스택은 표시하거나 전송하지 않는다.
    const stack = typeof info?.componentStack === "string" ? info.componentStack : "";
    const source = stack.match(sourcePattern)?.[1] || "화면";
    const kind = ["TypeError", "ReferenceError", "RangeError"].includes(error?.name) ? error.name : "Error";
    this.setState({ code: source + " / " + kind });
  }
  componentDidUpdate(previous) {
    if (this.state.failed && previous.resetKey !== this.props.resetKey) this.retry();
  }
  retry = () => this.setState({ failed: false, code: "" });
  back = () => {
    this.props.onBack?.();
    this.retry();
  };
  render() {
    if (!this.state.failed) return this.props.children;
    const { trip, scope = "앱", onBack } = this.props;
    return <ScrollView style={{ flex: 1, backgroundColor: theme.bg }}
      contentContainerStyle={{ padding: 20, gap: 14, width: "100%", maxWidth: 640, alignSelf: "center" }}>
      <Text accessibilityRole="header" style={{ fontSize: 20, fontWeight: "800", color: theme.ink }}>
        {trip ? "일정을 간단히 보여 드려요" : "화면을 표시하지 못했어요"}
      </Text>
      <Text style={body}>
        {trip ? "여행 상세 화면을 열지 못했어요. 읽을 수 있는 일정을 아래에 보여 드려요. 저장된 여행은 그대로예요." : "다시 시도하거나 여행 목록으로 돌아가 주세요. 저장된 여행은 그대로예요."}
      </Text>
      <Text selectable style={body}>오류 위치: {scope}{this.state.code ? " / " + this.state.code : ""}</Text>
      <TossButton solid title="다시 시도" onPress={this.retry} />
      {!!onBack && <TossButton title="여행 목록으로" onPress={this.back} />}
      {!!trip && <ReadOnlyDays trip={trip} />}
    </ScrollView>;
  }
}
